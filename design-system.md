# SIR Lifestyle visual system

## December 2026 renovation

The current system below supersedes the historical notes. SIR is a Bangladeshi lifestyle shop: useful everyday shopping with an understated local identity.

- Palette: charcoal #101411, olive charcoal #34372c, paper #f8f6f0, white #ffffff, brass #c6a359, ink #1b2923. Muted text #647069 on light and #bdc9c0 on dark. Olive charcoal and brass are accents with distinct roles; avoid decorative gradients.
- Type: existing local Instrument Sans for shopping, Cormorant for English display. The storefront and merchant portal share the font files under /assets/; do not load Google Fonts. Body 16px, secondary text 14px desktop and 12px phone, display 40–76px desktop and 34–46px phone. Product names 20–24px desktop; 16px Instrument Sans in phone grids (15px at 320px), two lines with the full name available in product details. Quiet category counts may use 11px.
- Identity: English headlines and clear local shopping language, taka prices and Bangladesh delivery context. All visible copy is English; no flag imagery or patriotic messaging. A subtle geometric woven rule may frame the hero. No invented location, origin, stock, brand affiliation, review, guarantee or payment capability.
- Layout: 1280px maximum content, desktop gutters 48px, phone gutters 16px. The supplied landing reference below sets the current homepage hero. A useful primary action always fits the first screen. New arrivals precedes the three-card, three-second collection slideshow; all three phone images remain equal squares and contain the whole photograph.
- Images: bundled product and category photos use compressed, content-addressed WebP variants with responsive sizes. Preserve transparency and original source files. Merchant uploads are limited to 1200px WebP; keep PNG social previews and platform icons for compatibility, and retain SVG artwork.
- Product grids: unboxed products with plain captions and a compact 44px cart action beside the price. Photographs and names open the product sheet. Only genuine savings, best-seller and sold-out states receive badges. Home keeps four desktop columns and two phone columns; the catalogue reference below sets its own layout. Live inventory is authoritative and empty categories remain honestly empty.
- Motion: native scroll, one soft hero entrance, 100–160ms press feedback, 180–240ms dialogs, 420ms slideshow crossfade. Transform and opacity only; no routine scroll reveals, tilt or parallax. Reduced motion removes transition animation. The image-only collection rotates every three seconds and pauses on keyboard focus.
- Shared header: the supplied dark storefront header reference sets the desktop style: brass wordmark, outlined icon-only account button with an accessible name, integrated rounded search, order link, and real cart count. Keep the existing compact phone header and 44px controls. Wide screens use a 1600px header container; page content remains 1280px. Header and browser theme stay #101411 across public pages.
- Accessibility: visible focus, at least 44px tap targets, 16px inputs, native dialog focus, dynamic viewport sizing for drawers, safe-area insets, no overflow at 320/390/768/1440px. No fake animation-dependent loading gate.
- Commerce: preserve real authentication, stock limits, customer-scoped orders, server-calculated checkout, CSP and security headers. Unknown prices say Ask for price; online payments stay unavailable until connected. Do not place test orders in production.

- Home categories use full-photo tiles on paper: serif names, actual listing counts and a brass arrow over a dark bottom fade. Four columns on desktop, two on phones/tablets. Show the merchant's four chosen categories in saved display order. A small Reveal more arrow button exposes the remaining registered categories inline and becomes Show less; empty categories honestly show 0 listings. Saved merchant covers take priority over current inventory photos, with a charcoal fallback when missing. Every registered category has a coordinated default illustration; empty categories do not become stocked listings. Labels wrap, counts use locale grouping, and the full tile is a native link. Checkout goes directly to the account prompt and delivery steps, without repeating breadcrumbs or introductory prose.

- Category asset and motion scope: AI-generated category illustrations (prompts and files in docs/category-cover-assets.md), editable through Merchant portal → Categories → Change cover. Actual product photographs remain unchanged; Solar arrow-right-linear by 480 Design via Iconify, CC BY 4.0 (attribution embedded in assets/category-arrow.svg). Keep the hero and section order. Use native scrolling and a 160–180ms fine-pointer hover response; no added animation library, smooth-scroll engine or Three.js for these tiles.

### Product pages and galleries — 5 December 2026

