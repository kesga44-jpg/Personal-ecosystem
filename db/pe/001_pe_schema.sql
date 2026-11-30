-- P-5: schema `pe` voor Personal Ecosystem in Supabase-project A (ADR 0021 § 3, ADR 0029 § 3–4).
--
-- Raakt alleen het nieuwe schema `pe`. Leest of wijzigt geen andere schema's, tabellen, rollen of instellingen
-- van project A (Samen Thuis in `public`, Supabase in `auth`/`storage`). Uitvoeren in één transactie in de
-- SQL-editor; bij een fout wordt niets aangemaakt.
--
-- Wat de server ziet: per gebruiker de ingepakte sleutel van de kluis en per record module, willekeurige
-- record-ID, versie, tijdstip en het versleutelde blok. Nooit inhoud, titels of de echte record-ID.
--
-- Toegang:
-- - alleen ingelogd (`authenticated`) én met TOTP (`aal2`), afgedwongen met een restrictive policy;
-- - alleen eigen rijen (`user_id = auth.uid()`);
-- - records schrijven alleen via `pe.put_item` (versiecontrole); verwijderen alleen via `pe.delete_my_data`.

begin;

create schema pe;
comment on schema pe is 'Personal Ecosystem: alleen versleutelde gegevens (ADR 0021). Geen koppeling met Samen Thuis of Coach.';

revoke all on schema pe from public, anon, authenticated;
grant usage on schema pe to authenticated;

-- ———————————————————————— Tabellen ————————————————————————

