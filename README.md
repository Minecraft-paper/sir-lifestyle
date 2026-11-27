# SIR Lifestyle

SIR Lifestyle storefront with a copied Sir Fashion merchant portal, the existing Sir Fashion catalogue, and the Instagram product collection.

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

Category filters, navigation and category tiles come from the actual products. New categories and product edits made in the portal are read from the same existing Supabase database when a visitor opens the website. The copied source listing is used as a fallback if the database cannot be reached. The original illustrative products have been replaced.

## Merchant portal

The portal's product, category, photo, order and team management comes from the local Sir Fashion project. It uses the same Supabase public client configuration and existing staff roles. The original `Sir Fashion` folder is preserved separately and is ignored by this checkout.

Staff can expand **Instagram collection** and select **Import 19 listings & categories**. This imports the listing records and four categories using the existing Supabase schema. Repeating the import skips records that already have their source reference. No Supabase schema or security policies need to change. Once imported, the database becomes authoritative for these listings, including staff edits and deletions. Do not remove the trailing Instagram source reference from imported descriptions; it identifies the original listing.

Cloudflare D1 stores a single persistent import-mode flag so deleting the last imported listing does not bring the static collection back. The `/api/catalogue/state` endpoint reads this flag and recognizes earlier imports. Changing it requires a verified owner or merchant session. If saving the flag fails, staff can retry with **Confirm catalogue settings**. Local test merchant sessions remain isolated from both databases.

Instagram records start with price 0 and stock 0 as internal placeholders. The storefront displays **Ask for price** and an enquiry link until staff enter a confirmed price. Shoppers can save these listings in the cart for an enquiry; prices and availability remain explicitly pending. They never appear as free products or contribute zero-priced items to a confirmed subtotal. Confirm stock before enabling purchases of a priced item.

Authentication and authenticated write operations require the existing staff account. Supabase's allowed redirect URLs must include `http://localhost:4173/merchant-portal/` for local Google login and the corresponding merchant-portal URL for deployment. No staff login or database write was performed during the copy.

## Server integrations

The original Pages Functions are copied to root `functions/` for Google Drive photos and existing payment routes. A plain local static server does not execute these functions; local photo uploads use the existing Supabase Storage fallback. New deployment environments need their own server variables from `portal/.dev.vars.example`, including the Supabase service role configuration for server integrations. Configure these securely in the deployment environment. Private `.env` files were not copied.

The public Supabase URL and anon client key are in `dist/public-config.json` and `portal/src/public-config.json`. These are browser-visible client configuration, not service credentials. Access still depends on the database's existing row-level security.

Checkout remains disabled in this storefront. Existing payment code was copied without changing its behavior, and no payment was attempted. A floating basket button opens the saved cart from both storefront pages and displays its live quantity. Priced products respect stock limits. Unpriced listings are saved for enquiries and shown separately from the priced items subtotal. Cart contents are stored in the visitor's browser.

## Deployment

The repository already targets Cloudflare Pages with `dist` as its output directory. Built assets are included. For CI rebuilding the portal, use `npm run setup && npm run build`. Use the cf CLI for Cloudflare operations because this project has no Wrangler configuration.

Bind the D1 database `sir-lifestyle-catalogue-state` to Pages Functions as `CATALOGUE_STATE` in production and preview. Apply the metadata migration before deploying:

```sh
cf d1 migrations apply a29db63f-318a-41a4-ab63-7fbd93ad8623 --dir migrations
```

This migration only creates the Cloudflare metadata table; it does not change the existing shop database. Without the binding, the state endpoint returns 503 and production omits the static Instagram fallback to avoid restoring deleted listings.

The test merchant login is available through the localhost preview server.

## Validation

Validated the production portal build, catalogue merge and pricing tests, all original Instagram photo files, category filtering, product details, the copied source listing and its photo, cart pricing, and the signed-out portal/sign-in screen. Authenticated staff actions and server integrations were not exercised.