- Shopper and task: open any live product on desktop, browse its real photos and details, and add the exact product to the existing cart. Main viewport 1440×900; preserve the phone sheet at 390×844 and support 320px.
- Subject and action: a whole, borderless photograph beside the category, serif product name, actual price, stock and description. Enquiry and Add to cart / View cart share a row; saved quantities use the established −/+ control.
- Scope: the supplied sir-product.html sets the desktop layout for every category, replacing the earlier watch-only desktop scene. Product URLs use /product/?id=… with the shared functional header and footer. Phone clicks retain the existing product sheet; direct product links on phones open that sheet from the matching catalogue.
- Direction: cream paper, forest ink, local Cormorant and Instrument Sans, honest specifications in native disclosures. Seven random other watches remain on watch pages; other categories show up to three related live products. No prototype accounts, cart, category demos, placeholder options, invented specs or copied product records.
- Assets and administration: one selected cover and up to twelve photos per product. Merchant → Products → Photos supports multiple uploads, cover selection and removal before Save photos. Reuse compressed WebP uploads and staff-only writes. The legacy image field remains the cover and galleries are stored in images. Failed uploads clean newly created files; removing a saved gallery photo only detaches it because stored files can be shared.
- Feedback and states: native scrolling and disclosure controls, thumbnail buttons with selected state and keyboard focus, reduced-motion support and 44px targets. Preserve real stock/price-on-request behaviour and persistent cart limits. Missing/deleted listings, failed inventory reads and failed uploads get honest recovery states.

### Landing hero reference — 5 December 2026

- Shopper and task: English-speaking SIR shoppers entering on 1440px desktops and 390px phones; keep 320px screens usable.
- Subject and action: one real brown-dial watch beside Beyond time / Above all; Explore SIR Collection is primary, Discover watches is secondary, and the photograph opens its actual product.
- Baseline and scope: use the supplied HTML as the visual reference; retain cewpty's TA role, portal sorting and the watch collection row. Replace only the oversized campaign hero and its rendering logic.
- Direction: forest green with a light brass geometric weave and frame, cream serif headline and gold italic second line, one large watch anchored to the bottom edge on desktop. Stack readable copy and a contained whole watch on phones.
- Type and assets: existing local Cormorant and Instrument Sans, compressed inventory WebP and the shared catalogue-weave.svg. No new font or generated product image; use live inventory rather than prototype product records.
- Feedback and states: native route links, 48px primary touch target, capability-gated hover, 140ms press feedback, safe-area padding and reduced-motion support. Missing preferred watches fall back to another live watch; empty/error states retain useful catalogue links and hide unavailable artwork.

### Catalogue reference — 5 December 2026

- Shopper and task: browse and compare the live collection on desktop at 1440×900 and on phones at 390×844; keep the page usable at 320px.
- Main subject and action: a compact, framed SIR COLLECTION wordmark leads into full product photographs; opening a product is the primary browsing action, with a quiet cart control beside its real price.
- Baseline and deviation: retain the existing navigation, live category routes, search, sorting, filters, pagination, cart and product views. Replace the catalogue's four-column grid with three desktop columns and two phone columns, following the supplied HTML's composition.
- Direction: the supplied green-and-gold collection banner, a subtle geometric weave, cream paper, underlined category navigation and generously sized, unboxed product tiles. This catalogue-specific reference supersedes the old flat-grid styling.
- Type, colour and assets: local Cormorant for the wordmark and product names; local Instrument Sans for controls. Use forest #26382b, cream #f5f1e7 and brass #b69b65 from the reference, existing compressed inventory photos and a local decorative SVG. Do not add the prototype's products, cart, account dialogs or product-view scripts.
- Interaction and states: native scrolling, a 220ms fine-pointer photo hover, reduced-motion support, honest counts and loading/empty/error states. Persistent cart feedback and the product quantity controls remain connected to the shared cart.

### Phone reference update

The supplied SIR Fashion phone screenshot sets the product-sheet direction: a large whole photo, rounded top corners, category and serif name, a clear price and genuine stock state, and a full-width dark pill cart action pinned beneath scrolling details. Show original price and savings only when present in inventory. Price-on-request listings keep explicit confirmation language.

