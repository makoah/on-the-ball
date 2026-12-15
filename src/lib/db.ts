import { Pool } from "pg";

const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
export const hasDb = !!url;

const g = globalThis as unknown as { aftrapPool?: Pool; aftrapReady?: Promise<void> };

const SCHEMA = `
create table if not exists users (
  id bigint generated always as identity primary key,
  name text not null,
  name_key text not null unique,
  pass text not null,
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  token_hash text primary key,
  user_id bigint not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists saves (
  user_id bigint not null references users(id) on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  rev integer not null,
  label text not null,
  data text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, slot)
);
create table if not exists attempts (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists attempts_key_at on attempts (key, at);
`;

function pool(): Pool {
  if (!url) throw new Error("Geen database gekoppeld");
  return (g.aftrapPool ??= new Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000 }));
}

/** Voert een query uit. De tabellen worden bij het eerste gebruik vanzelf aangemaakt. */
export async function q<T extends object>(text: string, args: unknown[] = []): Promise<T[]> {
  const p = pool();
  // De advisory lock voorkomt dat twee koude starts tegelijk tabellen maken.
  g.aftrapReady ??= p.query(`begin; select pg_advisory_xact_lock(19940716); ${SCHEMA} commit;`).then(() => undefined);
  try { await g.aftrapReady; } catch (e) { g.aftrapReady = undefined; throw e; }
  return (await p.query(text, args)).rows as T[];
}
