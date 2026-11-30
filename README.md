# SIR Lifestyle

SIR Lifestyle storefront and merchant portal backed by the dedicated **Sir Lifestyle** Supabase project (`jilzctpfqceuwvrwkpmc`), with the copied public catalogue and Instagram product collection.

## Local preview

```sh
npm start
```

Open http://localhost:4173/. The catalogue is at `/catalogue/`; staff access is at `/merchant-portal/`. The checked-in `dist` includes the built portal, so previewing needs only Node.js.

Choose **Sign in as test merchant** on the localhost portal to try inventory, categories, and orders with sample data. Test changes are stored in the browser tab's session and do not use the shop database.

To rebuild after editing portal source:

```sh
npm run setup
npm run build
```

`npm run check` validates JavaScript, checks Pages Function imports, and tests catalogue merging, escaping and persistent import state.

## Listings and categories

The copy contains 19 Instagram listing posts, covering 14 watch listings, two footwear listings, two perfumes, and one audio listing. One watch post presents two dial options as a single collection. Original photos are stored locally in `dist/assets/products/`; each Instagram listing links to its original post. Captions are summarized without inventing prices, sizes or stock quantities. Seller grade descriptions are retained as seller descriptions.

Sir Fashion's configured public catalogue contained one listing at the time of copying: `test 1`, database ID `4`, price ৳5,012 less a ৳12 discount, stock 1,000, no category. The shop displays its effective price of ৳5,000 under Other. Its photo is also copied locally. The original record and product ID are preserved.

Category filters, navigation and category tiles come from the actual products. Categories and product edits made in the portal are read from the new Supabase database when a visitor opens the website. The copied source listing is used as a fallback if the database cannot be reached. The original illustrative products have been replaced.

## Merchant portal

The portal's product, category, photo, order and team management comes from the local Sir Fashion project. Both storefront and portal now use the dedicated Sir Lifestyle backend. Its public catalogue contains the 19 Instagram listings and copied source product. Private users, orders, integration credentials and uploaded files from the inaccessible old project were not copied.

The schema in `supabase/migrations/` enables row-level security on every shop table. Visitors can read products and categories; signed-in customers can read only their own profile and orders. Merchants manage inventory and order status, while owners manage the shop team. Browser clients cannot insert orders directly, read integration credentials or assign themselves a staff role; checkout orders go through `public.place_order` (below).

Staff roles are developer, owner and merchant. Merchants manage products, categories and orders. Developers and owners can also add and remove merchants, connect Google Drive and clear closed orders. Only owners choose who is a developer; owners themselves are assigned privately in the database (`supabase/migrations/20261128110000_developer_role.sql`, `20261128130000_owner_assigns_developers.sql`). The portal's Team tab lists developers, owners and merchants. Initial staff assignments live only in the private database bootstrap table. A matching email must be verified before its assignment can be claimed, and each assignment is claimed once. User-editable metadata never controls roles. Supabase organization membership and website staff roles are separate. Product photos use the public `product-images` bucket; only shop staff can upload, replace or delete them.

Staff can expand **Instagram collection** and select **Import 19 listings & categories**. This imports the listing records and four categories using the existing Supabase schema. Repeating the import skips records that already have their source reference. No Supabase schema or security policies need to change. Once imported, the database becomes authoritative for these listings, including staff edits and deletions. Do not remove the trailing Instagram source reference from imported descriptions; it identifies the original listing.

Cloudflare D1 stores a single persistent import-mode flag so deleting the last imported listing does not bring the static collection back. The `/api/catalogue/state` endpoint reads this flag and recognizes earlier imports. Changing it requires a verified owner or merchant session. If saving the flag fails, staff can retry with **Confirm catalogue settings**. Local test merchant sessions remain isolated from both databases.

