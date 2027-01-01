import { Hono } from "hono";
import { Client } from "pg";
import { z } from "zod";
import { SITE } from "../.site/index.ts";
import { isAllowed, isSameSite } from "./auth.ts";
import { dump, runBackup } from "./backup.ts";
import type { Env } from "./env.ts";
import { hash } from "./token.ts";
import { KEYS, projects } from "../src/portfolio/projects.ts";
import { INDUSTRIES, OTHER, REVENUES } from "../src/portfolio/customers.ts";
import { Words } from "../src/portfolio/words.ts";
import { pdf } from "./pdf.tsx";
import { remind } from "./remind.ts";
import { looksNamed, NAMED, QUIET, REASONS } from "../src/deals/logic.ts";

const id = z.guid();
const day = z.iso.date();
const text = (max: number) => z.string().trim().max(max).transform((s) => s || null).nullable().default(null);
const name = z.string().trim().min(1).max(200);

const Role = z.object({ id, company: name, title: name, start_date: day, end_date: day.nullable().default(null), summary: text(4000), scope: text(2000), grew: text(1000) })
  .refine((r) => !r.end_date || r.end_date >= r.start_date, { message: "The end date is before the start date." });
const Accomplishment = z.object({
  id, role_id: id, journal_entry_id: id.nullable().default(null), title: z.string().trim().min(1).max(1000), happened_on: day.nullable().default(null),
  date_is_approximate: z.boolean().default(false), situation: text(8000), action: text(8000), result: text(8000), metric: text(300),
  skills: z.array(z.string().trim().min(1).max(60)).max(20).default([]).transform((s) => [...new Set(s)]), private_text: text(8000),
  opportunity_id: id.nullable().default(null), in_portfolio: z.boolean().default(false), in_resume: z.boolean().default(true),
  starred: z.boolean().default(false), position: z.number().int().min(-1e6).max(1e6).default(0), short: text(300), flag_text: text(300),
  by_year: z.array(z.object({ year: z.string().regex(/^(?:19|20)\d{2}$/, "Use a four-digit year."), value: z.string().trim().min(1).max(60), note: z.string().trim().max(120).default(""),
    flag: z.object({ text: z.string().trim().max(300).optional(), on: day.optional(), hide: z.boolean().optional() }).optional() })).max(20).default([]).transform((l) => JSON.stringify(l.sort((a, b) => b.year.localeCompare(a.year)))),
});
const year = z.number().int().min(1950, "Use a four-digit year.").max(2100, "Use a four-digit year.").nullable().default(null);
const Place = z.object({ company: name, title: text(200), from_year: year, to_year: year, still: z.boolean().default(false) })
  .refine((p) => !p.from_year || !p.to_year || p.to_year >= p.from_year, { message: "The last year is before the first." })
  .transform((p) => (p.still ? { ...p, to_year: null } : p));
const Person = z.object({ id, name, relationship: text(200), left_off: z.boolean().default(false),
  places: z.array(Place).max(20).default([]).refine((l) => new Set(l.map((p) => p.company.toLowerCase())).size === l.length, { message: "Each company can only be there once." }) });
// Sharing isn't built yet, so 'role_only' and 'named' are not accepted. The database refuses them too.
const TimeOff = z.object({ id, start_date: day, end_date: day, kind: z.enum(["vacation", "holiday", "day_off", "other"]), label: text(60) })
  .refine((t) => t.end_date >= t.start_date, { message: "The end date is before the start date." });
const Praise = z.object({ id, quote: z.string().trim().min(1).max(2000), from_name: name, from_role: text(200), permission: z.enum(["not_asked", "asked", "agreed", "declined"]).default("not_asked"), accomplishment_id: id.nullable().default(null) });
const Profile = z.object({ name: text(100), tagline: text(200), next_role: text(100), location: text(100), email: text(200), linkedin: text(300), education: text(500) });
const Audience = z.object({ id, name, pitch: text(400), strengths: z.array(z.string().trim().min(1).max(60)).max(12).default([]) });
const Criterion = z.object({ id, criterion: name, question: text(300), gap: text(1000), uses_deals: z.boolean().default(false), sort: z.number().int().min(0).max(1000).default(0), self_rating: z.number().int().min(1).max(3).default(1) });
const REMIND = "0 * * * *"; // every hour, and remind.ts acts only on the one that is 5am for the owner. It matches wrangler.jsonc.
const STAGES = ["first_meeting", "demo", "workshop", "value_assessment", "pov_start", "pov_end", "technical_validation", "won", "lost"] as const;
const size = z.number().int().min(0).max(1e10); // kept as typed
const customer = z.string().trim().min(1, "Every deal needs a customer description.").max(100).refine((t) => !looksNamed(t), { message: NAMED }), product = z.string().trim().max(200).default("").transform((s) => s.split(",").map((x) => x.trim()).filter(Boolean));
const reason = z.string().refine((r) => REASONS.includes(r), { message: "Pick a reason from the list." }).nullable().default(null);
const years = z.number().int().min(1).max(10).nullable().optional(); // contract length; left out means unchanged
const pct = z.number().min(0).max(200).refine((n) => Math.abs(n * 10 - Math.round(n * 10)) < 1e-6, { message: "Use at most one decimal in a percentage." });
// Null: the amount is what the owner typed. Otherwise the amount is one year and the uplift is added, unless the owner says it's already in there.
const uplift = z.object({ pct, included: z.boolean().default(false) }).nullable().optional();
const DealInfo = z.object({ name: customer, product, size, type: z.enum(["new_logo", "expansion", "renewal", "cross_sell"]), years, learned: text(1000), start: day.nullable().optional() });
const Step = z.object({ stage: z.enum(STAGES), on: day, went_quiet: z.boolean().default(false) });
const NewDeal = DealInfo.extend({ id, role_id: id, steps: z.array(Step).min(1).max(10) });
const PastDeal = z.object({ id, name: customer, product, size, on: day.nullable().default(null), learned: text(1000), pov: z.boolean().nullable().optional(), type: z.enum(["new_logo", "expansion", "renewal", "cross_sell"]).nullable().optional(), years });
const Setup = z.object({ roles: z.array(Role).max(30), accomplishments: z.array(Accomplishment).max(300), me: z.object({ name: text(100), education: text(500) }).default({ name: null, education: null }) });
const Note = z.object({ id, entry_date: day, raw_text: z.string().max(20000).refine((s) => s.trim() !== "", { message: "Write something first." }) });

