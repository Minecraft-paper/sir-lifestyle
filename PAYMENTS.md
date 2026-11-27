# Payment activation

The site displays bKash, Nagad and Card in the cart and footer. They are marked **Coming soon** and online checkout is disabled. No payment gateway is connected, no payment details are collected, and no order or transaction can be created.

The owner requested real payments and confirmed that they do not yet have a merchant gateway account. Live integration is pending that external prerequisite. The current static site has no server-side payment endpoints; adding API credentials alone will not activate checkout.

## Next step for the owner

Apply for a merchant gateway account. SSLCOMMERZ lists bKash, Nagad and cards among its supported channels:

- Merchant onboarding: https://join.sslcommerz.com/
- Pricing and supported channels: https://sslcommerz.com/pricing/
- Integration documentation: https://developer.sslcommerz.com/doc/v4/index.html

The owner must complete onboarding and accept any provider agreement themselves. Do not paste API passwords or secret keys in chat or source files.

## Work required after merchant approval

1. Confirm the approved provider and enabled payment channels, and configure credentials as server-only Sites runtime secrets.
2. Add a server-side checkout that recalculates totals from authoritative product prices and stores orders durably.
3. Use the provider's hosted payment page for wallet authorization and card details.
4. Validate callbacks and payment notifications with the gateway, including transaction ID, amount and currency. A browser redirect alone must never mark an order paid.
5. Test successful, failed, cancelled and repeated callbacks in the provider sandbox before enabling real checkout.

The current product catalog and prices remain illustrative. The owner must supply the actual items, delivery terms and business information for the live store.