Phone navigation uses a compact crest/wordmark row with Search, Account and Cart icons, then equal Home and Catalogue tabs. Search expands on demand. The bottom dock is removed. Header controls and sheet actions stay at least 44px, with safe-area padding and dynamic viewport sizing. Online payment availability is unchanged.

### Desktop product reference — December 2026

- User and task: desktop shoppers inspect a clicked watch at a primary viewport of 1440×900; retain the existing phone bottom sheet and all non-watch detail views.
- Main subject and action: one oversized live watch photograph, with price enquiry and Add to cart grouped beneath the product information. Up to seven other live watches continue in one row below the hero.
- Baseline and change: keep the native accessible dialog, close/Escape behavior, live stock and cart model; the supplied HTML replaces the desktop two-column card with a full-screen product scene.
- Direction: a warm brown showroom with a curved paper floor, clear product information that never overlaps the main image.
- Type, colour and assets: existing Cormorant and Instrument Sans; brown, cream and ink from the supplied reference. Reuse actual inventory cutouts and photographs; add no product claims, mock cart, embedded prototype scripts or invented prices.
- Watch purchase buttons: equal-height rounded pills with centered labels and a nearby enquiry arrow. Keep clear keyboard focus and disabled states. Product details show the actual cart quantity with −/+ controls and a View cart button once added; catalogue bag icons stay checked. Enforce stock and the 99-item cap; decreasing one to zero removes the item and restores Add to cart. Synchronize removal, navigation, reload and changes in another tab.
- Motion and states: CSS transform/opacity feedback only, reduced-motion support, true sold-out/price-on-request states, saved cart feedback and related-product switches in the same dialog. Opaque photos keep a contained photo treatment.
- The desktop watch scene continues with native vertical scrolling into one row of up to seven other live watches, randomly selected each time a product opens, then the shared site footer. Exclude the selected watch and avoid duplicates; keep the catalogue order unchanged. Keep product images, names, prices and cart controls consistent with the catalogue. The gold SIR Lifestyle name links home; footer navigation, cart and Back to top work within this view. The phone sheet stays compact.
- Keep the desktop watch hero below a full viewport so the More watches heading and product images are visible on entry. Scale the selected watch with the shorter scene; related products belong only in the row below, with no floating previews. Allow extra room for real prices and longer product names without hiding the next section.
- Long product names remain complete and use a smaller display size. Descriptions over 240 characters get a short preview and a native Read full description disclosure. Anchor the curve and main image to viewport dimensions so expanded text cannot move them into the title. Wrap imported URLs and preserve Close-button clearance around the catalogue link.
- Product prices, savings, carts and customer orders use the checkout currency formatter, preserving up to two decimal places. Any nonpositive selling price needs confirmation, regardless of listing source. Large card amounts receive full width and separate cart controls at narrow desktop widths. Failed or missing product photographs use a neutral Photo unavailable illustration; test fixtures and controls stay local.

## Historical notes (retained for context)

Reference: https://sir-fashion.pages.dev/

- Palette: obsidian #0e0d0b, warm ivory #f7f4ee, muted gold #c6a359, dark ink #191713. Gold is used for the crest, primary action and highlighted serif type.
- Typography: Cormorant Garamond medium/italic for display and product names; Instrument Sans for body and shopping controls. Body16px; controls14px; secondary labels12px.
- Header: dark, compact crest/wordmark, Home/Catalogue, integrated search and cart; responsive menu on phones.
- Hero: full-width dark background, classic serif heading with gold italic emphasis, visible shopping actions and a warm-brown framed watch showcase. No decorative numbering or button arrows.
- Catalogue: warm ivory surface, restrained outlined category pills, unboxed product captions, rounded tonal imagery, explicit Details/Add to cart controls and BDT prices.
- Layout: maximum1200px content;32px desktop and20px phone gutters (16px on the narrowest phones);four product columns desktop,three tablet,two mobile.
- Accessibility: visible focus,44px primary controls, no horizontal overflow at320px/390px, reduced-motion support and accessible modal dialogs.
- Integrity: sample products and BDT prices remain disclosed. Do not imply actual payments, authentication, tracking, reviews, discounts or authenticity guarantees.
