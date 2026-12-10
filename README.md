# Robot+Monkey / next-ecom

Art shop prototype built with Next.js 13 App Router, React, Stripe test payments, NextAuth Google sign-in, Prisma/PostgreSQL, Zustand, and Tailwind/DaisyUI. The existing public prototype is https://next-ecom-bay.vercel.app/. These items are not currently offered for sale.

## Run locally

1. Install dependencies with `npm ci`. Use a supported Node LTS release; the current recovery build was checked with Node 24.18.0. This project still needs a planned framework/dependency upgrade before a real sales launch.
2. Use `example.env.local` as a configuration reference. Preserve any existing private `.env`/`.env.local` files rather than overwriting them. `.env.local` takes precedence over `.env`.
3. Set `NEXTAUTH_URL=http://localhost:3000`, a random `NEXTAUTH_SECRET`, and a Stripe **test** secret for the intended account. Run `npx prisma generate` to generate the database client; this does not create or migrate tables.
4. Run `npm run dev`, then open http://localhost:3000.

Browsing loads active Stripe products with active one-time USD prices. Products without a usable price show “Contact us for price” and cannot be added to the cart. Product details resolve from the route ID, not URL query data. The cart persists in this browser; open/checkout/success state does not persist.

For another port, change both the dev command and `NEXTAUTH_URL` (and the Google callback below).

## Enable sign-in and test checkout

- `DATABASE_URL` must identify the intended PostgreSQL database. Check connectivity and schema before running migrations; do not run `prisma migrate dev` against an existing remote database without reviewing its migration history and backup. The repository includes older migrations that have not been reapplied to Railway during this recovery.
- Configure Google OAuth credentials. Register `http://localhost:3000/api/auth/callback/google` as the local authorized redirect URI. A deployed environment needs its own matching callback and `NEXTAUTH_URL`.
- Set `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` to the **test publishable key from the same Stripe account** as `STRIPE_SECRET_KEY`. Restart the dev server after changing it; deployed client keys require a rebuild. Missing checkout configuration produces a visible message and keeps the cart.
- Signed-in checkout creates a pending database order and a Stripe test PaymentIntent. The server retrieves prices and descriptions from Stripe, validates quantities, and checks ownership before updating an existing checkout. Never use live keys for prototype testing.
- Forward Stripe test webhooks to the actual plural route:

  ```bash
  stripe listen --forward-to localhost:3000/api/webhooks
  ```

  Put the listener's signing secret in `STRIPE_WEBHOOK_SECRET` and restart. For deployment, configure that environment's webhook endpoint/signing secret separately and subscribe to `payment_intent.succeeded`. This signed event marks matching orders complete; order history displays completed orders only.
- With Stripe in test mode, use `4242 4242 4242 4242`, a future expiry, and a test CVC/postal code. The original README's 04/24 expiry is no longer valid. Do not use real card information.

Real Google sign-in, Railway migrations, customer creation, card payments, and live webhook delivery were not run during this recovery. The local environment has a test catalog secret, but its publishable key and webhook secret were absent when inspected.

## Checks

```bash
npm run typecheck
npm run build
```

Browser specs live in `playwright-tests/tests`, shared locators in `src/selectors` and reusable interactions in `src/actions` within that suite. From the app root run:

```bash
npm ci
npx playwright install chromium
npm run test:e2e
```

That command starts a local fake Stripe API and this app on ports 3211 and 3101, uses dummy credentials and a disposable local PostgreSQL cluster on port 55439, and blocks external browser requests. PostgreSQL command-line tools (`initdb`, `pg_ctl`, and `psql`) must be on PATH. The suite prepares its own temporary schema and fixture users/sessions, then tears the cluster down. It exercises real database-backed sessions and app routes without reading/writing production services. Do not run another Next server/build in this checkout at the same time; they share `.next`.

Reports are in `reports/` and traces/screenshots in `test-results/`. `SHOP_TEST_MODE`/`STRIPE_MOCK_PORT` only select the loopback Stripe fixture in non-production mode. They must not be set for regular development or deployment.

## Recovery scope and remaining work

