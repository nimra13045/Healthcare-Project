# Disposable development database — tayyari only

**Is preparation mein database create/connect nahi hua. Baseline, seed, migration show/run/revert aur backend start nahi chalaye gaye.** Neeche connection/write commands future separately approved rehearsal ke liye hain. Files prepare hone ka matlab execution approval nahi.

## Prepared files

| File | Kaam |
| --- | --- |
| `pre-phase3.sql` | Existing five tables ka empty pre-Phase-3 schema; explicit UUID extension, role enum, PKs, email uniqueness, six cascading FKs |
| `Set-LocalEnvironment.ps1` | Secure prompts se disposable passwords process environment mein set; connection nahi; execution/write flags clear |
| `../src/database/dev-target.ts` | Pure local target validation; no DNS/network; connection aur individual write flags |
| `../src/database/schema-contract.ts` | Expected columns/types/nullability/defaults, FK definitions, migration identity |
| `../src/database/runtime-database.ts` | Explicit local runtime connection/TLS branch; other runtime settings preserved |
| `../src/database/dev-preflight.ts` | SELECT-only catalog inspection; empty/baseline/migrated stage check |
| `../src/database/dev-seed.ts` | Six synthetic accounts covering five roles; bcrypt salts; existing tables populated hon to reject |
| `../src/database/dev-cli.ts` | Commands ka guarded runner; transactions, pre/post checks, safe error output |
| `../src/database/dev-safety.spec.ts` | Pure/mocked tests; no database initialization |

## Target fixed hai

- Host **127.0.0.1** (DNS hostname `localhost` bhi intentionally reject).
- External port **55432**.
- Database **healthconnect_phase3_dev**.
- User/owner **hc_phase3_owner**, non-superuser.
- Schema **public**.
- `NODE_ENV=development` aur `MIGRATION_TARGET=development` required.
- URL query parameters/fragments forbidden; host/SSL/schema overrides accept nahi.
- Remote hosts including all Supabase URLs rejected. Application DATABASE_URL is migration target nahi.
- Local mode `HC_DEV_DATABASE=phase3` production NODE_ENV ke saath fail hota hai.

Yeh guard accidental remote target ko block karta hai; localhost forwarding/proxy ke peeche kya hai prove nahi kar sakta. **Port 55432 ko Supabase/production tunnel se kabhi connect na karein.** Dedicated instance aur credentials use karein jo production access nahi rakhte. Environment flags software safeguards hain, user approval ka substitute nahi.

## Configuration changes

Runtime aur migration DataSource dono mein `installExtensions:false`, `synchronize:false`, `migrationsRun:false`. TypeORM UUID extension khud install nahi karega. Existing deployed database mein required UUID function/extension pehle se available honi chahiye; production inspect ya alter nahi ki gayi.

Only validated local mode uses `ssl:false` and explicit `public` search path. Other runtime paths ka existing SSL configuration unchanged hai, including existing `rejectUnauthorized:false`; isay stronger TLS ka claim na samjhein. Production CA validation separate review hai. Local mode `.env` loading disable karta hai aur DATABASE_URL use nahi karta; clean process environment phir bhi zaroori hai.

`migration:show` **read-only nahi**: TypeORM missing migration-history table create kar sakta hai. Isliye woh bhi exact write approval flag require karta hai. `dev:db:preflight` iske baraks catalog SELECTs ko READ ONLY transaction mein chalata hai, history table khud nahi banata. Connection-level advisory lock sirf prepared commands ko serialize karta hai, persistent schema/data write nahi karta.

## Baseline review

SQL production dump nahi; repository entities se reviewed synthetic baseline hai. Five tables: `users`, `doctor_schedules`, `appointments`, `internships`, `applications`. Role enum exact order: admin/student/patient/doctor/organization. Generated IDs uuid, password/email varchar, consultationFee numeric, schedules varchar times, legacy Date columns timestamp without time zone. Relations nullable aur ON DELETE CASCADE, jaise entities mein hain. Primary-key/unique constraint names human-readable local names hain; production constraint names ka claim nahi.

No Phase-3 columns baseline mein included. Migration ke 16 ADD COLUMN names preflight additions se exactly match karte hain aur baseline columns se overlap nahi. New columns all nullable/no defaults; existing roles/passwords/IDs unchanged. Baseline empty public schema require karti hai; rerun existing schema par fail hota hai. Koi drop/truncate/upsert nahi. UUID extension creation baseline mein explicit approved DDL hai.

