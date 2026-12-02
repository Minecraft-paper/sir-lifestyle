# SIR Lifestyle security and reliability review

Reviewed on 2 December 2026. Scope: the repository, reachable local Git history, the connected Sir Lifestyle Supabase project, Cloudflare Pages/D1 configuration, hosted Auth settings, and selected storefront/API checks. Secrets and customer records are not included in this report. This is a scoped engineering review, not a penetration-test certification.

## Security checklist

| Check | Result and evidence |
| --- | --- |
| Hide private API keys | The browser uses a Supabase **publishable** key, which is intentionally public. RLS supplies authorization. The deployment check rejects privileged keys, unexpected public-config fields and private-key material. No private key was found by the scoped history scan. |
| Check environment variables | Public configuration is validated during `npm run build`. The Pages production environment currently has no payment/Drive secrets configured; those integrations remain unavailable. No credentials were printed or added to Git. |
| Protect admin routes | `staffOnly` checks the token with Supabase Auth and reads the current database role. The portal checks staff access before mounting management UI. Production builds do not mount the local demonstration account. |
| Proper authentication | Google and email are enabled; phone and anonymous sign-ins are disabled. Hosted Auth limits and redirect destinations were inspected. Access tokens expire after 3,600 seconds; refresh-token replay detection is enabled with a 10-second reuse interval. |
| Users access their own data | Live RLS is enabled on all six application tables. Rolled-back database fixtures verified separate customer profiles/orders, rejected self-promotion and denied customer inventory/photo writes. Staff access to shop orders remains intentional. |
| Sanitize forms and block XSS | Dynamic storefront strings are encoded, React escapes portal content, and CSP prohibits inline scripts and event handlers. Server-side checkout validates delivery fields, quantities, prices and payment state. Existing adversarial-input tests pass. |
| Rate limiting | D1 atomically limits protected API groups by a window-scoped hash of Cloudflare's client IP. Photo mutations: 60/minute; Google mutations: 20/minute; payment creation: 10/minute; catalogue mutations: 30/minute. Protected GET groups allow 60/minute. Public inventory reads and the health endpoint are not covered by these mutation quotas. Supabase Auth has its own verified provider limits. |
| Check CORS | Application APIs do not grant wildcard browser access. Cross-origin mutations are rejected before work begins, with a narrow exception for payment callbacks. Bearer authentication remains required for private actions. Public Supabase catalogue/image access is intentional and protected against writes by RLS. |
| Security headers | One generated policy covers static pages and scoped Functions: CSP/frame-ancestors, X-Frame-Options, nosniff, HSTS, referrer and permissions policies. Image responses retain their extra sandbox policy. |
| Disable debug mode | Vite makes production builds; the production portal bypasses its browser-only demo account even on localhost. Source maps, dotfiles, SQL dumps, logs, key files and archives are rejected from the deployment directory. |
| Dependencies and unused packages | Vite is patched to 6.4.6 and esbuild to 0.25.12. Direct packages are pinned with a committed lockfile. The final npm audit reports zero known advisories. The four runtime dependencies are referenced by the application; none was removed merely because it was old. |
| Check exposed files | Only `dist/` is published. A build guard checks that directory. A top-level 404 page prevents missing/private-looking paths from falling back to the shop's successful homepage response. |
| Secure database | Customer/staff policies and grants were inspected live. Private integration tokens have no browser grants. Storage permits only staff writes, raster-image MIME types and a six-MiB provider size cap; the application accepts five-MiB inputs. |
| Hash passwords | A metadata-only database query confirmed bcrypt storage for password-bearing users. No password hashes were read or exported. The hosted minimum was increased from six to eight characters, and secure password change was enabled and re-opened to verify persistence. |
| Secrets in Git history | A heuristic scan covered 479 reachable historical blobs at the audit baseline, with no matching private credentials. Legacy public `anon` JWTs were recognized separately. Such a scan cannot prove that every possible secret was absent or examine unreachable/deleted remote objects. |

### Hosted Auth observations