Restored the catalog and cart hydration; removed the SSR-crashing Lottie checkout import; corrected session types, error handling, server-side product lookup, payment price validation/ownership checks, and missing/empty catalog states. Retained the original design and existing private configuration.

Before enabling real sales, verify Google/database access, migration history, signed webhook delivery, payment and order reconciliation, inventory, shipping/tax/refunds, and the framework upgrade. Payment/database operations span two systems; production recovery/reconciliation needs its own design. No deployment or Railway migration was performed.

## Google sign-in improvements

`/signin` is the shop's login and authentication-error page. Navigation remembers the current product route; order-history requests return to `/dashboard` after login. Only destinations on this site are accepted, and auth-page destinations are rejected to prevent redirect loops.

Sessions remain database-backed: no password store, new auth provider, or session-table migration was introduced. Signing in no longer creates a Stripe customer, so a missing/changed Stripe key or sandbox cannot prevent Google account creation. Existing `stripeCustomerId` values are preserved but are not used by sign-in.

The account menu is keyboard-operable. Sign-out deletes the server session, clears temporary checkout state, keeps the cart, and reloads the storefront to discard cached protected views. Sessions are rechecked on window focus and periodically while online; order history hides and redirects if a session expires. The server always checks the user ID before loading orders, independently of the navigation UI.

### Before the first real Google check

1. Run `npm run auth:check`. It reports missing configuration and the callback URL, without printing secrets or contacting Google/PostgreSQL.
2. Set `NEXTAUTH_URL` explicitly, for example `http://localhost:3000`. Browse using that same host. `localhost` and `127.0.0.1` have different cookies and Google redirect registrations.
3. In the Google Cloud OAuth web client, register `http://localhost:3000/api/auth/callback/google` exactly. If the consent app is in testing, add your intended Google account as a test user. Register the deployed HTTPS callback separately for deployment.
4. Keep a stable `NEXTAUTH_SECRET`; restarting with a different secret can invalidate auth cookies. Set the intended `DATABASE_URL`, then review schema/migration history before running any migrations. Database configuration and migrations were not changed by this login pass.
5. Start the shop, open a product, choose **Sign in**, then **Continue with Google**. After authorization, confirm the same product page returns, open **Your orders**, sign out, and verify order history requires login again. Repeat once after reload.

### Troubleshooting without deleting account data

- **Sign-in is not configured:** check the four required variables plus `NEXTAUTH_URL`, then restart.
- **Google redirect URI mismatch:** compare the exact scheme, host, port and `/api/auth/callback/google` path against the registered Google callback.
- **Account not linked:** use the original account/provider first. The previous Stripe-on-signup hook may have left a user without a linked Google account if it failed partway through. Inspect the intended database's `users` and `accounts` relationships read-only before planning a repair. Do not delete users, orders or sessions wholesale, and do not enable automatic linking by email to hide the error.
- **Callback/account creation error:** check the selected database's availability and existing schema. No raw database/token details are shown in the browser; server logs retain a short auth error code.
- **Order history unavailable:** sign-in can still be valid when orders cannot be loaded; use the retry link after checking database availability.

Automated tests exercise real local database sessions, expiration, sign-out, per-user order isolation, Google launch/CSRF at a simulated OAuth boundary, error messages, safe return URLs and mobile UI. They do **not** complete Google's real consent/token exchange or change your OAuth console settings.