Preflight names/types/nullability/defaults, enum order, PK/unique backing indexes, FK columns/targets/delete actions, validated constraints, expected CHECK names/definition fragments aur migration-history identity check karta hai. CHECK fragments structural validation hain, arbitrary SQL expression equivalence ka proof nahi; PostgreSQL constraint behavior ka full test neeche development rehearsal mein required hai. Mock catalog tests PostgreSQL parser, extension permissions, locks ya TLS integration prove nahi karte.

## Step-by-step: abhi first connection se pehle rukna hai

### A. Abhi sirf offline review/build

Backend directory mein:

```powershell
npm run build
node node_modules/typescript/bin/tsc --noEmit --incremental false
npm run test -- --config vitest.security.config.ts
```

Build application start nahi karta. `dist/database/dev-cli.js` aur `dist/database/data-source.js` emitted hon. `dev-db` directory dist ke saath repository mein rehni chahiye; runner SQL wahin se read karta hai. Generic `npm test`, e2e, mail verification, start, migration commands abhi use na karein.

### B. Explicit approval: separate instance creation + first maintenance connection

Yeh phase abhi authorized/executed nahi hai:

1. Local PostgreSQL 16 dedicated installation/instance (ya separately reviewed container) choose karein. Isolated data directory use ho; existing server data directory reuse na ho. Installer/admin credentials sirf local synthetic setup ke hon.
2. Instance ko loopback interface `127.0.0.1`, port `55432` par bind karein. Network exposure/remote tunnel na ho. Available disk/port aur installation aap manually verify karein; is session mein server/Docker availability test nahi hui.
3. **First connection ki explicit approval ke baad hi** pgAdmin mein isi local instance ke maintenance database se local administrator ke taur par connect karein. Password prompt/password manager use karein; connection URL chat ya command history mein na paste karein.
4. pgAdmin > Login/Group Roles > Create: `hc_phase3_owner`. Login enabled; Superuser, Create role, Replication, Bypass RLS disabled. New disposable password securely choose karein. Create database privilege is role ko dene ki zaroorat nahi.
5. Local administrator se Databases > Create: `healthconnect_phase3_dev`; owner `hc_phase3_owner`; clean `public` schema. Baseline ka users table manually na banayein. Required uuid-ossp extension package local installation mein available ho; baseline owner ko apni DB mein trusted extension create karne ki permission chahiye.
6. Ab setup administrator session close karein. Routine rehearsal fixed non-superuser owner se hogi. Production accounts/data import bilkul nahi.

### C. Process environment preparation — no database connection

Clean PowerShell window aur Backend directory use karein. Real service variables inherit na hon. Existing `.env` file ko open/copy/rename karne ki zaroorat nahi.

```powershell
. .\dev-db\Set-LocalEnvironment.ps1
npm run dev:db:target
```

Helper secure prompts mein local database-role password aur **naya synthetic account password** leta hai. Random development JWT secret locally generate hota hai, print nahi hota. Koi environment file write nahi hoti. `dev:db:target` sirf URL allowlist validate karta hai, connection nahi. Password/URL/env dump kabhi output na karein. Window close karne par process settings khatam ho jati hain.

Helper `HC_DEV_DB_EXECUTION`, `HC_DEV_DB_WRITE_ACTION` aur rollback flag clear karta hai. Flags manually set karna tabhi jab exact next action ki user approval mil chuki ho.

### D. Explicit approval: first application preflight connection

Sirf disposable target identity verify aur first connection authorize hone ke baad:

```powershell
$env:HC_DEV_DB_EXECUTION = 'approved-local-only'
npm run dev:db:preflight
```

Expected stage: `empty`. Wrong database/user/schema, superuser, unexpected public relations ya conflicting role enum par stop. Preflight itself no table/extension/history creation. Connection approval **writes enable nahi karti**.

### E. Separate approval: baseline + synthetic seed writes

```powershell
$env:HC_DEV_DB_WRITE_ACTION = 'baseline'
npm run dev:db:baseline
Remove-Item Env:HC_DEV_DB_WRITE_ACTION
npm run dev:db:preflight

$env:HC_DEV_DB_WRITE_ACTION = 'seed'
npm run dev:db:seed
Remove-Item Env:HC_DEV_DB_WRITE_ACTION
Remove-Item Env:DEV_SEED_PASSWORD
```

