#!/bin/bash
# P-5 lokale test van db/pe/001_pe_schema.sql op een tijdelijke PostgreSQL-cluster (geen verbinding met Supabase).
# Simuleert de Supabase-rollen (anon, authenticated), auth.uid()/auth.jwt() zoals Supabase ze uit de JWT-claims
# leest, en een Samen Thuis-tabel in `public`. Draait als gebruiker `postgres`; ruimt de cluster altijd op.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
MIGRATION="$HERE/../001_pe_schema.sql"
BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
WORK="$(mktemp -d /tmp/pe-p5-XXXXXX)"
PORT="${PE_P5_PORT:-55433}"
chmod 700 "$WORK"

as_pg() { if [ "$(id -un)" = postgres ]; then "$@"; else runuser -u postgres -- "$@"; fi; }
chown postgres "$WORK" 2>/dev/null || true
# Kopieën in de werkmap, zodat de gebruiker postgres ze altijd kan lezen.
cp "$MIGRATION" "$WORK/migration.sql"; cp "$HERE/tests.sql" "$WORK/tests.sql"
chmod 644 "$WORK/migration.sql" "$WORK/tests.sql"; MIGRATION="$WORK/migration.sql"
cleanup() { as_pg "$BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT

as_pg "$BIN/initdb" -D "$WORK/data" -U superadmin --auth=trust >/dev/null
as_pg "$BIN/pg_ctl" -D "$WORK/data" -o "-p $PORT -k $WORK -c listen_addresses=''" -l "$WORK/log" -w start >/dev/null
q() { as_pg "$BIN/psql" -h "$WORK" -p "$PORT" -v ON_ERROR_STOP=1 -X -q "$@"; }

# Supabase-achtig: `postgres_sb` voert de migratie uit (geen superuser, geen BYPASSRLS: strengste geval).
q -U superadmin -d postgres <<'SQL'
create role postgres_sb login createrole;
create role anon nologin;
create role authenticated nologin;
grant anon, authenticated to postgres_sb;
create database app owner postgres_sb;
SQL
q -U superadmin -d app <<'SQL'
create schema auth authorization postgres_sb;
alter schema public owner to postgres_sb;
SQL
q -U postgres_sb -d app <<'SQL'
create table auth.users (id uuid primary key, email text not null);
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim', true), ''), nullif(current_setting('request.jwt.claims', true), ''))::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), (auth.jwt() ->> 'sub'))::uuid $$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.jwt(), auth.uid() to anon, authenticated;

-- Samen Thuis (vereenvoudigd): mag door P-5 niet veranderen.
create table public.household_state (user_id uuid primary key references auth.users, payload jsonb not null, version int not null);
alter table public.household_state enable row level security;
create policy own on public.household_state for all to authenticated using (user_id = auth.uid());
grant select, insert, update on public.household_state to authenticated;

insert into auth.users values
  ('11111111-1111-4111-8111-111111111111', 'a@voorbeeld.test'),
  ('22222222-2222-4222-8222-222222222222', 'b@voorbeeld.test');
insert into public.household_state select id, jsonb_build_object('notitie', 'synthetisch ' || email), 1 from auth.users;
SQL

echo "== migratie"
q -U postgres_sb -d app -f "$MIGRATION"
echo "== migratie opnieuw uitvoeren faalt zonder iets te veranderen"
if q -U postgres_sb -d app -f "$MIGRATION" >/dev/null 2>&1; then echo "FOUT: tweede uitvoering slaagde"; exit 1; fi

echo "== tests"
q -U postgres_sb -d app -f "$WORK/tests.sql"
echo "P-5 lokale test geslaagd."