The dashboard showed email delivery limited to two messages/hour, SMS to 30/hour, token refreshes to 150 per five minutes per IP, and verification/sign-in requests to 30 per five minutes per IP. Email OTPs have eight digits and expire after one hour. Secure email changes and TOTP support are enabled. TOTP availability does not mean every staff member is enrolled or the portal enforces AAL2. No MFA devices or existing credentials were changed.

The site URL is `https://sir-lifestyle.pages.dev/`. Allowed redirects are that origin plus `localhost:4173` and `127.0.0.1:4173`; the retired storefront is absent. Google and magic-link flows remain available.

## Findings by severity

### Critical

No Critical finding was identified in the reviewed scope. This is not a guarantee of absence.

### High

**Patched development tooling — fixed.** Affected area: `portal/package-lock.json`. Evidence: the initial npm audit reported one High Vite dependency and one Moderate esbuild dependency. Risk: vulnerable development-server/editor handling could expose local files or developer credentials under the advisory's preconditions; this does not establish exploitation of the deployed static site. Fix: update to Vite 6.4.6 and esbuild 0.25.12, pin versions, rebuild and rerun the audit. See the [Vite advisory](https://github.com/vitejs/vite/security/advisories/GHSA-4w7w-66w2-5vf9).

### Medium

**Password policy below the provider recommendation — fixed.** Affected area: hosted Email Auth configuration. Evidence: the dashboard showed a six-character minimum and secure password change off. Risk: weak new passwords and password changes from older sessions. Fix: the saved minimum is eight characters and recent authentication is required for password changes. Existing passwords were not reset. See [Supabase password security](https://supabase.com/docs/guides/auth/password-security).

**Application API abuse controls and deadlines — fixed within the application API scope.** Affected area: `functions/api/_middleware.js` and shared request helpers. Evidence: protected routes previously had body limits/auth checks but no shared request quota, and several upstream calls lacked deadlines. Risk: repeated requests and stalled connections can consume resources or leave loading states unresolved. Fix: atomic D1 quotas, Retry-After responses, cross-origin guards, upstream/client deadlines, safe error responses and correlation logs. This does not impose a global rate limit on the separate Supabase Data API.

**Leaked-password protection — outstanding plan restriction.** Affected area: Supabase Auth. Evidence: the live Security Advisor and dashboard report it disabled and restricted to Pro or above. Risk: known-compromised passwords are not checked against the breach service. Concrete option: enable it after an approved plan change; meanwhile use strong unique passwords and the existing Google/magic-link flows. No paid upgrade was made.

**Full customer-database recovery — not yet verified.** Affected area: the Supabase PostgreSQL database and object storage. Evidence: the project is Free, downloadable provider backups are unavailable, and no database connection credential, protected full backup or isolated restore target was supplied. Risk: a complete customer/order recovery has not been demonstrated. Fix: create a protected logical backup using authorized database tooling, separately back up image objects, restore into an isolated PostgreSQL 17 environment, then run the RLS/checkout verification scripts. A manual logical-backup approach can be used without upgrading; access and a restore target are still required. See [Supabase backups](https://supabase.com/docs/guides/platform/backups).

### Low

**Deployment exposure and misleading fallback responses — addressed.** Affected area: the publish directory/build pipeline. Evidence: no private-file build guard or top-level 404 page previously existed. Risk: a future accidental copy could publish a private/debug file, and missing paths previously looked successful. Fix: fail builds that contain forbidden files or private keys, validate public config, and publish a real 404 page.

## Reliability checklist

| Check | Result and limits |
| --- | --- |
| Request/API limits | Protected API quotas above; existing 16-KiB JSON body limits, five-MiB Drive uploads, 30 checkout line entries and quantity bounds remain enforced. |
| Spending caps | The Supabase organization is Free. Cloudflare returned no paid account subscriptions. Billing was not changed and no paid service was activated. No arbitrary dollar budget was invented: request quotas are usage controls, not a provider billing cap. |
| Error handling and failed requests | API exceptions return generic errors and a request ID. Merchant order refresh failures are visible and keep the last successful list explicitly labeled. Customer history supports retrying failed older-page requests. |
| Loading and empty states | Existing storefront, checkout and sign-in states are retained. Staff orders now show initial loading and refresh-failure states. Customer orders require sign-in and retain a dedicated empty state. |
| Timeouts | Browser/Supabase client fetches have a 15-second default deadline that remains active during response-body consumption. Inventory pages use five seconds. Server Supabase/payment fetches use eight seconds; the API wrapper has a 20-second response deadline. |
| Duplicate submissions | Checkout uses a customer-scoped retry key, a unique index and an advisory transaction lock. Rolled-back live fixtures verified that a retry creates one order and reserves stock once, including at the hourly cap. |
| Duplicate payments | Online gateways are not configured or enabled. Server-side callback guards remain, but a real/sandbox duplicate-payment test cannot be claimed until a gateway and its production-ready database workflow are connected. |
| Optimize queries and indexes | Existing product-category/creation and customer-order indexes were verified. `orders_recent_idx(created_at DESC,id DESC)` was installed for staff history. RLS helpers already cache per-statement identity lookups. |
| Paginate large results | Inventory and staff collections are requested in 200-row pages with a 10,000-row safety ceiling; oversized collections fail explicitly instead of silently truncating. The staff order list renders 50 rows per page. Customers load 20 orders at a time. These bounded offset pages suit the current small catalogue; cursor/server-filtered browsing is the next step for much larger stores. |
| Compress files | Existing WebP catalogue images remain; Vite/esbuild minify JS/CSS. The main portal bundle is approximately 129 KiB when gzipped. Public assets retain provider HTTP compression/ETag behavior. |
| Limit upload size | Client validation rejects non-JPEG/PNG/WebP inputs and files above five MiB before image decoding/compression; server byte limits and signature checks remain. |
| Cache repeated work | Concurrent catalogue readers share an in-flight request. Public health results may be cached internally for 30 seconds. Private API results are no-store. Inventory is reread on subsequent navigation so deleted stock cannot reappear from a stale cache. |
| Uptime monitoring | `.github/workflows/availability.yml` checks the homepage and `/api/health` on main pushes and approximately every 15 minutes, with bounded retries. GitHub schedules and account notification preferences govern delivery; this is not a dedicated on-call alerting service. |
| Error logging | API failures emit only an event category, safe route group, status and generated request ID. Query strings, bodies, identity data, credentials and raw exception messages are excluded. Long-term log retention and an external incident destination have not been configured. |
| Simultaneous users | A local SQLite-backed test accepted exactly 60 of 100 simultaneous upload-quota attempts and rejected the rest. Separate live rollback fixtures verified checkout consistency/isolation. This is not a signed-in, multi-session production checkout load test. |
| Backup/restore test | D1 application schema and durable catalogue state were backed up outside Git and restored into isolated SQLite; the restored row matched. Temporary quota counters were deliberately reset. This did not restore or overwrite production, and it does not substitute for the outstanding full Supabase recovery test. |

## Verification and operational follow-up

The production build/check pipeline passes 67 automated checks, plus browser checks at 390 and 1440 pixels for catalogue/product/cart rendering, checkout, protected staff UI and order-history pagination. A delayed history response was verified not to repaint customer data after sign-out. Both `supabase/verify-customer-security.sql` and `supabase/verify-checkout-security.sql` passed against the connected database with all fixtures rolled back. No real order, payment or Auth email was submitted.

The Security Advisor still reports the plan-restricted password check and the intentionally authenticated `SECURITY DEFINER` checkout function. Checkout needs that privilege to reserve stock and create authoritative orders while direct customer table writes are forbidden; its identity validation, fixed search path, transaction lock and grants were reviewed. Performance notices about overlapping role policies and currently unused indexes are not evidence of unauthorized access.

Before a larger launch: complete a full protected PostgreSQL/object-storage recovery drill, decide an explicit budget if moving to paid services, configure production SMTP beyond the two-email/hour default, confirm staff MFA enrollment/enforcement, and choose durable log retention/incident notifications. These account-dependent items were not silently marked complete. Do not run a production database migration replay or restore as a test; verify the historical migration baseline and use an isolated target first.
