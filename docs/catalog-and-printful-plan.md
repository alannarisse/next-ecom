# Robot+Monkey catalog and Printful integration plan

Researched December 8, 2026. This is a proposed design, not an implemented integration. No Stripe/Printful/Big Cartel account calls, catalog writes, database migrations, orders, or fulfillment requests were made for this investigation.

## Recommendation

Build a repeatable catalog importer before adding fulfillment. Maintain reviewed retail content with stable product keys and variant SKUs. Keep editable merchandising data separate from provider IDs and order-history snapshots.

| Responsibility | Proposed owner |
| --- | --- |
| Product copy, images, artist, categories, variant options, retail price | Reviewed local catalog initially; admin editing can follow later |
| Printing choices, production-ready artwork, manufacturing variants | Printful |
| Chargeable product/price records | Stripe, populated by the catalog importer |
| Provider bindings, order snapshots, addresses, fulfillment attempts and tracking | Application PostgreSQL |
| One-off artwork stock and owner-packed shipping | Application/manual fulfillment workflow |

Treat `manual` and `printful` as explicit fulfillment types. An original sculpture should never become a Printful order merely because it is in the same basket as a printed shirt.

## Current project gaps

`util/catalog.ts` lists Stripe products and chooses one default/fallback one-time USD price per product. The detail page and cart identify only the Stripe product, so two sizes of the same shirt cannot currently be ordered distinctly. `pages/api/create-payment-intent.ts` snapshots product text and quantity, but not a durable SKU, provider variant binding, shipping address or shipping quote. The existing Prisma `Product` model acts as an order snapshot; do not repurpose it destructively as the new master catalog.

The Stripe webhook currently marks matching orders `complete` on payment success. Payment completion must become separate from fulfillment completion. Neither browser payment success nor the legacy `charge.succeeded` event should independently start another fulfillment job.

## Catalog and Stripe seed design

Proposed files: `content/products.json` for reviewed product/variant content, `scripts/catalog/` for validation/export/plan/apply tooling. These do not exist as working commands yet.

Use one retail product group per design/style, with stable variant SKUs for each sellable option combination. Preserve current single-option artworks as one-variant products. Link every variant to its exact Stripe Price and selected Printful store/variant binding. Add size/color/format selectors and carry the variant identity through the cart, server validation and order snapshot; never select the first Stripe price as a substitute for the customer's choice.

The importer should:

1. Export and reconcile existing Stripe products before assigning local stable keys. Adopt reviewed existing records instead of duplicating the five artworks. Avoid changing their current public product URLs.
2. Validate keys/SKUs, integer money amounts, currency, required images, fulfillment type and provider mapping completeness. Mark incomplete fulfillment mappings unavailable for purchase.
3. Offer a read-only plan: destination environment, create/reuse/update/conflict counts, and exact intended changes. Refuse live writes by default.
4. Use durable provider bindings and stable metadata/lookup keys for reruns. Do not depend only on product names, short-lived request idempotency, or Stripe Search indexing. Abort conflicting matches and record each successful provider operation so a partial import can resume.
5. Treat price changes as new price versions, while preserving historical order references. Retire old prices deliberately after selecting the replacement; do not silently archive unrelated records.
6. Scope mappings by the explicitly selected Stripe environment and Printful store. Test-key prefixes alone do not identify a particular sandbox. Keep all secret keys outside catalog JSON and source control.
7. Run a second import in fixtures and prove no duplicate products/prices. Include interrupted imports, conflicting matches and dashboard edits in tests.

