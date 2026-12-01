# SIR Lifestyle storefront renovation

The December 2026 update keeps SIR's charcoal and brass identity and uses English throughout. Bangladesh familiarity comes from the local shopping context, taka prices, Dhaka/outside-Dhaka delivery choices, and a restrained woven rule. It introduces no flag imagery or patriotic copy.

The homepage keeps the whole watch and its details in one card. The catalogue, product dialogs, cart and checkout share the same light surfaces, clear controls and type hierarchy. The current inventory and registered categories remain authoritative. Unconfirmed prices and unavailable online payments remain explicitly pending.

Motion is reserved for the hero, navigation, dialogs and cart feedback. Native scrolling keeps browsing predictable. The collection slideshow cycles every three seconds without visible controls. Keyboard focus pauses rotation; arrow keys and touch swipes can change the group. Reduced motion removes the transition animation while keeping the requested automatic cycle. Outgoing slides cannot receive focus. Repeated scroll reveals were removed.

Relevant installed guidance was applied from frontend-design, design-loop, Emil's design engineering and motion skills, mobile-native, and break-ui. The implementation retains its existing vanilla JavaScript and native dialogs instead of replacing the working commerce application with a framework or a decorative product-demo UI.

The original shop photographs remain the visual source. Sixteen listings now use background-polished WebP derivatives, with compact watch straps, pale studio shoe backgrounds and an isolated angled neckband image. The existing Brown Dial Watch image and both perfume images are retained. Details and generation briefs are recorded in [PRODUCT-PHOTOS.md](PRODUCT-PHOTOS.md). The font files continue to be hosted locally. No new third-party runtime script origins were introduced.

## Validation

- Production build and 59 regression checks covering inventory, carts, checkout, authentication redirects, security and image substitution.
- Chromium layouts at 320, 390, 768 and 1440 pixels: homepage, catalogue, product details, cart and delivery checkout.
- Current public-inventory snapshots used for deterministic browser checks; live inventory connectivity checked separately. No production order or payment was submitted.
- Long product names, empty search and cart additions. The image-only slideshow was subsequently verified for repeated three-second cycling, no visible controls, reduced-motion rendering, keyboard pause and resumption.
- Fresh-context brief, system and craft reviews. Round one identified small shopping labels and narrow cart targets; round two confirmed the 14px labels and 44px quantity/removal controls. All three areas passed all three critics.

The polished images are presentation edits derived from the seller's artwork. They do not add product specifications or authenticity claims; staff replacement photos remain authoritative.
