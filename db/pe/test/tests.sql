-- P-5 RLS- en RPC-tests (ADR 0021 § 3, ADR 0029 § 4). Alleen synthetische gegevens.
\set ON_ERROR_STOP on

create schema pe_test;
create table pe_test.log (name text, ok boolean);

-- Rol en claims zoals PostgREST ze zet.
create function pe_test.as_user(p_sub uuid, p_aal text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', case when p_sub is null then '' else json_build_object('sub', p_sub, 'aal', p_aal, 'role', 'authenticated')::text end, false);
end $$;

-- Verwacht dat een opdracht faalt met precies deze SQLSTATE (42501 = rechten/RLS/eigen controle).
create function pe_test.expect_error(p_name text, p_sql text, p_state text default '42501') returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlstate <> p_state then raise exception 'FOUT: % faalde met % (%), verwacht %', p_name, sqlstate, sqlerrm, p_state; end if;
    insert into pe_test.log values (p_name, true);
    return;
  end;
  raise exception 'FOUT: % had moeten falen', p_name;
end $$;

grant usage on schema pe_test to anon, authenticated;
grant all on all tables in schema pe_test to anon, authenticated;
grant execute on all functions in schema pe_test to anon, authenticated;

create temp table fingerprint as
  select (select md5(string_agg(u::text, ',' order by id)) from auth.users u) as users_hash,
         (select md5(string_agg(h::text, ',' order by user_id)) from public.household_state h) as household_hash;
grant select on fingerprint to anon, authenticated;

\set A '\'11111111-1111-4111-8111-111111111111\''
\set B '\'22222222-2222-4222-8222-222222222222\''

-- ——— anon: niets ———
set role anon;
select pe_test.as_user(null, null);
select pe_test.expect_error('anon leest geen kluizen', 'select * from pe.vaults');
select pe_test.expect_error('anon leest geen records', 'select * from pe.items');
select pe_test.expect_error('anon kan niet schrijven', $$select pe.put_item('groei', 'abcdefghijklmnopqrstuv', 1, 0, 'AAAAAAAAAAAAAAAA', 'x', false)$$);
select pe_test.expect_error('anon kan niet verwijderen', 'select pe.delete_my_data()');
reset role;

-- ——— gebruiker A met aal1 (zonder TOTP): niets ———
set role authenticated;
select pe_test.as_user(:A, 'aal1');
select pe_test.expect_error('aal1 kan geen kluis maken', $$insert into pe.vaults (user_id, format, kdf, kdf_iterations, password_salt, recovery_salt, wrapped_dek_password, wrapped_dek_recovery) values ('11111111-1111-4111-8111-111111111111', 1, 'PBKDF2-SHA-256', 600000, 'AAAAAAAAAAAAAAAAAAAAAA==', 'AAAAAAAAAAAAAAAAAAAAAA==', '{"iv":"AAAAAAAAAAAAAAAA","wrapped":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"}', '{"iv":"AAAAAAAAAAAAAAAA","wrapped":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"}')$$);
select pe_test.expect_error('aal1 kan niet schrijven', $$select pe.put_item('groei', 'abcdefghijklmnopqrstuv', 1, 0, 'AAAAAAAAAAAAAAAA', 'x', false)$$);
select pe_test.expect_error('aal1 kan niet verwijderen', 'select pe.delete_my_data()');
reset role;

-- ——— gebruiker A met aal2 ———
set role authenticated;
select pe_test.as_user(:A, 'aal2');
select pe_test.expect_error('kluis voor een ander user_id kan niet', 'insert into pe.vaults (user_id, format, kdf, kdf_iterations, password_salt, recovery_salt, wrapped_dek_password, wrapped_dek_recovery) values (''22222222-2222-4222-8222-222222222222'', 1, ''PBKDF2-SHA-256'', 600000, ''AAAAAAAAAAAAAAAAAAAAAA=='', ''AAAAAAAAAAAAAAAAAAAAAA=='', ''{"iv":"AAAAAAAAAAAAAAAA","wrapped":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"}'', ''{"iv":"AAAAAAAAAAAAAAAA","wrapped":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"}'')');
select pe_test.expect_error('te weinig iteraties kan niet', 'insert into pe.vaults (user_id, format, kdf, kdf_iterations, password_salt, recovery_salt, wrapped_dek_password, wrapped_dek_recovery) values (''11111111-1111-4111-8111-111111111111'', 1, ''PBKDF2-SHA-256'', 1000, ''AAAAAAAAAAAAAAAAAAAAAA=='', ''AAAAAAAAAAAAAAAAAAAAAA=='', ''{"iv":"AAAAAAAAAAAAAAAA","wrapped":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"}'', ''{"iv":"AAAAAAAAAAAAAAAA","wrapped":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"}'')', '23514');
select pe_test.expect_error('schrijven zonder kluis kan niet', $$select pe.put_item('groei', 'abcdefghijklmnopqrstuv', 1, 0, 'AAAAAAAAAAAAAAAA', 'x', false)$$, 'P0002');
insert into pe.vaults (user_id, format, kdf, kdf_iterations, password_salt, recovery_salt, wrapped_dek_password, wrapped_dek_recovery)
  values (:A, 1, 'PBKDF2-SHA-256', 600000, 'AAAAAAAAAAAAAAAAAAAAAA==', 'BBBBBBBBBBBBBBBBBBBBBA==',
          '{"iv":"AAAAAAAAAAAAAAAA","wrapped":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"}',
          '{"iv":"BBBBBBBBBBBBBBBB","wrapped":"BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB"}');
insert into pe_test.log values ('eigen kluis maken met aal2', true);

do $$ declare r jsonb; begin
  r := pe.put_item('groei', 'abcdefghijklmnopqrstuv', 1, 0, 'AAAAAAAAAAAAAAAA', 'c2ltdWxhdGll', false);
  if r <> '{"ok": true, "seq": 1}'::jsonb then raise exception 'FOUT: eerste put %', r; end if;
  r := pe.put_item('groei', 'abcdefghijklmnopqrstuv', 2, 1, 'BBBBBBBBBBBBBBBB', 'dmVyc2llMg==', false);
  if r <> '{"ok": true, "seq": 2}'::jsonb then raise exception 'FOUT: tweede put %', r; end if;
  -- Conflict: verwacht versie 1, server heeft 2 → niets geschreven, huidige versie terug.
  r := pe.put_item('groei', 'abcdefghijklmnopqrstuv', 2, 1, 'CCCCCCCCCCCCCCCC', 'Y29uZmxpY3Q=', false);
  if (r ->> 'ok')::boolean or (r -> 'current' ->> 'version')::int <> 2 or r -> 'current' ->> 'ciphertext' <> 'dmVyc2llMg==' then raise exception 'FOUT: conflict %', r; end if;
  -- Tombstone.
  r := pe.put_item('groei', 'abcdefghijklmnopqrstuv', 3, 2, 'DDDDDDDDDDDDDDDD', 'dG9tYnN0b25l', true);
  if r <> '{"ok": true, "seq": 3}'::jsonb then raise exception 'FOUT: tombstone %', r; end if;
  insert into pe_test.log values ('versiecontrole, conflict en tombstone', true);
end $$;
select pe_test.expect_error('versie die niet expected+1 is', $$select pe.put_item('groei', 'zzzzzzzzzzzzzzzzzzzzzz', 3, 0, 'AAAAAAAAAAAAAAAA', 'x', false)$$, '22023');
select pe_test.expect_error('nieuw record met verwachte versie > 0', $$select pe.put_item('groei', 'yyyyyyyyyyyyyyyyyyyyyy', 2, 1, 'AAAAAAAAAAAAAAAA', 'x', false)$$, '22023');
select pe_test.expect_error('ongeldige record-ID', $$select pe.put_item('groei', 'leesbare-titel', 1, 0, 'AAAAAAAAAAAAAAAA', 'x', false)$$, '23514');
select pe_test.expect_error('direct schrijven in pe.items kan niet', $$insert into pe.items (user_id, module, item_id, version, iv, ciphertext, seq) values ('11111111-1111-4111-8111-111111111111', 'groei', 'xxxxxxxxxxxxxxxxxxxxxx', 1, 'AAAAAAAAAAAAAAAA', 'x', 99)$$);
select pe_test.expect_error('direct verwijderen kan niet', 'delete from pe.items');
select pe_test.expect_error('volgnummer zelf aanpassen kan niet', 'update pe.vaults set item_seq = 0');
select pe_test.expect_error('kluis verwijderen zonder RPC kan niet', 'delete from pe.vaults');
update pe.vaults set kdf_iterations = 700000;
insert into pe_test.log values ('kluiswachtwoord wijzigen (sleutels vervangen) mag', true);
do $$ begin
  if (select count(*) from pe.items) <> 1 or (select count(*) from pe.vaults) <> 1 then raise exception 'FOUT: A ziet niet precies eigen gegevens'; end if;
  if (select item_seq from pe.vaults) <> 3 then raise exception 'FOUT: volgnummer'; end if;
  insert into pe_test.log values ('A ziet eigen kluis en records', true);
end $$;
reset role;

-- ——— gebruiker B met aal2: ziet en raakt A niet ———
set role authenticated;
select pe_test.as_user(:B, 'aal2');
do $$ begin
  if (select count(*) from pe.items) <> 0 or (select count(*) from pe.vaults) <> 0 then raise exception 'FOUT: B ziet gegevens van A'; end if;
  insert into pe_test.log values ('B ziet niets van A', true);
end $$;
update pe.vaults set kdf_iterations = 800000 where user_id = :A;
do $$ begin if (select count(*) from pe.vaults) <> 0 then raise exception 'FOUT'; end if; end $$;
insert into pe.vaults (user_id, format, kdf, kdf_iterations, password_salt, recovery_salt, wrapped_dek_password, wrapped_dek_recovery)
  values (:B, 1, 'PBKDF2-SHA-256', 600000, 'AAAAAAAAAAAAAAAAAAAAAA==', 'BBBBBBBBBBBBBBBBBBBBBA==',
          '{"iv":"AAAAAAAAAAAAAAAA","wrapped":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"}',
          '{"iv":"BBBBBBBBBBBBBBBB","wrapped":"BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB"}');
do $$ declare r jsonb; begin
  -- Zelfde module en record-ID als A: eigen rij, eigen volgnummer.
  r := pe.put_item('groei', 'abcdefghijklmnopqrstuv', 1, 0, 'AAAAAAAAAAAAAAAA', 'Yg==', false);
  if r <> '{"ok": true, "seq": 1}'::jsonb then raise exception 'FOUT: put B %', r; end if;
  if pe.delete_my_data() <> 2 then raise exception 'FOUT: delete B telt niet 2 rijen'; end if;
  insert into pe_test.log values ('B schrijft en verwijdert alleen eigen rijen', true);
end $$;
reset role;

do $$ begin
  if (select kdf_iterations from pe.vaults where user_id = '11111111-1111-4111-8111-111111111111') <> 700000 then raise exception 'FOUT: B wijzigde de kluis van A'; end if;
  if (select count(*) from pe.items where user_id = '11111111-1111-4111-8111-111111111111') <> 1 then raise exception 'FOUT: records van A geraakt'; end if;
  if exists (select 1 from pe.vaults where user_id = '22222222-2222-4222-8222-222222222222') then raise exception 'FOUT: kluis B niet weg'; end if;
  insert into pe_test.log values ('A onaangetast na acties van B', true);
end $$;

-- ——— A verwijdert alles; login en Samen Thuis blijven gelijk ———
set role authenticated;
select pe_test.as_user(:A, 'aal2');
do $$ begin
  if pe.delete_my_data() <> 2 then raise exception 'FOUT: delete A telt niet 2 rijen'; end if;
end $$;
reset role;
do $$ begin
  if exists (select 1 from pe.items) or exists (select 1 from pe.vaults) then raise exception 'FOUT: pe niet leeg'; end if;
  if (select md5(string_agg(u::text, ',' order by id)) from auth.users u) <> (select users_hash from fingerprint) then raise exception 'FOUT: auth.users veranderd'; end if;
  if (select md5(string_agg(h::text, ',' order by user_id)) from public.household_state h) <> (select household_hash from fingerprint) then raise exception 'FOUT: Samen Thuis veranderd'; end if;
  insert into pe_test.log values ('delete_my_data laat login en Samen Thuis ongewijzigd', true);
end $$;

-- ——— statische controles ———
do $$ declare f record; begin
  -- Elke security definer-functie in pe begint met de aanroepercontrole (ADR 0013).
  for f in select p.proname, p.prosrc, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'pe' and p.prosecdef loop
    if position('pe.assert_caller()' in f.prosrc) = 0 then raise exception 'FOUT: % mist pe.assert_caller()', f.proname; end if;
    if f.proconfig is null or not ('search_path=""' = any(f.proconfig)) then raise exception 'FOUT: % mist search_path', f.proname; end if;
  end loop;
  if exists (select 1 from information_schema.role_table_grants where table_schema = 'pe' and grantee in ('anon', 'PUBLIC')) then raise exception 'FOUT: anon/public heeft rechten op pe'; end if;
  if exists (select 1 from information_schema.role_table_grants where table_schema = 'pe' and grantee = 'authenticated' and privilege_type in ('DELETE', 'TRUNCATE')) then raise exception 'FOUT: delete/truncate voor authenticated'; end if;
  if exists (select 1 from pg_tables where schemaname = 'pe' and not rowsecurity) then raise exception 'FOUT: RLS staat niet aan'; end if;
  insert into pe_test.log values ('statische controles', true);
end $$;

select name as geslaagd from pe_test.log order by name;
drop schema pe_test cascade;
