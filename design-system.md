# SIR Lifestyle visual system

## December 2026 renovation

The current system below supersedes the historical notes. SIR is a Bangladeshi lifestyle shop: useful everyday shopping with an understated local identity.

- Palette: charcoal #101411, olive charcoal #34372c, paper #f8f6f0, white #ffffff, brass #c6a359, ink #1b2923. Muted text #647069 on light and #bdc9c0 on dark. Olive charcoal and brass are accents with distinct roles; avoid decorative gradients.
- Type: existing local Instrument Sans for shopping, Cormorant for English display. Body 16px, secondary text 14px desktop and 12px phone, display 40–76px desktop and 34–46px phone. Product names 20–24px desktop; 16px Instrument Sans in phone grids (15px at 320px), two lines with the full name available in product details. Quiet category counts may use 11px.
- Identity: English headlines and clear local shopping language, taka prices and Bangladesh delivery context. All visible copy is English; no flag imagery or patriotic messaging. A subtle geometric woven rule may frame the hero. No invented location, origin, stock, brand affiliation, review, guarantee or payment capability.
- Layout: 1280px maximum content, desktop gutters 48px, phone gutters 16px. The hero uses neutral charcoal fabric, not a flag palette. Hero imagery and details stay in one card; on phones this becomes a compact landscape card. A useful primary action always fits the first screen. New arrivals precedes the three-card, three-second collection slideshow; all three phone images remain equal squares and contain the whole photograph.
- Catalogue: unboxed product grids on paper, with whole square photographs, plain captions and a compact 44px cart action beside the price. No outer product border, white panel, duplicate Details/Confirm price controls, or repeated New arrival badges. Photographs and names open the product sheet for details and price confirmation. Only genuine savings, best-seller and sold-out states receive badges. Four columns desktop, two phone. Category chips scroll horizontally; phone sorting sits beside Filters. Live inventory is authoritative, empty categories remain honestly empty.
- Motion: native scroll, one soft hero entrance, 100–160ms press feedback, 180–240ms dialogs, 420ms slideshow crossfade. Transform and opacity only; no routine scroll reveals, tilt or parallax. Reduced motion removes transition animation. The image-only collection rotates every three seconds and pauses on keyboard focus.
- Accessibility: visible focus, at least 44px tap targets, 16px inputs, native dialog focus, dynamic viewport sizing for drawers, safe-area insets, no overflow at 320/390/768/1440px. No fake animation-dependent loading gate.
- Commerce: preserve real authentication, stock limits, customer-scoped orders, server-calculated checkout, CSP and security headers. Unknown prices say Ask for price; online payments stay unavailable until connected. Do not place test orders in production.

- Phone home categories show groups with live listings first; empty groups remain available in catalogue filters and the footer. Checkout goes directly to the account prompt and delivery steps, without repeating breadcrumbs or introductory prose.

### Phone reference update

The supplied SIR Fashion phone screenshot sets the product-sheet direction: a large whole photo, rounded top corners, category and serif name, a clear price and genuine stock state, and a full-width dark pill cart action pinned beneath scrolling details. Show original price and savings only when present in inventory. Price-on-request listings keep explicit confirmation language.

Phone navigation uses a compact crest/wordmark row with Search, Account and Cart icons, then equal Home and Catalogue tabs. Search expands on demand. The bottom dock is removed. Header controls and sheet actions stay at least 44px, with safe-area padding and dynamic viewport sizing. Online payment availability is unchanged.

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
