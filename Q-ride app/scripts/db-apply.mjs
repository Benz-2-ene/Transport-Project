// Applies SQL migration files to the Supabase project via the Management API.
// Usage: node scripts/db-apply.mjs supabase/migrations/*.sql   (add --mark-applied to record without running)
// Needs SUPABASE_ACCESS_TOKEN and SUPABASE_PROJECT_REF (read from .env.deploy if present).
import { existsSync, readFileSync } from 'fs';

if (existsSync('.env.deploy')) {
  for (const line of readFileSync('.env.deploy', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const { SUPABASE_ACCESS_TOKEN: token, SUPABASE_PROJECT_REF: ref } = process.env;
if (!token || !ref) { console.error('Missing SUPABASE_ACCESS_TOKEN or SUPABASE_PROJECT_REF'); process.exit(1); }

async function query(sql) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ query: sql }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(body);
  return JSON.parse(body || '[]');
}

// Applied migrations are recorded so re-running (e.g. in CI) only applies new files.
await query('create table if not exists public.schema_migrations (name text primary key, applied_at timestamptz not null default now()); alter table public.schema_migrations enable row level security');
const applied = new Set((await query('select name from public.schema_migrations')).map(r => r.name));
const markOnly = process.argv.includes('--mark-applied');

for (const file of process.argv.slice(2).filter(a => !a.startsWith('--'))) {
  const name = file.split(/[\\/]/).pop();
  if (applied.has(name)) { console.log(`SKIP ${name}`); continue; }
  try {
    if (!markOnly) await query(readFileSync(file, 'utf8'));
    await query(`insert into public.schema_migrations (name) values ('${name.replace(/'/g, "''")}')`);
    console.log(`OK   ${name}`);
  } catch (e) { console.error(`FAIL ${name} ${e.message}`); process.exit(1); }
}
