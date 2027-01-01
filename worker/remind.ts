import type { Client } from "pg";
import { addDays, long, WORKDAYS } from "../src/data.ts";
import { APP_NAME } from "../src/brand.ts";
import type { Env } from "./env.ts";

const HOUR = 5;
/** The owner's date and hour. The schedule fires every hour, and only one of them is 5am. */
export function localTime(now: Date, zone: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(now).map((x) => [x.type, x.value]));
  return { today: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

const dow = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay();
/** Common US holidays. One on a Saturday is taken on Friday, and one on a Sunday on Monday. The owner marks any others as time off. */
export function isHoliday(d: string) {
  const [y, m, n] = d.split("-").map(Number), w = dow(d), nth = Math.ceil(n / 7);
  const fixed = (x: string) => { const [mm, dd] = x.split("-").map(Number); return [y, y + 1].some((year) => { const on = `${year}-${x}`, k = dow(on); return (k === 6 ? addDays(on, -1) : k === 0 ? addDays(on, 1) : on) === d && mm > 0 && dd > 0; }); };
  return ["01-01", "06-19", "07-04", "12-25"].some(fixed)
    || (w === 1 && ((m === 1 && nth === 3) || (m === 5 && n > 24) || (m === 9 && nth === 1)))
    || (m === 11 && ((w === 4 && nth === 4) || (w === 5 && n >= 23 && n <= 29)));
}
/** The workday a morning asks about, or null for no email. Days the owner doesn't work are skipped, so Monday asks about Friday. */
export function dayToAsk(today: string, off: { start_date: string; end_date: string }[], days = WORKDAYS) {
  const away = (d: string) => !days.includes(dow(d)) || isHoliday(d) || off.some((t) => t.start_date <= d && d <= t.end_date);
  if (away(today)) return null;
  let last = addDays(today, -1);
  while (!days.includes(dow(last))) last = addDays(last, -1); // today is a workday, so this ends within a week
  return away(last) ? null : last;
}

/** Nothing about the owner's work: an inbox isn't private enough for that. */
export function letter(to: string, day: string, from: string, app: string) {
  const subject = `Nothing in ${APP_NAME} for ${long(day)}`;
  const text = `You haven't added anything since ${long(day)} began. A few lines is plenty.\r\n\r\nWrite it now: ${app}/#journal\r\n\r\nIf you were off that day, mark it under Time off in the journal.`;
  return [`From: ${APP_NAME} <${from}>`, `To: <${to}>`, `Subject: ${subject}`, `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`, `Message-ID: <${crypto.randomUUID()}@${from.split("@")[1]}>`, "MIME-Version: 1.0", "Content-Type: text/plain; charset=utf-8", "", text].join("\r\n");
}
export async function sendMail(env: Env, day: string) {
  if (!env.MAIL || !env.ALLOWED_EMAIL || !env.MAIL_FROM || !env.APP_URL) throw new Error("Email isn't set up.");
  const { EmailMessage } = await import("cloudflare:email");
  await env.MAIL.send(new EmailMessage(env.MAIL_FROM, env.ALLOWED_EMAIL, letter(env.ALLOWED_EMAIL, day, env.MAIL_FROM, env.APP_URL)));
}

const save = (db: Client, sent: string | null, error: string | null) => db.query("insert into private.reminder (last_sent_on, last_error) values ($1, $2) on conflict (id) do update set last_sent_on = coalesce($1, private.reminder.last_sent_on), last_error = $2", [sent, error]);
export async function remind(db: Client, env: Env, now = new Date(), send = sendMail) {
  const zone = env.TIME_ZONE || "UTC", { today, hour } = localTime(now, zone);
  if (hour !== HOUR) return "not 5am";
  const { rows: [r] } = await db.query<{ enabled: boolean; days: number[]; sent: boolean }>("select enabled, days, coalesce(last_sent_on = $1::date, false) as sent from private.reminder", [today]);
  if (r && (!r.enabled || r.sent)) return r.sent ? "already sent" : "off";
  const { rows: off } = await db.query<{ start_date: string; end_date: string }>("select start_date::text, end_date::text from private.time_off where end_date >= $1::date - 7", [today]);
  const day = dayToAsk(today, off, r?.days);
  if (!day) return "a day off";
  const { rows: [c] } = await db.query<{ yes: boolean }>("select private.changed_since($1, $2) as yes", [day, zone]);
  if (c.yes) return "up to date";
  try { await send(env, day); } catch (e) { await save(db, null, String((e as Error).message ?? e).slice(0, 300)); throw e; }
  await save(db, today, null);
  return "sent";
}
