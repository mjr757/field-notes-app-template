import type { Client } from "pg";

export interface Dump { text: string; rows: number }

/**
 * Every private table in one consistent snapshot. Postgres builds the JSON, so a big journal
 * costs the Worker almost no computing time, and a table added later is included automatically.
 */
export async function dump(db: Client): Promise<Dump> {
  await db.query("begin isolation level repeatable read read only");
  try {
    const { rows: tables } = await db.query<{ t: string }>(
      "select tablename as t from pg_catalog.pg_tables where schemaname = 'private' order by 1");
    const parts: string[] = [];
    let rows = 0;
    for (const { t } of tables) {
      const name = `"${t.replaceAll('"', '""')}"`;
      const { rows: [r] } = await db.query<{ j: string; n: number }>(
        `select coalesce(json_agg(x), '[]')::text as j, count(*)::int as n from private.${name} x`);
      parts.push(`${JSON.stringify(t)}:${r.j}`);
      rows += r.n;
    }
    return { text: `{"app":"field-notes","format":1,"taken_at":${JSON.stringify(new Date().toISOString())},"tables":{${parts.join(",\n")}}}`, rows };
  } finally {
    await db.query("commit");
  }
}

export async function runBackup(db: Client, bucket: R2Bucket, now = new Date()) {
  const key = `field-notes-${now.toISOString().slice(0, 10)}.json`;
  try {
    const d = await dump(db);
    const saved = await bucket.put(key, d.text, { httpMetadata: { contentType: "application/json" } });
    await db.query("insert into private.backup_run (ok, object_key, bytes, row_count) values (true, $1, $2, $3)", [key, saved.size, d.rows]);
  } catch (e) {
    await db.query("insert into private.backup_run (ok, object_key, error) values (false, $1, $2)", [key, String(e).slice(0, 300)]);
    throw e;
  }
}