Baseline transaction mein schema banati hai aur post-check fail ho to rollback hota hai. Seed only baseline stage aur all-five-tables-empty state mein chalegi; rerun reject hota hai. Six accounts: patient, doctor, student, organization, admin, doctor-other — sab `@healthconnect.test`. Shared **synthetic-only** password prompt se aata hai, har account ki bcrypt salt alag hai. No real admin identity, known default password, or public-admin-registration bypass added. Seed ek development provisioning tool hai, application endpoint nahi.

Synthetic base row counts/IDs/roles/password hashes ka comparison test harness memory mein kare; raw hashes/report mein na likhe. Development account values migration ke pehle/baad same rehne chahiye. All fixtures initially unverified; legacy doctor profiles migration ke baad dashboard se complete karenge.

### F. Separate approval: Phase 3 migration rehearsal

```powershell
$env:HC_DEV_DB_WRITE_ACTION = 'show'
npm run migration:show
Remove-Item Env:HC_DEV_DB_WRITE_ACTION

$env:HC_DEV_DB_WRITE_ACTION = 'run'
npm run migration:run
Remove-Item Env:HC_DEV_DB_WRITE_ACTION
npm run dev:db:preflight
```

Expected final stage: `migrated`; exactly reviewed migration history entry. Wrapper before/after schema checks karta hai; migration transaction `all` use hota hai. Extension initialization disabled hai. TypeORM history-table setup migration transaction se bahar bhi ho sakti hai; failed run ka matlab necessarily completely pristine database nahi. Fresh preflight se actual stage assess karein. Backend ko stage `migrated` se pehle start na karein.

Only `@healthconnect.test` accounts allowed by prepared dev commands; UI rehearsal mein bhi isi synthetic domain ke emails use karein. Unknown migration/history/columns detect hon to stop; checks bypass ya production URL allow na karein. Raw driver errors suppressed hain to avoid credential leakage; schema mismatch debug ke liye reviewed local catalog queries use hon, raw environment/log dumps nahi.

### G. Separate approval: dev runtime / UI checks

Only after migrated preflight: local backend `npm run start:dev`; frontend API local backend, website `http://localhost:3000` (existing CORS allowlist). No production SMTP/AI keys. Password reset testing ke liye separately configure local-only mail sink supporting the required dummy authentication; SMTP host explicitly local ho. Helper SMTP credentials configure nahi karta; missing mail credentials par reset email test unavailable rahega, real Gmail fallback use na karein.

Current app features/login/logout/reset flows unchanged hain. Run [migration guide acceptance checks](../PHASE3-MIGRATION-GUIDE.md): real doctor signup, pending visibility, wrong-role APIs, own schedule/overlap, admin approve/reject, credential reset vs fee edits, stale review 409, UUID listings/profile, booking/network errors, and synthetic admin recovery. Constraint tests mein negative experience, invalid gender/type, inconsistent rejection state, nonexistent reviewer aur reviewer ON DELETE SET NULL behavior bhi test karein — **sirf disposable data**.

### H. Separate rollback-copy approval

Rollback is optional and destructive to added profile fields; second disposable database recreation/copy rehearsal must still use the approved exact local tuple while other test instance is stopped. Do not point this tool at a different remote database to bypass the guard.

```powershell
$env:HC_DEV_ROLLBACK = 'approved-disposable-copy'
$env:HC_DEV_DB_WRITE_ACTION = 'revert'
npm run migration:revert
Remove-Item Env:HC_DEV_DB_WRITE_ACTION
Remove-Item Env:HC_DEV_ROLLBACK
npm run dev:db:preflight
```

Expected `baseline`; existing base records retained, new profile/review fields lost. Updated backend stopped rahe jab tak separately approved reapply complete na ho. Cleanup/database deletion is not performed or implicitly authorized by these scripts.

## Remaining blockers

- Local PostgreSQL instance, role/password, database, UUID extension availability aur first connection approval abhi pending.
- No real PostgreSQL execution: baseline SQL syntax/permissions, CHECK semantics, driver catalog output, locks and rollback still require disposable rehearsal.
- Network guard cannot distinguish an intentionally forwarded local port from a local instance; no tunnels/proxies allowed.
- Production TLS CA verification and migration/entity CHECK/FK metadata alignment remain separate reviews. No production schema/config/account migration performed.
- Existing admin stale-token role revocation and optional credential snapshot API compatibility warnings are unchanged; no unrelated auth redesign included.