// Table and column names come only from this list, never from a request.
const EDITABLE = {
  roles: { table: "role", schema: Role, fixed: [] as string[] },
  accomplishments: { table: "accomplishment", schema: Accomplishment, fixed: ["journal_entry_id"] },
  praise: { table: "kudos", schema: Praise, fixed: [] as string[] },
  audiences: { table: "audience", schema: Audience, fixed: [] as string[] },
  "time-off": { table: "time_off", schema: TimeOff, fixed: [] as string[] },
} as const;

type Ctx = { Bindings: Env; Variables: { db: Client } };
const app = new Hono<Ctx>();

const connect = async (env: Env) => {
  const db = new Client({ connectionString: env.DB.connectionString });
  await db.connect();
  return db;
};

app.use(async (c, next) => {
  if (!(await isAllowed(c.req.raw, c.env))) return c.text("Sign in to continue.", 403);
  if (!isSameSite(c.req.raw)) return c.text("That request came from another site.", 403);
  await next();
  c.res = new Response(c.res.body, c.res);
  const h = c.res.headers;
  h.set("X-Robots-Tag", "noindex, nofollow");
  h.set("X-Content-Type-Options", "nosniff");
  h.set("Referrer-Policy", "no-referrer");
  h.set("X-Frame-Options", "DENY");
  if (c.env.LOCAL_DEV !== "yes")
    h.set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
});

app.use("/api/*", async (c, next) => {
  const db = await connect(c.env);
  c.set("db", db);
  try {
    await next();
  } finally {
    c.header("Cache-Control", "no-store");
    c.executionCtx.waitUntil(db.end());
  }
});

app.onError((e, c) => {
  if (e instanceof z.ZodError) return c.json({ error: e.issues[0]?.message ?? "Something in the form isn't right." }, 400);
  if (e instanceof SyntaxError) return c.json({ error: "That request couldn't be read." }, 400);
  const code = (e as { code?: string }).code;
  if (code === "23503") return c.json({ error: "Something else still uses this. Move or delete its stories first." }, 409);
  if (code === "23505") return c.json({ error: "That has already been saved." }, 409);
  if (code === "23P01") return c.json({ error: "Some of those days are already marked." }, 409);
  console.error("request failed", code ?? e.name); // never log what was written
  return c.json({ error: "That didn't save. Your text is still here, so try again." }, 500);
});

const record = async (db: Client, env: Env, today: string) => {
  const { rows: [r] } = await db.query<{ s: string }>("select (private.app_state($1) || jsonb_build_object('time_off', (select coalesce(jsonb_agg(to_jsonb(t) order by t.start_date desc), '[]') from private.time_off t), 'places', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from private.person_place x), 'together', (select coalesce(jsonb_agg(to_jsonb(y)), '[]') from private.accomplishment_person y), 'crew', (select coalesce(jsonb_agg(jsonb_build_object('deal_id', w.opportunity_id, 'person_id', w.person_id)), '[]') from private.opportunity_person w), 'deal_roles', (select coalesce(jsonb_object_agg(o.id, o.role_id), '{}') from private.opportunity o), 'described', (select coalesce(jsonb_agg(to_jsonb(k) order by k.name), '[]') from private.customer_detail k), 'email', $2::boolean, 'reminder', (select to_jsonb(m) - 'id' from private.reminder m)))::text as s", [today, Boolean(env.MAIL)]);
  return r.s;
};
app.get("/api/state", async (c) => c.body(await record(c.var.db, c.env, day.parse(c.req.query("today"))), 200, { "Content-Type": "application/json" }));

