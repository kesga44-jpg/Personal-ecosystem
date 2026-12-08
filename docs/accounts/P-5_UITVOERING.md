# P-5 — schema `pe` in project A uitvoeren

**Status:** de eigenaar heeft catalogusresultaten aangeleverd waaruit blijkt dat het `pe`-schema al bestaat in het afzonderlijke PE-project `jcmmycxnzetscnexsoly`. Voer de migratie daar **niet opnieuw uit**. De controles bewijzen nog niet dat de functie-inhoud overeenkomt of dat de live API-isolatie werkt; P-5 is daarom niet afgerond.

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

## Uitvoeren (jij, in de Supabase SQL Editor van project A)

1. **Back-up eerst.** Start in `ecosystem-backups` de workflow "Back-up project A" en wacht tot hij groen is (P-2).
2. Open project A → **SQL Editor** → nieuwe query. Plak de volledige inhoud van `db/pe/001_pe_schema.sql` en klik **Run**. De migratie draait in één transactie: bij een fout wordt niets aangemaakt.
3. **Controle** (mag via ChatGPT; er zitten geen geheimen in). Voer uit en stuur mij de uitkomst:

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

4. **Nog niet doen:** het schema `pe` toevoegen aan *Exposed schemas* (Settings → API). Dat gebeurt pas bij P-6, als de app er echt mee praat; tot dan is het schema niet via de API bereikbaar.

## Terugdraaien

Zolang er geen echte gegevens in staan (vóór P-6):

```sql
drop schema pe cascade;
```

Dat verwijdert alleen het schema `pe` en alles daarin. Daarna kun je de migratie opnieuw uitvoeren.
