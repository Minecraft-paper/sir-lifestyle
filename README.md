# SIR Lifestyle

A responsive Bangladesh-focused storefront for watches, VR devices and computer accessories, with prices in Bangladeshi taka.

[Live website](https://sir-lifestyle.pages.dev/)

## Run locally

Install Node.js, then run:

```sh
node scripts/serve.mjs
```

Open http://127.0.0.1:4173. No dependencies or build step are required. The full catalogue is at `/catalogue/`.

## Features

- Eight illustrative products with BDT prices.
- Three square product cards cycling every four seconds with staggered fades.
- Catalogue search, category filters, price sorting and product details.
- A browser-local cart shared between the home page and catalogue.
- Responsive layouts, keyboard navigation and reduced-motion support.
- bKash, Nagad and Card displayed as coming soon.

Online checkout is disabled. A merchant account and server-side gateway integration are still required before real payments can be processed. See [PAYMENTS.md](PAYMENTS.md).

## Deployment

Cloudflare Pages automatically deploys the `main` branch to https://sir-lifestyle.pages.dev/.

- Project: `sir-lifestyle`
- Build command: `node --check dist/app.js`
- Build output directory: `dist`

Use the `cf` CLI for Cloudflare operations. A manual deployment from Git can be triggered with `cf pages deployments create sir-lifestyle --branch main`.

## Files

- `dist/index.html`: home page.
- `dist/catalogue/index.html`: catalogue page.
- `dist/styles.css`: visual styles and responsive layouts.
- `dist/app.js`: products, carousel, search, filtering, details and cart.
- `dist/assets/`: product illustrations, brand mark, fonts and font licenses.
- `scripts/serve.mjs`: local development server.
- `generate_assets.py`: optional Python script for regenerating the SVG product illustrations.
- `design-system.md`: visual design guidance.

The design takes inspiration from [SIR Fashion](https://sir-fashion.pages.dev/). Included fonts retain their licenses in `dist/assets/`. Products, specifications and prices are illustrative.
