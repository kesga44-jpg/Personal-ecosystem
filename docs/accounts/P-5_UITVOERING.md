# P-5 — schema `pe` in project A uitvoeren

**Status:** het `pe`-schema bestaat al in het afzonderlijke PE-project `jcmmycxnzetscnexsoly`. Voer de migratie daar **niet opnieuw uit**. Op 2026-12-08 kwamen de hashes van de vier functie-inhouden, gecontroleerde rolrechten en de eerdere policy- en catalogusresultaten overeen met de verwachting; er waren geen expliciete kolomrechten. Dit bewijst niet de volledige productieconfiguratie of live API-isolatie; P-5 is niet afgerond.

**Let op:** de historische aanduiding “project A” en verwijzingen naar een gedeeld project in dit document moeten nog architecturaal worden herzien. Verdere productie- of API-wijzigingen vereisen afzonderlijk akkoord.

De migratie staat in [`db/pe/001_pe_schema.sql`](../../db/pe/001_pe_schema.sql). Ze maakt alleen het nieuwe schema `pe` met twee tabellen (`pe.vaults`, `pe.items`), toegangsregels en drie functies. Ze leest of wijzigt niets in `public` (Samen Thuis), `auth`, `storage` of andere schema's.

## Wat erin zit

| Onderdeel | Wat |
|---|---|
| `pe.vaults` | Per gebruiker de ingepakte sleutel (kluiswachtwoord en herstelcode) en de PBKDF2-instellingen. Geen geheimen |
| `pe.items` | Versleutelde records: module, willekeurige record-ID, versie, IV, versleuteld blok, verwijderd ja/nee, volgnummer |
| Toegang | Alleen ingelogd **en** met TOTP (`aal2`, restrictive policy), alleen eigen rijen. `anon` heeft geen rechten |
| `pe.put_item(...)` | Enige manier om records te schrijven: versie n+1 alleen als de server nu n heeft; anders conflict met de huidige versie terug. Niets wordt stil overschreven |
| `pe.delete_my_data()` | Verwijdert alle PE-rijen van de aanroeper (records en kluis) en geeft het aantal terug. De login en Samen Thuis blijven ongewijzigd (ADR 0029) |
| Kluis wijzigen | Alleen de ingepakte sleutels en KDF-instellingen; `user_id`, aanmaakdatum en volgnummer zijn beschermd |

## Lokaal getest

`bash db/pe/test/run.sh` (ook `npm run test:p5`) start een tijdelijke PostgreSQL, simuleert de Supabase-rollen (`anon`, `authenticated`, `auth.uid()`, `auth.jwt()`) en een Samen Thuis-tabel, voert de migratie uit en controleert onder meer:

- `anon` en een sessie zonder TOTP (`aal1`) kunnen niets lezen, schrijven of verwijderen;
- gebruiker B ziet en wijzigt niets van gebruiker A, ook niet bij dezelfde module en record-ID;
- versiecontrole, conflict zonder overschrijven en verwijderde records;
- direct schrijven of verwijderen zonder RPC wordt geweigerd;
- `pe.delete_my_data()` verwijdert alleen eigen rijen; `auth.users` en de Samen Thuis-tabel zijn vóór en na gelijk (hash);
- elke `security definer`-functie begint met de controle op ingelogd en `aal2` en heeft een lege `search_path`;
- een tweede uitvoering van de migratie faalt zonder iets te veranderen.

Tegenproef: met de TOTP-regel als `permissive` of zonder de aanroepercontrole in `delete_my_data` falen de tests.

`npm run test:p5:integration` vereist Docker en start een tijdelijke lokale Supabase-stack met PostgreSQL 17, Auth en PostgREST. De migratie wordt uitsluitend in die stack uitgevoerd; `pe` wordt uitsluitend daar voor de API beschikbaar gemaakt. De test gebruikt synthetische accounts en controleert anonieme en `aal1`-weigeringen, `aal2`, gebruikersisolatie, versieconflicten en de verwijder-RPC. De tijdelijke stack en volumes worden daarna opgeruimd.

Deze lokale integratietest controleert niet de live configuratie, functie-inhoud of isolatie in productie. De controlequery's hieronder zijn daarvoor op zichzelf ook niet voldoende.

## Historische controlequery's

De volgende oorspronkelijke controles zijn alleen-lezen, maar bewijzen op zichzelf geen live isolatie. De migratie is al aanwezig; voer deze niet opnieuw uit.

   ```sql
   select table_name, (select rowsecurity from pg_tables t where t.schemaname = 'pe' and t.tablename = c.table_name) as rls
   from information_schema.tables c where table_schema = 'pe' order by 1;

   select grantee, table_name, string_agg(privilege_type, ', ' order by privilege_type) as rechten
   from information_schema.role_table_grants where table_schema = 'pe' group by 1, 2 order by 1, 2;

   select policyname, tablename, permissive, cmd from pg_policies where schemaname = 'pe' order by 2, 1;

   select p.proname, p.prosecdef as security_definer, p.proconfig
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'pe' order by 1;

   select count(*) as rijen_vaults from pe.vaults;
   select count(*) as rijen_items from pe.items;
   ```

   Verwacht:
   - twee tabellen met `rls = true`;
   - rechten alleen voor `authenticated` (vaults: INSERT, SELECT, UPDATE; items: SELECT), plus de eigenaar;
   - zes policies, waarvan twee `RESTRICTIVE` (`require_aal2`);
   - `put_item` en `delete_my_data` met `security_definer = true` en `{search_path=""}`;
   - nul rijen.

**Nog niet doen:** het schema `pe` toevoegen aan *Exposed schemas* (Settings → API). Dat vereist een afzonderlijk goedgekeurde P-6-productiewijziging. Of het schema momenteel is blootgesteld moet apart worden gecontroleerd.

## Terugdraaien

Het verwijderen van het schema is een destructieve productiewijziging en vereist een apart beoordeeld herstelplan en expliciete toestemming. Voer geen `drop schema` uit op basis van dit historische plan.