Stripe documents replacement prices and retry behavior in [product/price management](https://docs.stripe.com/products-prices/manage-prices#create-a-price) and [idempotent requests](https://docs.stripe.com/api/idempotent_requests). Its request keys may be pruned after 24 hours, so our long-term rerun identity must live in catalog bindings.

## Bring over the Big Cartel merchandise

I recommend a separate **Manual order / API store** under the existing Printful account for Robot+Monkey, while Big Cartel keeps serving existing orders. Printful documents that custom-store type [here](https://help.printful.com/hc/en-us/articles/50262225690257-How-do-I-create-and-use-a-manual-order-API-store).

First perform a read-only inventory of the existing connected store: product names, options, SKUs, variants, print-file assignments, placements, mockups and retail prices. Do not copy customer/order data into a public seed file. The existing store is a migration source, not a target to overwrite.

Printful describes a template-based cross-store route, but explicitly excludes Big Cartel from its usual duplicate feature. Therefore, verify template availability and reproduce one design before planning a bulk transfer. Do not assume a one-click copy or portable store-specific IDs. [Printful copying guidance](https://help.printful.com/hc/en-us/articles/50263450185873-Can-I-copy-my-products).

Reconcile each new binding against the original size, color, placement and artwork. Retain the Big Cartel store and mappings until open orders are fulfilled and the new checkout has passed a reviewed cutover. Import old order history only as a separate, explicit migration if wanted; never submit old paid orders for fulfillment again.

## Printful access and API version decision

Use a server-only private token for this single-merchant integration, initially read-only for the inventory. Keep the target store explicit. Proposed secret names: `PRINTFUL_API_TOKEN`, `PRINTFUL_STORE_ID`; never expose them as `NEXT_PUBLIC_*` variables.

The v1 Products API targets Manual/API stores and represents designs as Sync Products/Variants. V2 remains open beta and does not yet provide all sync-product/template management. Do not implement a blanket `/v2` prefix replacement. [v1 reference](https://developers.printful.com/docs/#tag/Products-API), [v2 reference](https://developers.printful.com/docs/v2-beta/), [v2 status](https://help.printful.com/hc/en-us/articles/50262214313873-What-should-I-know-about-Printful-s-API-v2).

For the first proof of concept, evaluate v1 synced-variant ordering to reuse predesigned products. Prefer signed webhook handling where supported; v2 webhooks have signing, but cross-version delivery/IDs must be demonstrated before combining them with v1 orders. If using v1 notifications, treat them as hints and retrieve authoritative order data with authenticated API calls before changing local fulfillment state. The final endpoint matrix remains a proof-of-concept decision.

## Paid-order fulfillment design

Proposed sequence:

1. Customer selects an exact variant; server resolves its active price and manufacturing binding.
2. Collect and validate the shipping address. Calculate the customer's shipping charge, including separate manual/Printful fulfillment groups. Persist quote identity/expiry, selected shipping method and totals before payment. Decide launch regions and retail tax handling separately.
3. Store an immutable order snapshot: SKU/options, quantities, retail amounts, shipping recipient, provider bindings and design version. Use integer minor-unit amounts for new monetary fields; plan any conversion of existing Float fields with a tested migration.
4. Verify Stripe's signed payment-success webhook. In one database transaction, record payment state and a unique fulfillment job/outbox entry. Return promptly; a separate worker performs provider calls.
5. Send only Printful lines to the intended Printful store, using a stable external order reference. Persist the Printful response before proceeding. After an ambiguous timeout, look up/reconcile before recreating or confirming an order; external IDs alone are not a complete application-level retry strategy.
6. Initially create drafts for manual review. Confirmation is a distinct deliberate step. Printful charges on confirmation; Stripe sandbox activity must never enable live confirmation. [Order lifecycle](https://developers.printful.com/docs/#tag/Orders-API).
7. Record fulfillment status separately: queued, draft, awaiting approval, submitted, on hold, partially shipped, shipped, canceled or failed. Store package-level tracking because one order may have several shipments.
8. Process verified/reconciled provider notifications idempotently; do not let delayed events regress a shipped order. Retain attempt history and show actionable errors to the operator.

Customer payment and the merchant's Printful costs are separate transactions; refunds also need separate handling. Retail pricing should account for production, shipping, applicable tax and processing fees. [Printful payment explanation](https://help.printful.com/hc/en-us/articles/50262145635601-How-do-I-accept-payments-for-my-orders).

## Delivery milestones

1. **Inventory and schema:** read-only catalog export, reviewed JSON shape, expected counts and migration map. No account changes.
2. **Repeatable Stripe importer:** plan/apply separation, environment guard, record adoption and fixture tests.
3. **One Printful design:** verified store/variant bindings, selectors and read-only availability/shipping integration.
4. **Draft-only ordering:** durable order jobs, deduplication, timeout reconciliation and manual review. Test the Printful adapter entirely with fixtures first; approve any real draft writes separately.
5. **Controlled fulfillment and cutover:** one explicitly approved real sample, payment/fulfillment verification, then gradual migration from Big Cartel. Do not disconnect the existing store early.

Browser tests belong in `playwright-tests/tests/`; the runner writes results under `test-results/` and `reports/`. Include mixed baskets, repeated Stripe events, provider timeouts, rate limiting, unavailable variants, stale quotes, split shipments, cancellation and refunds. No confirmed Printful orders should be created by an automated sandbox test.

## Information needed before inventory/import implementation

The Big Cartel storefront URL; a list of which items are Printful vs owner-fulfilled; representative product types/options; access to a Printful read-only token stored privately; and a decision on initial shipping destinations. No Printful credentials or account-specific product mappings were inspected in this research.
