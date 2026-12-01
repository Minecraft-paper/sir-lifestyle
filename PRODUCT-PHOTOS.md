# Catalogue photo presentation

The storefront uses 16 background-polished derivatives of the original catalogue artwork: 13 watch listings, two footwear listings and one neckband-earphone listing. The existing Brown Dial Watch image is retained. Both perfume listings deliberately keep their original images until replacement photos are supplied.

Watches and earphones use transparent cutouts so their backgrounds match the surrounding shop surface. Watch bracelets and straps are presented in compact folded poses, with shorter visible sections around the case. The two-watch presentation-box listing keeps its boxes. Shoes use a pale studio background and soft contact shadows inspired by the supplied shoe reference, while retaining the actual orange sneaker and beige slip-on products.

The earphones retain the earlier angled cutout at the user's request; the front-facing experiment is not deployed. A white studio backdrop (`#f0f0f0`, matching the footwear images) is applied with CSS in catalogue cards, product details, category thumbnails and cart images. The transparent earphone asset itself is unchanged.

The edits were made with the built-in imagegen tool. Prompts and relative source/output paths are recorded in [product-image-prompts.json](product-image-prompts.json); the retained earphone brief is explicitly marked as reconstructed. Optimized WebP files are saved in `dist/assets/products/polished/`; transparency is retained. Original catalogue files remain in place.

Image substitution matches only the original local file paths. A staff member's replacement photo keeps its own URL and is not replaced merely because it belongs to the same product. Prices, stock, product identifiers and the authority of the live inventory are unchanged.

Validation covers derivative-file availability, image decoding, unchanged perfume and replacement-photo behavior, desktop/mobile rendering, product details and cart images. Background editing and watch posing are presentation changes derived from the supplied artwork, not new product specifications or authenticity claims.