References: [NextAuth v4 client sessions and sign-out](https://next-auth.js.org/getting-started/client), [custom auth pages](https://next-auth.js.org/configuration/pages), [redirect and session callbacks](https://next-auth.js.org/configuration/callbacks).


### Callback error after choosing a Google account

An `error=Callback` return can mean the OAuth callback could not read the app database. Run `npm run auth:check-db` for a **read-only** connection and account/session-schema check; it reports sanitized categories without printing credentials. On December 8 the configured Railway hostname resolved, but Prisma could not connect. Check that the database service is running and copy its current **public/external** connection URL into local `.env.local` if the service address changed. Restart the app after a configuration change. Keep the same intended database; do not recreate/reset it to fix a connection failure.

The browser warning about `data-new-gr-c-s-check-loaded` and `data-gr-ext-installed` is consistent with Grammarly injecting body attributes. It does not explain a confirmed database connection failure; suppressing hydration warnings will not repair sign-in.


## Growing catalog and Printful migration

See the [catalog and Printful integration plan](docs/catalog-and-printful-plan.md) for the proposed repeatable Stripe importer, product-variant mapping, Big Cartel cutover, shipping and draft-only fulfillment milestones. This plan is not an implemented integration.


## Editable product catalog

Start adding/reviewing products in [`content/products.json`](content/products.json). The five existing Stripe test products have been copied into this local authoring file, with stable product keys and variant SKUs. See the [editing guide](content/README.md) and [draft example](content/products.example.json).

Run `npm run catalog:validate` before committing edits. The storefront still reads Stripe; these files do not publish changes. The SDK importer and Printful connection have not been implemented. Original Stripe references are retained separately in `content/stripe-bindings.test-mode.json` for the later reviewed import.

## Deploy the sandbox storefront to Render

1. Push the current app source, catalog validator, lockfile, GitHub workflow and Render Blueprint to your GitHub repository. On a pull request or push to main, check **Actions → Storefront CI** for the catalog, production build, TypeScript and HTTP health checks.
2. In Render choose **New → Blueprint**, connect that GitHub repository and select main. Review the proposed single Free web service. Keep using the existing Railway Postgres database and its externally reachable connection URL. This pipeline does not provision or migrate a database.
3. Enter the values prompted by the Blueprint in Render. Set NEXTAUTH_URL to the public HTTPS origin assigned to the service (correct it and redeploy if the assigned hostname differs). Add that origin followed by /api/auth/callback/google to the Google OAuth client's authorized redirect URIs.
4. Use the publishable and secret keys from the Stripe sandbox that holds the artworks. Follow [Connect Stripe to the deployed storefront](#connect-stripe-to-the-deployed-storefront) to configure payment notifications.
5. Verify /api/health returns {"status":"ok"}, then check that the home page shows the artworks and Google sign-in returns to the Render hostname. On subsequent main pushes Render waits for GitHub checks before deploying. Inspect the commit and deploy result in Render's Events tab.

The GitHub runner uses no shop credentials. The app-local Playwright suite still runs separately. Render Free sleeps after 15 idle minutes, so allow for a cold start when testing. Railway billing is separate.

### Connect Stripe to the deployed storefront

The app already handles incoming Stripe notifications at `/api/webhooks` in [pages/api/webhooks.ts](pages/api/webhooks.ts). Stripe needs the public address where it can reach that handler.

1. In the Stripe Dashboard, select the sandbox named **Test mode** that contains the artwork products. Open **Workbench → Webhooks** and choose **Create an event destination** (or **Add destination**).
2. Select **Your account**, choose the snapshot event `payment_intent.succeeded`, and select **Webhook endpoint** as the destination type.
3. Enter the stable, publicly reachable HTTPS URL of the deployment processing your sandbox payments, followed by `/api/webhooks`. For example, if the storefront is deployed at `https://next-ecom-bay.vercel.app`, enter `https://next-ecom-bay.vercel.app/api/webhooks`. For Render, use the assigned service hostname instead. Create the destination.
4. Open that destination in Stripe and reveal its **Signing secret**. Copy the value beginning with `whsec_`. Stripe keeps the destination URL, event selection, and signing secret here.
5. Save a copy of the secret under the server environment variable `STRIPE_WEBHOOK_SECRET` on the host receiving those events. On **Vercel**, use **Project → Settings → Environment Variables** and select the environment serving the registered URL. On **Render**, use **Web service → Environment**. Save and redeploy.
6. After a sandbox checkout, open the destination’s **Event deliveries** in Stripe. A successful delivery shows an HTTP 2xx response from the app.

For local development, run `stripe listen --forward-to localhost:3000/api/webhooks`. Save the listener’s own `whsec_` value in the git-ignored `.env.local` as `STRIPE_WEBHOOK_SECRET` and restart the dev server. The CLI listener and the hosted destination each have their own signing secret. [Stripe webhook documentation](https://docs.stripe.com/webhooks)