app.get("/api/export", async (c) => {
  const d = await dump(c.var.db);
  return c.body(d.text, 200, { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="field-notes-export.json"` });
});

app.post("/api/notes", async (c) => {
  const n = Note.parse(await c.req.json());
  // The id is made on the device, so a double tap or a retry can't file the note twice.
  await c.var.db.query("insert into private.journal_entry (id, entry_date, raw_text, source) values ($1, $2, $3, 'app') on conflict (id) do nothing", [n.id, n.entry_date, n.raw_text]);
  return c.json({ ok: true });
});
app.post("/api/notes/:id/:act{hide|restore}", async (c) => {
  const { rowCount } = await c.var.db.query(
    `update private.journal_entry set hidden_at = ${c.req.param("act") === "hide" ? "now()" : "null"} where id = $1`, [id.parse(c.req.param("id"))]);
  return rowCount ? c.json({ ok: true }) : c.json({ error: "That entry no longer exists." }, 404);
});
app.delete("/api/notes/:id", async (c) => {
  const { rows: [r] } = await c.var.db.query<{ ok: boolean }>("select private.purge_note($1) as ok", [id.parse(c.req.param("id"))]);
  return r.ok ? c.json({ ok: true }) : c.json({ error: "Remove the entry first, then delete it permanently." }, 409);
});

app.post("/api/notes/:id/done", async (c) => {
  const b = z.object({ line: z.string().min(1).max(500), done: z.boolean() }).parse(await c.req.json()), n = id.parse(c.req.param("id"));
  await c.var.db.query(b.done ? "insert into private.loose_end_done (journal_entry_id, line) values ($1, $2) on conflict do nothing" : "delete from private.loose_end_done where journal_entry_id = $1 and line = $2", [n, b.line]);
  return c.json({ ok: true });
});

app.put("/api/profile", async (c) => {
  const p = Profile.parse(await c.req.json());
  await c.var.db.query("insert into private.profile (name, tagline, next_role, location, email, linkedin, education) values ($1, $2, $3, $4, $5, $6, $7) on conflict (id) do update set name = $1, tagline = $2, next_role = $3, location = $4, email = $5, linkedin = $6, education = $7", [p.name, p.tagline, p.next_role, p.location, p.email, p.linkedin, p.education]);
  return c.json({ ok: true });
});

app.put("/api/portfolio-words", async (c) => {
  const w = Words.parse(await c.req.json());
  await c.var.db.query("insert into private.profile (portfolio) values ($1) on conflict (id) do update set portfolio = $1", [JSON.stringify(w)]);
  return c.json({ ok: true });
});

/** Everything inside is saved, or none of it. */
async function together<T>(db: Client, work: () => Promise<T>) {
  await db.query("begin");
  try { const r = await work(); await db.query("commit"); return r; } catch (e) { await db.query("rollback"); throw e; }
}
const insert = (db: Client, table: string, v: Record<string, unknown>) => {
  const cols = Object.keys(v);
  return db.query(`insert into private.${table} (${cols.join(", ")}) values (${cols.map((_, i) => `$${i + 1}`).join(", ")}) on conflict (id) do nothing`, Object.values(v));
};

// First-time setup from a resume. All of it is saved, or none of it.
app.post("/api/setup", async (c) => {
  const v = Setup.parse(await c.req.json()), db = c.var.db;
  await together(db, async () => {
    for (const r of v.roles) await insert(db, "role", r);
    for (const a of v.accomplishments) await insert(db, "accomplishment", a);
    // Only fills blanks. Anything already written stays.
    if (v.me.name || v.me.education) await db.query("insert into private.profile as p (name, education) values ($1, $2) on conflict (id) do update set name = coalesce(p.name, $1), education = coalesce(p.education, $2)", [v.me.name, v.me.education]);
  });
  return c.json({ ok: true });
});


for (const [path, { table, schema, fixed }] of Object.entries(EDITABLE)) {
  app.post(`/api/${path}`, async (c) => {
    await insert(c.var.db, table, schema.parse(await c.req.json()) as Record<string, unknown>);
    return c.json({ ok: true });
  });
  app.put(`/api/${path}/:id`, async (c) => {
    const body = (await c.req.json()) as Record<string, unknown>;
    const rowId = id.parse(c.req.param("id"));
    const v = schema.parse({ ...body, id: rowId }) as Record<string, unknown>;
    const cols = Object.keys(v).filter((k) => k !== "id" && !(fixed as readonly string[]).includes(k));
    // updated_at must match what was on screen, so a stale tab can't overwrite a newer edit.
    const { rowCount } = await c.var.db.query(
      `update private.${table} set ${cols.map((k, i) => `${k} = $${i + 3}`).join(", ")} where id = $1 and updated_at = $2::timestamptz`,
      [rowId, z.string().parse(body.updated_at), ...cols.map((k) => v[k])]);
    return rowCount ? c.json({ ok: true }) : c.json({ error: "This was changed on another device. Close it and open it again to see the latest." }, 409);
  });
  app.delete(`/api/${path}/:id`, async (c) => {
    await c.var.db.query(`delete from private.${table} where id = $1`, [id.parse(c.req.param("id"))]);
    return c.json({ ok: true });
  });
}

// ---------- People ----------
function people(app: Hono<Ctx>) {
  // A person is always saved with every company they worked at, so the list on screen is the whole list.
  const setPlaces = async (db: Client, person: string, list: z.infer<typeof Place>[]) => {
    await db.query("delete from private.person_place where person_id = $1", [person]);
    for (const p of list) await db.query("insert into private.person_place (person_id, company, title, from_year, to_year, still) values ($1, $2, $3, $4, $5, $6)", [person, p.company, p.title, p.from_year, p.to_year, p.still]);
  };
  const link = (db: Client, bullet: string, person: string) => db.query("insert into private.accomplishment_person (accomplishment_id, person_id) values ($1, $2) on conflict do nothing", [bullet, person]);
  app.post("/api/people", async (c) => {
    const body = await c.req.json(), p = Person.parse(body), { bullets } = z.object({ bullets: z.array(id).max(300).default([]) }).parse(body), db = c.var.db;
    await together(db, async () => {
      const { rowCount } = await db.query("insert into private.person (id, name, relationship, left_off) values ($1, $2, $3, $4) on conflict (id) do nothing", [p.id, p.name, p.relationship, p.left_off]);
      if (!rowCount) return; // a double tap or a retry
      await setPlaces(db, p.id, p.places);
      for (const b of bullets) await link(db, b, p.id);
    });
    return c.json({ ok: true });
  });
  app.put("/api/people/:id", async (c) => {
    const body = (await c.req.json()) as Record<string, unknown>, p = Person.parse({ ...body, id: c.req.param("id") }), db = c.var.db;
    const ok = await together(db, async () => {
      const { rowCount } = await db.query("update private.person set name = $3, relationship = $4, left_off = $5 where id = $1 and updated_at = $2::timestamptz", [p.id, z.string().parse(body.updated_at), p.name, p.relationship, p.left_off]);
      if (rowCount) await setPlaces(db, p.id, p.places);
      return rowCount;
    });
    return ok ? c.json({ ok: true }) : c.json({ error: STALE }, 409);
  });
  app.delete("/api/people/:id", async (c) => { await c.var.db.query("delete from private.person where id = $1", [id.parse(c.req.param("id"))]); return c.json({ ok: true }); });
  // Who worked on which deals. Only what changed is sent, so a stale screen can't undo a link made on another device.
  app.put("/api/deal-people", async (c) => {
    const pairs = z.array(z.object({ deal_id: id, person_id: id })).max(2000).default([]), b = z.object({ add: pairs, remove: pairs, fresh: z.array(Person).max(50).default([]) }).parse(await c.req.json()), db = c.var.db, split = (l: z.infer<typeof pairs>) => [l.map((x) => x.deal_id), l.map((x) => x.person_id)];
    await together(db, async () => {
      for (const p of b.fresh) if ((await db.query("insert into private.person (id, name, relationship, left_off) values ($1, $2, $3, $4) on conflict (id) do nothing", [p.id, p.name, p.relationship, p.left_off])).rowCount) await setPlaces(db, p.id, p.places);
      await db.query("delete from private.opportunity_person w using unnest($1::uuid[], $2::uuid[]) as x(d, p) where w.opportunity_id = x.d and w.person_id = x.p", split(b.remove));
      // A deal or person that has since been deleted is skipped.
      await db.query("insert into private.opportunity_person (opportunity_id, person_id) select o.id, p.id from unnest($1::uuid[], $2::uuid[]) as x(d, p) join private.opportunity o on o.id = x.d join private.person p on p.id = x.p on conflict do nothing", split(b.add));
    });
    return c.json({ ok: true });
  });
  // Who did this bullet with the owner.
  app.put("/api/accomplishments/:id/people/:person", async (c) => {
    const bullet = id.parse(c.req.param("id")), person = id.parse(c.req.param("person")), { on } = z.object({ on: z.boolean() }).parse(await c.req.json());
    if (on) await link(c.var.db, bullet, person); else await c.var.db.query("delete from private.accomplishment_person where accomplishment_id = $1 and person_id = $2", [bullet, person]);
    return c.json({ ok: true });
  });
}

// Puts a role's bullets in the order they're shown on screen.
app.post("/api/bullets/order", async (c) => {
  const { ids } = z.object({ ids: z.array(id).min(1).max(300) }).parse(await c.req.json());
  await c.var.db.query("update private.accomplishment a set position = x.n from unnest($1::uuid[]) with ordinality as x(id, n) where a.id = x.id", [ids]);
  return c.json({ ok: true });
});

// ---------- Deals ----------
const STALE = "This was changed on another device. Close it and open it again to see the latest.";
/** A deal is won or lost because its last step says so. The two are always set together. */
async function addStep(db: Client, deal: string, s: z.infer<typeof Step>) {
  const over = s.stage === "won" || s.stage === "lost";
  await db.query("insert into private.stage_event (opportunity_id, stage, occurred_on) values ($1, $2, $3)", [deal, over ? "closed" : s.stage, s.on]);
  // Any step is news, so a pending "have you heard from them?" is settled.
  await db.query("update private.opportunity set ask_again_on = null where id = $1", [deal]);
  if (over) await db.query("update private.opportunity set outcome = $2, close_date = $3, went_quiet = $4, lost_reason = $5 where id = $1", [deal, s.stage, s.on, s.stage === "lost" && s.went_quiet, s.stage === "lost" && s.went_quiet ? QUIET : null]);
  if (s.stage === "won") await stamp(db, { deal });
}
/** Gives won deals their year's uplift and keeps the percentage on the deal, so later rate changes never touch it. Past deals are left for the owner to settle. */
const stamp = (db: Client, by: { deal: string } | { year: number }) => db.query(`update private.opportunity o set annual_usd = o.net_acv_usd, uplift_pct = r.pct, net_acv_usd = round(o.net_acv_usd * (1 + r.pct / 100)) from private.uplift_rate r where ${"deal" in by ? "o.id = $1" : "r.year = $1"} and o.outcome = 'won' and not o.is_past and o.uplift_pct is null and o.net_acv_usd is not null and r.contract_years = o.contract_years and r.year = extract(year from o.close_date)`, ["deal" in by ? by.deal : by.year]);
/** The amount that counts, the plain yearly amount and the percentage, ready to save. */
async function amounts(db: Client, deal: string, size: number, u: z.infer<typeof uplift>, newYears: number | null | undefined, on: string | null) {
  const { rows: [o] } = await db.query<{ net: string; annual: string | null; pct: string | null; years: number | null }>("select net_acv_usd as net, annual_usd as annual, uplift_pct as pct, contract_years as years from private.opportunity where id = $1 for update", [deal]);
  const plain = [size, null, null], term = newYears === undefined ? o?.years : newYears;
  if (!o || !on || !term || term < 2) return plain;
  if (u === undefined) return o.pct !== null && Number(o.net) === size ? [o.net, o.annual, o.pct] : plain;
  if (!u) return plain;
  // Amounts show in whole dollars. If one didn't change, the cents stay.
  const annual = !u.included && o.annual !== null && Math.round(Number(o.annual)) === size ? o.annual : size;
  const { rows: [r] } = await db.query<{ net: string; annual: string }>("select case when $3::boolean then $1::numeric else round($1::numeric * (1 + $2::numeric / 100)) end as net, case when $3::boolean then round($1::numeric / (1 + $2::numeric / 100), 2) else $1::numeric end as annual", [annual, u.pct, u.included]);
  return [r.net, r.annual, u.pct];
}
const LATE_START = "A deal can't start after its first step or its close date.";
function deals(app: Hono<Ctx>) {
  app.post("/api/deals", async (c) => {
    const { deals: list } = z.object({ deals: z.array(NewDeal).min(1).max(200) }).parse(await c.req.json()), db = c.var.db;
    if (list.some((d) => d.start && d.steps.some((s) => s.on < d.start!))) return c.json({ error: LATE_START }, 409);
    await together(db, async () => {
      for (const d of list) {
        const { rowCount } = await db.query("insert into private.opportunity (id, role_id, name, deal_type, net_acv_usd, learned, products, start_date, contract_years) values ($1, $2, $3, $4, $5, $6, $7, $8, $9) on conflict (id) do nothing", [d.id, d.role_id, d.name, d.type, d.size, d.learned, d.product, d.start ?? null, d.years ?? null]);
        if (rowCount) for (const s of d.steps) await addStep(db, d.id, s);
      }
    });
    return c.json({ ok: true });
  });
  app.put("/api/deals/:id", async (c) => {
    const body = (await c.req.json()) as Record<string, unknown>, d = DealInfo.extend({ uplift, close: day.nullable().optional() }).parse(body), deal = id.parse(c.req.param("id")), at = z.string().parse(body.updated_at), db = c.var.db;
    const problem = await together(db, async () => {
      const { rows: [o] } = await db.query<{ outcome: string; start: string | null }>("select outcome, start_date::text as start from private.opportunity where id = $1 and updated_at = $2::timestamptz and not is_past for update", [deal, at]);
      if (!o) return STALE;
      const { rows: steps } = await db.query<{ stage: string; on: string }>("select stage, occurred_on::text as on from private.stage_event where opportunity_id = $1 order by occurred_on", [deal]);
      const start = d.start === undefined ? o.start : d.start, before = steps.filter((x) => x.stage !== "closed"), shut = steps.find((x) => x.stage === "closed"), close = o.outcome === "open" ? null : d.close ?? shut?.on ?? null;
      if (close && before.some((x) => x.on > close)) return "A deal can't close before its last step.";
      if (start && ((close && start > close) || before.some((x) => x.on < start))) return LATE_START;
      // The close date is also the Won or Lost step, so they always change together.
      if (close && shut && close !== shut.on) { await db.query("delete from private.stage_event where opportunity_id = $1 and stage = 'closed'", [deal]); await db.query("insert into private.stage_event (opportunity_id, stage, occurred_on) values ($1, 'closed', $2)", [deal, close]); }
      const [net, annual, rate] = await amounts(db, deal, d.size, d.uplift, d.years, o.outcome === "won" ? close : null);
      await db.query("update private.opportunity set annual_usd = $11, uplift_pct = $12, name = $2, deal_type = $3, net_acv_usd = $4, learned = $5, products = $6, start_date = $7, close_date = coalesce($8, close_date), contract_years = case when $9::boolean then $10::smallint else contract_years end where id = $1", [deal, d.name, d.type, net, d.learned, d.product, start, close, d.years !== undefined, d.years ?? null, annual, rate]);
    });
    return problem ? c.json({ error: problem }, 409) : c.json({ ok: true });
  });
  // Past deals: a customer, a size, and a close date and product if the owner has them. No steps.
  app.post("/api/past", async (c) => {
    const b = z.object({ deals: z.array(PastDeal.extend({ role_id: id })).min(1).max(500) }).parse(await c.req.json()), db = c.var.db;
    await together(db, async () => {
      for (const d of b.deals) await db.query("insert into private.opportunity (id, role_id, name, products, net_acv_usd, learned, close_date, outcome, is_past) values ($1, $2, $3, $4, $5, $6, $7, 'won', true) on conflict (id) do nothing", [d.id, d.role_id, d.name, d.product, d.size, d.learned, d.on]);
    });
    return c.json({ ok: true });
  });
  app.put("/api/past/:id", async (c) => {
    const body = (await c.req.json()) as Record<string, unknown>, d = PastDeal.extend({ uplift }).parse({ ...body, id: c.req.param("id") });
    const at = z.string().parse(body.updated_at), db = c.var.db;
    const rowCount = await together(db, async () => {
      const [net, annual, rate] = await amounts(db, d.id, d.size, d.uplift, d.years, d.on);
      return (await db.query("update private.opportunity set annual_usd = $14, uplift_pct = $15, name = $3, products = $4, net_acv_usd = $5, learned = $6, close_date = $7, ran_pov = case when $8::boolean then $9::boolean else ran_pov end, deal_type = case when $10::boolean then $11 else deal_type end, contract_years = case when $12::boolean then $13::smallint else contract_years end where id = $1 and updated_at = $2::timestamptz and is_past and outcome = 'won'", [d.id, at, d.name, d.product, net, d.learned, d.on, d.pov !== undefined, d.pov ?? null, d.type !== undefined, d.type ?? null, d.years !== undefined, d.years ?? null, annual, rate])).rowCount;
    });
    return rowCount ? c.json({ ok: true }) : c.json({ error: STALE }, 409);
  });
  // A past loss. Its contract value is never sent or changed here.
  app.put("/api/losses/:id", async (c) => {
    const body = (await c.req.json()) as Record<string, unknown>, d = PastDeal.omit({ size: true, on: true, years: true }).extend({ on: day, reason }).parse({ ...body, id: c.req.param("id") });
    const { rowCount } = await c.var.db.query("update private.opportunity set name = $3, products = $4, learned = $5, close_date = $6, lost_reason = $7, ran_pov = case when $8::boolean then $9::boolean else ran_pov end where id = $1 and updated_at = $2::timestamptz and is_past and outcome = 'lost'", [d.id, z.string().parse(body.updated_at), d.name, d.product, d.learned, d.on, d.reason, d.pov !== undefined, d.pov ?? null]);
    return rowCount ? c.json({ ok: true }) : c.json({ error: STALE }, 409);
  });
  // Industry and size, for the customer list on the portfolio.
  app.put("/api/customer-details", async (c) => {
    const b = z.object({ name: customer, industry: z.enum(INDUSTRIES, { message: "Pick an industry." }), fortune: z.union([z.literal(100), z.literal(500)]).nullable(), revenue: z.enum(REVENUES).nullable() }).parse(await c.req.json());
    await c.var.db.query("insert into private.customer_detail (name, industry, fortune, revenue) values (lower(trim($1)), $2, $3, $4) on conflict (name) do update set industry = excluded.industry, fortune = excluded.fortune, revenue = excluded.revenue", [b.name, b.industry, b.fortune, b.revenue]);
    return c.json({ ok: true });
  });
  app.delete("/api/deals/:id", async (c) => { await c.var.db.query("delete from private.opportunity where id = $1", [id.parse(c.req.param("id"))]); return c.json({ ok: true }); });
  app.post("/api/deals/:id/steps", async (c) => {
    const s = Step.parse(await c.req.json()), deal = id.parse(c.req.param("id")), db = c.var.db;
    const problem = await together(db, async () => {
      const { rows: [d] } = await db.query<{ outcome: string }>("select outcome from private.opportunity where id = $1 for update", [deal]);
      if (!d) return "That deal no longer exists.";
      if (d.outcome !== "open") return "This deal is already closed. Undo its last step first.";
      const { rows: [e] } = await db.query<{ late: boolean; again: boolean }>("select coalesce(max(occurred_on) > $2::date, false) as late, coalesce(bool_or(stage = $3), false) as again from private.stage_event where opportunity_id = $1", [deal, s.on, s.stage]);
      if (e.late) return "This deal already has a later step.";
      if (e.again) return "That step is already recorded.";
      await addStep(db, deal, s);
    });
    return problem ? c.json({ error: problem }, 409) : c.json({ ok: true });
  });
  app.delete("/api/deals/:id/steps/last", async (c) => {
    const deal = id.parse(c.req.param("id")), db = c.var.db;
    const done = await together(db, async () => {
      await db.query("select 1 from private.opportunity where id = $1 for update", [deal]);
      const { rows } = await db.query<{ id: string; stage: string }>("select e.id, e.stage from private.stage_event e join private.stage s on s.key = e.stage where e.opportunity_id = $1 order by e.occurred_on desc, s.sort desc", [deal]);
      if (rows.length < 2) return false;
      await db.query("delete from private.stage_event where id = $1", [rows[0].id]);
      if (rows[0].stage === "closed") await db.query("update private.opportunity set outcome = 'open', close_date = null, went_quiet = false, lost_reason = null, net_acv_usd = coalesce(round(annual_usd), net_acv_usd), annual_usd = null, uplift_pct = null where id = $1", [deal]);
      return true;
    });
    return done ? c.json({ ok: true }) : c.json({ error: "A deal keeps its first step. Delete the deal instead." }, 409);
  });
  // "Have you heard from them?" Yes or not yet: ask again later. No: it's a loss, logged as a step.
  app.put("/api/deals/:id/ask-again", async (c) => {
    const b = z.object({ on: day.nullable() }).parse(await c.req.json());
    const { rowCount } = await c.var.db.query("update private.opportunity set ask_again_on = $2 where id = $1 and outcome = 'open' and not is_past", [id.parse(c.req.param("id")), b.on]);
    return rowCount ? c.json({ ok: true }) : c.json({ error: STALE }, 409);
  });
  app.put("/api/deals/:id/lost-reason", async (c) => {
    const b = z.object({ reason }).parse(await c.req.json());
    const { rowCount } = await c.var.db.query("update private.opportunity set lost_reason = $2, went_quiet = $3 where id = $1 and outcome = 'lost' and not is_past", [id.parse(c.req.param("id")), b.reason, b.reason === QUIET]);
    return rowCount ? c.json({ ok: true }) : c.json({ error: STALE }, 409);
  });
  app.put("/api/target", async (c) => {
    const t = z.object({ year: z.number().int().min(1990).max(2100), target: z.number().int().min(1).max(1e10) }).parse(await c.req.json());
    await c.var.db.query("insert into private.quota_period (label, start_date, end_date, target_usd) values ($1::text, make_date($2::int, 1, 1), make_date($2::int, 12, 31), $3) on conflict (label) do update set target_usd = $3", [String(t.year), t.year, t.target]);
    return c.json({ ok: true });
  });
  // Each comp plan year has its own uplift rates. New rates reach only won deals still waiting for one.
  app.put("/api/uplifts", async (c) => {
    const b = z.object({ year: z.number().int().min(1990).max(2100), rates: z.array(z.object({ years: z.number().int().min(2).max(10), pct: pct.nullable() })).max(9) }).parse(await c.req.json()), db = c.var.db;
    await together(db, async () => {
      for (const r of b.rates) await (r.pct === null ? db.query("delete from private.uplift_rate where year = $1 and contract_years = $2", [b.year, r.years]) : db.query("insert into private.uplift_rate (year, contract_years, pct) values ($1, $2, $3) on conflict (year, contract_years) do update set pct = $3", [b.year, r.years, r.pct]));
      await stamp(db, { year: b.year });
    });
    return c.json({ ok: true });
  });
}

// ---------- Promotion ----------
function promotion(app: Hono<Ctx>) {
  const evidence = async (db: Client, criterion: string, list: string[]) => {
    await db.query("delete from private.promo_evidence where criterion_id = $1", [criterion]);
    for (const a of new Set(list)) await db.query("insert into private.promo_evidence (criterion_id, accomplishment_id) values ($1, $2)", [criterion, a]);
  };
  const Links = z.object({ evidence: z.array(id).max(50).default([]) });
  app.post("/api/criteria", async (c) => {
    const list = z.object({ criteria: z.array(Criterion).min(1).max(30) }).parse(await c.req.json()).criteria, db = c.var.db;
    await together(db, async () => { for (const x of list) await insert(db, "promo_criterion", { ...x, target_title: "Next role" }); });
    return c.json({ ok: true });
  });
  app.put("/api/criteria/:id", async (c) => {
    const body = (await c.req.json()) as Record<string, unknown>, rowId = id.parse(c.req.param("id")), v = Criterion.parse({ ...body, id: rowId }), { evidence: list } = Links.parse(body), db = c.var.db;
    const ok = await together(db, async () => {
      const { rowCount } = await db.query("update private.promo_criterion set criterion = $3, question = $4, gap = $5, uses_deals = $6, sort = $7, self_rating = $8 where id = $1 and updated_at = $2::timestamptz", [rowId, z.string().parse(body.updated_at), v.criterion, v.question, v.gap, v.uses_deals, v.sort, v.self_rating]);
      if (rowCount) await evidence(db, rowId, list);
      return rowCount;
    });
    return ok ? c.json({ ok: true }) : c.json({ error: STALE }, 409);
  });
  app.delete("/api/criteria/:id", async (c) => { await c.var.db.query("delete from private.promo_criterion where id = $1", [id.parse(c.req.param("id"))]); return c.json({ ok: true }); });
}

// ---------- Portfolio links ----------
const said = (max: number) => z.string().max(max);
const CareerLine = z.object({ on: z.iso.date(), tagline: said(400), roles: z.array(z.object({ company: said(200), title: said(200), start_date: z.iso.date(), end_date: z.iso.date().nullable() })).min(1).max(30), flags: z.array(z.object({ role: z.number().int().min(0).max(29), month: z.string().regex(/^\d{4}-\d{2}$/).nullable() })).max(200) });
// Only which projects. Their words are filled in here, so nothing typed can ride along.
const Own = z.array(z.object({ key: z.enum(KEYS) })).max(KEYS.length).default([]).transform((l) => projects(l.map((p) => p.key)));
const total = z.number().min(0).max(1e12), count = z.number().int().min(0).max(1e5);
/** Totals only: no customer, product or name can ride along. */
const Totals = z.object({
  year: z.string().regex(/^\d{4}$/), percent: count, closed: total, quota: total, lines: z.array(z.object({ year: z.string().regex(/^\d{4}$/), points: z.array(z.object({ on: day, total })).min(1).max(366) })).min(1).max(3),
  average: z.object({ now: total, before: total.nullable(), noRenewals: z.boolean().optional() }).nullable(), sizes: z.array(z.object({ label: said(40), count, total })).max(5), wins: count, from: day, to: day,
  latest: z.object({ year: z.string().regex(/^\d{4}$/), closed: total, wins: count, average: total, noRenewals: z.boolean().optional(), pov: z.object({ won: count, ran: count }).nullable() }).optional(),
});
/** Industries, counts and sizes, with at most five descriptions. Revenue can only be a range. */
const Tally = z.object({ customers: count, deals: count, fortune: count, largest: total, total });
const Listed = z.object({
  rows: z.array(Tally.extend({ industry: z.enum([...INDUSTRIES, OTHER]) })).min(1).max(INDUSTRIES.length + 1), all: Tally,
  top: z.array(z.object({ what: said(100), revenue: z.enum([...REVENUES, ""]), year: z.string().regex(/^\d{4}$/), size: total })).max(5),
});
/** Exactly what a stranger may see. Anything not listed here, private details included, is dropped. */
const Snapshot = z.object({
  name: said(100), pitch: said(400), location: said(100), email: said(200), linkedin: said(300),
  numbers: z.array(z.object({ big: said(60), label: said(120) })).max(4),
  stories: z.array(z.object({ title: said(1000), years: z.array(z.object({ year: said(4), value: said(60), note: said(120) })).max(20).default([]), metric: said(300), about: said(200), situation: said(8000), action: said(8000), result: said(8000) })).max(12),
  quotes: z.array(z.object({ quote: said(2000), who: said(200) })).max(6),
  career: CareerLine.optional(),
  brief: Words.omit({ quota: true }).optional(),
  results: Totals.optional(),
  customers: Listed.optional(),
  projects: Own,
});
function links(app: Hono<Ctx>) {
  app.post("/api/links", async (c) => {
    if (!c.env.SHARE_URL) return c.json({ error: "Links aren't switched on yet." }, 409);
    const b = z.object({ audience: name, days: z.number().int().min(1).max(90), snapshot: Snapshot }).parse(await c.req.json());
    const token = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, "0")).join("");
    await c.var.db.query("insert into private.share_link (audience, snapshot, token_hash, expires_at) values ($1, $2, $3, now() + make_interval(days => $4))", [b.audience, JSON.stringify(b.snapshot), await hash(token), b.days]);
    return c.json({ ok: true, url: `${c.env.SHARE_URL}/${token}` }); // shown once; only its fingerprint is stored
  });
  // Nothing is stored.
  app.post("/api/portfolio-pdf", async (c) => {
    const p = Snapshot.parse(await c.req.json());
    const r = c.env.BROWSER ? await pdf(c.env.BROWSER, p).catch(() => null) : null;
    if (r && r.ok) return c.body(await r.arrayBuffer(), 200, { "Content-Type": "application/pdf" });
    console.error("making the PDF failed", r ? r.status : "no answer"); // never log what was on it
    return c.json({ error: r && r.status === 429 ? "That was too soon after the last one. Wait ten seconds and try again." : "The PDF couldn't be made. Try again in a minute." }, 503);
  });
  app.post("/api/links/:id/off", async (c) => { await c.var.db.query("select private.end_link($1)", [id.parse(c.req.param("id"))]); return c.json({ ok: true }); });
}

people(app);
deals(app);
promotion(app);
links(app);
// Kept apart from the main read, because it's long and only the Resume and setup pages need it.
app.get("/api/resume", async (c) => {
  const { rows: [r] } = await c.var.db.query<{ body: string; saved_at: string }>("select body, saved_at from private.resume_original");
  return c.json({ body: r?.body ?? "", saved_at: r?.saved_at ?? null });
});
app.put("/api/resume", async (c) => {
  const { body } = z.object({ body: z.string().max(60000).refine((s) => s.trim() !== "", { message: "Paste your resume first." }) }).parse(await c.req.json());
  await c.var.db.query("insert into private.resume_original (body) values ($1) on conflict (id) do update set body = $1, saved_at = now()", [body]);
  return c.json({ ok: true });
});
app.delete("/api/resume", async (c) => { await c.var.db.query("delete from private.resume_original"); return c.json({ ok: true }); });

app.put("/api/reminder", async (c) => {
  const b = z.object({ enabled: z.boolean().optional(), days: z.array(z.number().int().min(0).max(6)).min(1, { message: "Keep at least one day." }).max(7).optional() }).parse(await c.req.json());
  await c.var.db.query("insert into private.reminder (enabled, days) values (coalesce($1, true), coalesce($2::smallint[], '{1,2,3,4,5}')) on conflict (id) do update set enabled = coalesce($1, private.reminder.enabled), days = coalesce($2::smallint[], private.reminder.days)", [b.enabled ?? null, b.days ?? null]);
  return c.json({ ok: true });
});
app.get("/api/config", (c) => c.json({ sharing: Boolean(c.env.SHARE_URL) }));
app.all("/api/*", (c) => c.json({ error: "Not found." }, 404));
// The page brings the record with it, so opening the app takes one trip instead of two. The first part goes out at once, and the
// app's files load while the database answers. It holds private data, so a device must never store it. If the record can't be read, the app asks again.
app.get("/", (c) => {
  const [top, end] = new TextDecoder().decode(SITE["/index.html"].body).split("<!--record-->"), { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const send = async () => {
    const out = writable.getWriter(), put = (t: string) => out.write(new TextEncoder().encode(t));
    let db: Client | undefined;
    try {
      const first = put(top);
      try {
        db = await connect(c.env);
        const s = await record(db, c.env, new Date().toISOString().slice(0, 10)); // the record is the same whatever the date
        await first; await put(`<script type="application/json" id="record">${s.replaceAll("<", "\\u003c")}</script>`);
      } catch (e) { console.error("sending the record with the page failed", (e as { code?: string }).code ?? (e as Error).name); }
      await put(end); await out.close();
    } catch { /* the owner closed the page before it finished */ } finally { await db?.end().catch(() => {}); }
  };
  if (c.req.method === "GET") c.executionCtx.waitUntil(send()); else void writable.close();
  return c.body(readable, 200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
});
app.get("*", (c) => {
  const f = Object.hasOwn(SITE, c.req.path) ? SITE[c.req.path] : undefined;
  if (!f) return c.text("Not found.", 404);
  // Built files have a fingerprint in their name, so they never change. The page itself is always checked.
  return c.body(f.body, 200, { "Content-Type": f.type, "Cache-Control": c.req.path.startsWith("/assets/") ? "private, max-age=31536000, immutable" : "private, no-cache" });
});
app.all("*", (c) => c.text("Not found.", 404));

export default {
  fetch: app.fetch,
  async scheduled(event, env) {
    const db = await connect(env);
    try {
      if (event.cron === REMIND) { console.log("reminder:", await remind(db, env)); return; }
      // Links that are over go first, so tonight's copy doesn't keep them. If this fails, the backup still runs.
      await db.query("select private.clear_ended_links()").catch((e) => console.error("clearing ended links failed", String(e)));
      await runBackup(db, env.BACKUPS);
    } finally { await db.end(); }
  },
} satisfies ExportedHandler<Env>;
