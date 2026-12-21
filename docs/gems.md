# Royal Shop

Legendary and Immortal items cost Royals. Players keep all previously unlocked items, including Legendary items purchased with WP. Signed-in players can open the Royal Shop from the account page or the regular shop. Guests can browse.

| Tier | Avatar | Border | Accessory | Deck | Table |
| --- | ---: | ---: | ---: | ---: | ---: |
| Legendary | 200 | 50 | 50 | 50 | 150 |
| Immortal | 400 | 100 | 100 | 100 | 300 |

Existing storage keys, API names and Stripe references retain the original `gems` identifier so balances and pending orders continue to work. Royals have no cash value, cannot be traded and do not affect gameplay. Only the account owner sees their balance. WP and gameplay rewards remain separate.

## Merchant setup

The catalogue is visible with checkout disabled by default. The app uses Stripe-hosted Checkout for one-time SGD card payments. S$1, S$5 and S$10 give 100, 500 and 1,000 Royals respectively. The server defines the pack sizes and item prices in `lib/gems.js` and `lib/catalog.js`. Review fees for the S$1 pack before launch.

1. Finish [account setup](accounts.md), including durable Redis storage, organisation and privacy contact details in `public/privacy.html`. Review the payment notice, age guidance, refund rules, support process and tax requirements before accepting money.
2. Use a staging domain over HTTPS with a **separate Redis database** and Stripe test credentials. Keep the database separate for the lifetime of the environment because test purchases grant real entitlements in that database.
3. In Stripe, add a webhook endpoint at `https://your-domain/api/gem-webhook` for `charge.succeeded` and `charge.refunded` events. Use snapshot events. Preserve the original request bytes for signature verification. Allow Stripe to reach this endpoint through any deployment protection.
4. Add the following server environment variables and redeploy. Keep credentials in the deployment secret store.

| Variable | Value |
| --- | --- |
| GEM_MODE | `test` in staging or `live` in production |
| GEM_ORIGIN | Exact canonical origin such as `https://games.example.com` without a trailing slash |
| STRIPE_SECRET_KEY | Stripe secret key for the matching mode |
| STRIPE_WEBHOOK_SECRET | Signing secret of the matching webhook endpoint |

5. Test a pack, a cancelled checkout, a refunded charge, a repeated webhook delivery and closing Checkout after payment before the return redirect. Check the balance after signing in again, then try unlocking a deck and equipping it in a room. Confirm the balance is credited only once. Test Vercel deployments outside production require test keys.
6. After merchant approval and testing, configure the production domain, database, webhook and live credentials separately. Keep the webhook active for outstanding charges and refunds. Monitor non-2xx deliveries in Stripe. A changed origin or new webhook secret requires a migration plan for old charges.

## Settlement and support

The browser sends only a pack selection. Checkout uses the server price, account and allowed return path. A signed charge event credits the account even if the customer never returns. On return the server also retrieves the Checkout Session and checks ownership, payment status and captured charge. A return URL by itself grants nothing.

The account write is atomic. Each Stripe charge ID has one receipt. Repeated events and older cumulative refund amounts have no effect. Refunds spend available Royals first, undoing the newest Royals unlocks only as needed and returning excess Royals. A reversed item is unequipped. The account export includes the transaction history. Handle disputes, failed refunds and payments associated with deleted accounts manually in Stripe. The game does not initiate refunds.

Run `node tests/gems.js` for offline server tests and `npx playwright test tests/browser/gems.spec.js` for the browser flows. These use fixtures and do not contact Stripe.