Instagram records start with price 0 and stock 0 as internal placeholders. The storefront displays **Ask for price** and an enquiry link until staff enter a confirmed price. Shoppers can save these listings in the cart for an enquiry; prices and availability remain explicitly pending. They never appear as free products or contribute zero-priced items to a confirmed subtotal. Confirm stock before enabling purchases of a priced item.

Google sign-in is configured and enabled for both the storefront and staff portal. Sign-in availability is read from the new project's public Auth settings. The storefront keeps its Google button visible with an explanation if the provider becomes unavailable; SMS appears only once an SMS provider is enabled. Email links and Google login return to the current shop page. Auth role lookups run outside Supabase's auth-state callback lock.

The Site URL is `https://sir-lifestyle.pages.dev/`, with allowed redirects for `https://sir-lifestyle.pages.dev/**`, `http://localhost:4173/**` and `http://127.0.0.1:4173/**`. The Google OAuth Web client uses `https://sir-lifestyle.pages.dev` as its JavaScript origin and `https://jilzctpfqceuwvrwkpmc.supabase.co/auth/v1/callback` as its authorized redirect URI. Its secret is configured in Supabase's Google provider settings, never in this repository.

The Google app currently has an External audience and Testing status, requesting only email and profile information for sign-in. These basic identity requests are exempt from test-user-list restrictions and seven-day authorization expiry under [Google's audience rules](https://support.google.com/cloud/answer/15549945). Google branding publication remains separate; the consent screen currently identifies the Supabase host. Reassess publishing and verification before adding other Google API scopes.

Email sign-in currently uses Supabase's default mail service, which is limited to organization team addresses. The public config's `authEmailTeamOnly` flag labels this restriction in the customer sign-in form. Configure custom SMTP and set that flag to false before offering email sign-in to all shoppers. No test emails or SMS messages were sent during setup.

## Server integrations

The original Pages Functions are copied to root `functions/` for Google Drive photos and existing payment routes. A plain local static server does not execute these functions; local photo uploads use the existing Supabase Storage fallback. New deployment environments need their own server variables from `portal/.dev.vars.example`, including the Supabase service role configuration for server integrations. Configure these securely in the deployment environment. Private `.env` files were not copied.

The public Supabase URL and modern publishable key are in `dist/public-config.json` and `portal/src/public-config.json`. The historical `supabaseAnonKey` property name is retained for compatibility; its value is a publishable key. Anonymous REST calls use the `apikey` header without treating that key as a JWT. No service-role key is bundled into the site.

The cart links to checkout at `/checkout/`, with Delivery, Payment and Review steps. Customers enter Bangladesh delivery details and review the cart. Cash on Delivery is the default payment method and places a real order; bKash, Nagad and Card remain previews with Place order disabled. Delivery charges and unconfirmed product prices are explicitly pending; they are never presented as free. Delivery details stay in page memory and are not saved to browser storage.

Cash on Delivery orders are created by the `public.place_order` database function in `supabase/migrations/20261128090000_place_order.sql`. The browser sends only product IDs, quantities and the delivery details (name, phone, address, city, delivery area and optional notes). The function requires a signed-in customer, reads prices, discounts and stock from the products table, reserves stock in the same transaction, accepts only Cash on Delivery, and always creates the order for that customer as unpaid with no payment details. It limits each customer to five orders an hour. Items waiting for a price or out of stock stay in the cart and are not ordered. Until the migration is applied, checkout detects the missing function (an empty-cart probe that never creates anything) and shows that ordering opens soon. `supabase/verify-access.sql` includes checkout checks; cancelling an order does not restore stock automatically.

Nagad's unverified payment implementation has been removed and cannot be enabled by adding environment variables. Its merchant protocol and sandbox must be verified before implementing real payments. No payment was attempted. A floating basket button opens the saved cart from the storefront pages and displays its live quantity. Priced products respect stock limits. Unpriced listings are saved for enquiries and shown separately from the priced items subtotal. Cart contents are stored in the visitor's browser.

## Security hardening

Static pages and Pages Functions share a CSP restricting scripts to this origin and connections to this shop's Supabase project. Inline scripts, frames and plugins are blocked. Static files use Pages headers; only API and photo routes invoke the security middleware. The local preview serves the same headers. Inline styles remain allowed for the current storefront and React portal.

Drive reads and deletions verify the file's type, size, trash status and membership of the connected shop photo folder. Image responses accept JPEG, PNG and WebP bytes only, with `nosniff` and a sandbox policy. Draft product-photo previews remain supported. Uploads and remote imports enforce byte limits while streaming and cancel oversized or stalled bodies.

Drive OAuth state uses independent random URL and HttpOnly browser nonces, expires after ten minutes, and is consumed atomically on callback. A failed or replayed callback cannot replace the shop connection.

Apply `supabase/migrations/20261130082633_harden_checkout_requests.sql` after deploying the updated checkout. The file's version matches the hosted migration record. Requests require a customer-scoped UUID retry key; repeated requests return the existing order without reserving stock twice. A per-customer transaction lock serializes the hourly order cap, while product locks protect stock. Only the key is accepted from payment metadata; prices and payment status still come from the server. Checkout stores a digest and random retry key in session storage, without delivery details. Old checkout tabs must refresh after this migration.

`npm run check` includes security regression tests. `supabase/verify-checkout-security.sql` verifies retries, pricing, stock, ownership, the hourly cap and rejected payment methods in a rolled-back transaction. Drive operations use mocks; no real file is deleted and no gateway payment is made by these tests.

Supabase's [SECURITY DEFINER advisor](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) flags the customer checkout entry point deliberately: authenticated customers must call this guarded function because they cannot insert orders or change stock directly. The function verifies the customer and validates prices, stock, payment method and limits; anonymous execution stays revoked. The hosted [leaked-password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) warning remains because that feature requires Pro or above. This release does not change the Free plan or payment-gateway availability.

## Deployment

The repository already targets Cloudflare Pages with `dist` as its output directory. Built assets are included. For CI rebuilding the portal, use `npm run setup && npm run build`. Use the cf CLI for Cloudflare operations because this project has no Wrangler configuration.

Bind the D1 database `sir-lifestyle-catalogue-state` to Pages Functions as `CATALOGUE_STATE` in production and preview. Apply the metadata migration before deploying:

```sh
cf d1 migrations apply a29db63f-318a-41a4-ab63-7fbd93ad8623 --dir migrations
```

This migration only creates the Cloudflare metadata table; it does not change the existing shop database. Without the binding, the state endpoint returns 503 and production omits the static Instagram fallback to avoid restoring deleted listings.

The test merchant login is available through the localhost preview server.

The Supabase migrations are separate from the Cloudflare D1 metadata migration above. `node supabase/seed-catalogue.mjs` produces an idempotent SQL seed from the checked-in public catalogue. `supabase/verify-access.sql` tests anonymous, customer, merchant and owner access inside a transaction, then rolls back all test accounts and orders. Initial staff email assignments are private operational data and are never committed to this repository.

## Validation

Validated the production build, 23 automated checks, the new Data API catalogue, anonymous denial of customer data, and database-enforced access for customers, merchants and owners. Checkout checks cover pending prices, invalid cart quantities, Bangladesh phone formats and incomplete delivery details. The security advisor reports no findings. Database verification fixtures were rolled back. Live Google sign-in returned to the correct production domain; the owner could open inventory and order management, while a separate customer account was denied staff access. Customer order history loaded its empty state; no real order was placed. SMS sign-in and payment integrations remain unconfigured and unverified.

## Licence

Copyright (c) 2026 SIR Lifestyle and its developers: Mubid, Mahbir and Nafasat. All rights reserved. This is a private repository: its contents are confidential and are not licensed for reuse; see [LICENSE](LICENSE). Third-party components keep their own licences.
