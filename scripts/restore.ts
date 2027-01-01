// Loads a backup into an EMPTY database that was just built from supabase/migrations.
// usage: DATABASE_URL=postgres://... node scripts/restore.ts field-notes-2027-01-01.json
import { readFileSync } from "node:fs";
import pg from "pg";

const file = process.argv[2];
if (!file || !process.env.DATABASE_URL) throw new Error("usage: DATABASE_URL=... node scripts/restore.ts <backup.json>");
const backup = JSON.parse(readFileSync(file, "utf8"));
if (backup.app !== "field-notes" || backup.format !== 1) throw new Error("This isn't a backup from this app.");
const raw: Record<string, Record<string, unknown>[]> = backup.tables;

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const q = async <T extends pg.QueryResultRow>(s: string, v?: unknown[]) => (await db.query<T>(s, v)).rows;
await q("begin");
try {
  const cols = await q<{ t: string; c: string }>("select table_name t, column_name c from information_schema.columns c join pg_tables p on p.schemaname = c.table_schema and p.tablename = c.table_name where table_schema = 'private'");
  const deps = await q<{ child: string; parent: string }>("select c.relname child, p.relname parent from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_class p on p.oid = k.confrelid join pg_namespace n on n.oid = c.relnamespace where k.contype = 'f' and n.nspname = 'private' and c.oid <> p.oid");
  const known = new Map<string, Set<string>>();
  for (const { t, c } of cols) known.set(t, (known.get(t) ?? new Set()).add(c));
  for (const [t, rows] of Object.entries(raw)) {
    if (!known.has(t)) throw new Error(`The database has no table "${t}". Run every migration first.`);
    for (const k of Object.keys(rows[0] ?? {})) if (!known.get(t)!.has(k)) throw new Error(`"${t}" has no column "${k}". Run every migration first.`);
  }
  // Parents before children.
  const order: string[] = [];
  const visit = (t: string) => { if (order.includes(t)) return; deps.filter((d) => d.child === t).forEach((d) => visit(d.parent)); order.push(t); };
  Object.keys(raw).sort().forEach(visit);
  const LOOKUPS = ["stage", "deal_type", "audience"]; // filled by the migrations themselves, so the backup's copy replaces them
  for (const t of known.keys()) {
    const [{ n }] = await q<{ n: number }>(`select count(*)::int n from private."${t}"`);
    if (n && !LOOKUPS.includes(t)) throw new Error(`"${t}" already has ${n} rows. Restore only into an empty database.`);
  }
  for (const t of LOOKUPS) await q(`delete from private."${t}"`);
  let total = 0;
  for (const t of order) {
    if (!raw[t]?.length) continue;
    // Only the columns the backup has, so one taken before a column existed gets that column's default.
    const list = Object.keys(raw[t][0]).map((c) => `"${c}"`).join(", ");
    const r = await db.query(`insert into private."${t}" (${list}) select ${list} from jsonb_populate_recordset(null::private."${t}", $1::jsonb)`, [JSON.stringify(raw[t])]);
    total += r.rowCount ?? 0;
  }
  await q("commit");
  console.log(`Restored ${total} rows from ${backup.taken_at}`);
} catch (e) {
  await q("rollback");
  throw e;
} finally {
  await db.end();
}