create table pe.vaults (
  user_id uuid primary key references auth.users (id) on delete cascade,
  format smallint not null check (format = 1),
  kdf text not null check (kdf = 'PBKDF2-SHA-256'),
  kdf_iterations integer not null check (kdf_iterations >= 600000 and kdf_iterations <= 10000000),
  password_salt text not null check (password_salt ~ '^[A-Za-z0-9+/]{22}==$'),
  recovery_salt text not null check (recovery_salt ~ '^[A-Za-z0-9+/]{22}==$'),
  wrapped_dek_password jsonb not null check (
    jsonb_typeof(wrapped_dek_password) = 'object'
    and wrapped_dek_password ?& array['iv', 'wrapped']
    and (wrapped_dek_password ->> 'iv') ~ '^[A-Za-z0-9+/]{16}$'
    and length(wrapped_dek_password ->> 'wrapped') between 40 and 200
  ),
  wrapped_dek_recovery jsonb not null check (
    jsonb_typeof(wrapped_dek_recovery) = 'object'
    and wrapped_dek_recovery ?& array['iv', 'wrapped']
    and (wrapped_dek_recovery ->> 'iv') ~ '^[A-Za-z0-9+/]{16}$'
    and length(wrapped_dek_recovery ->> 'wrapped') between 40 and 200
  ),
  -- Laatste volgnummer van pe.items voor deze gebruiker (ophalen "sinds"); per gebruiker, zodat niemand
  -- uit een globaal volgnummer kan afleiden hoeveel anderen schrijven.
  item_seq bigint not null default 0 check (item_seq >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table pe.vaults is 'Per gebruiker de ingepakte DEK (kluiswachtwoord en herstelcode) en KDF-parameters. Geen geheimen.';

create table pe.items (
  user_id uuid not null references pe.vaults (user_id) on delete cascade,
  module text not null check (module ~ '^[a-z][a-z0-9-]{0,39}$'),
  item_id text not null check (item_id ~ '^[A-Za-z0-9_-]{22}$'),
  version integer not null check (version > 0),
  iv text not null check (iv ~ '^[A-Za-z0-9+/]{16}$'),
  ciphertext text not null check (length(ciphertext) between 1 and 2000000),
  deleted boolean not null default false,
  seq bigint not null check (seq > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, module, item_id)
);
comment on table pe.items is 'Versleutelde records (AES-GCM). module/item_id/version zijn de AAD; de echte record-ID zit in het blok.';
create index items_user_seq on pe.items (user_id, seq);

-- ———————————————————————— Rechten en RLS ————————————————————————

revoke all on table pe.vaults, pe.items from public, anon, authenticated;
grant select, insert, update on table pe.vaults to authenticated;
grant select on table pe.items to authenticated;

-- Geen FORCE: de eigenaar (de rol die deze migratie uitvoert) gebruikt de tabellen alleen via de
-- security definer-RPC's hieronder; die controleren zelf ingelogd, aal2 en eigen user_id.
alter table pe.vaults enable row level security;
alter table pe.items enable row level security;

-- TOTP verplicht voor alles in `pe` (ADR 0021 § 1, ADR 0013).
create policy require_aal2 on pe.vaults as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2')
  with check ((select auth.jwt() ->> 'aal') = 'aal2');
create policy require_aal2 on pe.items as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2')
  with check ((select auth.jwt() ->> 'aal') = 'aal2');

create policy own_vault_select on pe.vaults for select to authenticated
  using (user_id = (select auth.uid()));
create policy own_vault_insert on pe.vaults for insert to authenticated
  with check (user_id = (select auth.uid()) and item_seq = 0);
create policy own_vault_update on pe.vaults for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy own_items_select on pe.items for select to authenticated
  using (user_id = (select auth.uid()));

-- Een kluis-update mag alleen de ingepakte sleutels en KDF-parameters vervangen (wachtwoord wijzigen,
-- nieuwe herstelcode). user_id, aanmaakdatum en volgnummer blijven ongewijzigd.
create function pe.guard_vault_update() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id
     or new.created_at is distinct from old.created_at
     or new.item_seq is distinct from old.item_seq then
    -- pe.put_item verhoogt item_seq; die draait als eigenaar en zet pe.allow_seq.
    if not (current_setting('pe.allow_seq', true) = 'on'
            and new.user_id = old.user_id and new.created_at = old.created_at
            and new.item_seq = old.item_seq + 1) then
      raise exception 'pe.vaults: alleen sleutels en KDF-parameters mogen veranderen' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger guard_vault_update before update on pe.vaults
  for each row execute function pe.guard_vault_update();

-- ———————————————————————— RPC's ————————————————————————
-- security definer omzeilt RLS; daarom begint elke RPC met dezelfde controle (ingelogd en aal2).

create function pe.assert_caller() returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then
    raise exception 'Niet ingelogd' using errcode = '42501';
  end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'TOTP vereist (aal2)' using errcode = '42501';
  end if;
  return caller;
end;
$$;

-- Schrijft een versleuteld record met versiecontrole. Versie n+1 alleen als de server nu n heeft (0 = nieuw).
-- Bij een conflict: niets geschreven, de huidige serverversie terug.
create function pe.put_item(
  p_module text,
  p_item_id text,
  p_version integer,
  p_expected_version integer,
  p_iv text,
  p_ciphertext text,
  p_deleted boolean
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := pe.assert_caller();
  current_row pe.items%rowtype;
  next_seq bigint;
begin
  if p_expected_version is null or p_expected_version < 0 or p_version is distinct from p_expected_version + 1 then
    raise exception 'Ongeldige versie' using errcode = '22023';
  end if;

  -- Kluis vergrendelen: serialiseert schrijfacties van deze gebruiker (volgnummer en versie).
  perform 1 from pe.vaults where user_id = caller for update;
  if not found then
    raise exception 'Geen kluis voor deze gebruiker' using errcode = 'P0002';
  end if;

  select * into current_row from pe.items
   where user_id = caller and module = p_module and item_id = p_item_id
   for update;

  if coalesce(current_row.version, 0) <> p_expected_version then
    if current_row.user_id is null then
      raise exception 'Ongeldige versie voor een nieuw record' using errcode = '22023';
    end if;
    return jsonb_build_object('ok', false, 'current', jsonb_build_object(
      'module', current_row.module, 'itemId', current_row.item_id, 'version', current_row.version,
      'iv', current_row.iv, 'ciphertext', current_row.ciphertext, 'deleted', current_row.deleted,
      'seq', current_row.seq));
  end if;

  perform set_config('pe.allow_seq', 'on', true);
  update pe.vaults set item_seq = item_seq + 1 where user_id = caller returning item_seq into next_seq;
  perform set_config('pe.allow_seq', 'off', true);

  insert into pe.items (user_id, module, item_id, version, iv, ciphertext, deleted, seq, updated_at)
  values (caller, p_module, p_item_id, p_version, p_iv, p_ciphertext, coalesce(p_deleted, false), next_seq, now())
  on conflict (user_id, module, item_id) do update
     set version = excluded.version, iv = excluded.iv, ciphertext = excluded.ciphertext,
         deleted = excluded.deleted, seq = excluded.seq, updated_at = excluded.updated_at;

  return jsonb_build_object('ok', true, 'seq', next_seq);
end;
$$;

-- ADR 0029 § 3–4: verwijdert alle PE-gegevens van de aanroeper (records en kluis) en niets anders.
-- De login (auth.users) en Samen Thuis/Coach blijven ongewijzigd. Geeft het aantal verwijderde rijen terug.
create function pe.delete_my_data() returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := pe.assert_caller();
  removed_items integer;
  removed_vaults integer;
begin
  delete from pe.items where user_id = caller;
  get diagnostics removed_items = row_count;
  delete from pe.vaults where user_id = caller;
  get diagnostics removed_vaults = row_count;
  return removed_items + removed_vaults;
end;
$$;

revoke all on function pe.assert_caller(), pe.guard_vault_update(),
  pe.put_item(text, text, integer, integer, text, text, boolean), pe.delete_my_data()
  from public, anon, authenticated;
grant execute on function pe.put_item(text, text, integer, integer, text, text, boolean) to authenticated;
grant execute on function pe.delete_my_data() to authenticated;
grant execute on function pe.assert_caller() to authenticated;

commit;
