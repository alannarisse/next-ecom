# Editing the Robot+Monkey catalog

**Edit `products.json` to collect and review product data.** It currently contains the five products exported read-only from the existing Stripe **Test mode** environment on December 8, 2026.

This is the authoring stage. The storefront still reads Stripe. Editing this JSON does **not** publish a product, change Stripe, save database records, or change the current website. The repeatable Stripe SDK importer is the next implementation step. Printful integration is deferred.

## Files

- `products.json`: editable product descriptions, images, metadata and sellable variants.
- `products.schema.json`: JSON Schema used by editor hints and the local validator.
- `products.example.json`: a valid draft template to copy from; it is not included in the actual catalog.
- `stripe-bindings.test-mode.json`: the original Stripe product/price references, source metadata and price snapshot. Keep this separate from product editing. It is a starting point for adopting existing Stripe objects without duplicating them, not a working importer.

The ID manifest is scoped to account `acct_1NiO9LD1DQk0iuW3` and the environment you identified as **Test mode**. Do not reuse those IDs in a different sandbox or live mode. Its timestamp and `source*` properties are a historical export, not live provider state. No API keys or customer/order data belong in these files.

## Check your edits

From `next-ecom`:

```bash
npm run catalog:validate
```

To check a separate draft file:

```bash
npm run catalog:validate -- content/products.example.json
```

Validation works locally without loading `.env`, contacting Stripe, or writing a database. Errors fail the command. Review notices identify unfinished fulfillment assignments or contact-for-price variants; these are not import/publish approval. Image URLs are checked for format, not downloaded or verified to exist.

## Product fields

| Field | How to edit it |
| --- | --- |
| `key` | Permanent lowercase identifier, such as `bananaphone`. Keep it stable when renaming the displayed product. New products need new unique keys. |
| `name` | Customer-facing name. |
| `description` | Exact product copy, or `null` when unknown. Do not invent measurements or materials. |
| `images` | HTTPS image URLs; the first is the lead image. Up to eight. Drafts may have none; active products need at least one. No private credentials in URLs. |
| `metadata` | String-valued custom information. The current UI recognizes lowercase `artist` and `features`. Unknown information can be omitted. |
| `status` | `draft`, `active`, or `archived`. This records intended catalog state; nothing is automatically published. Existing records retain their exported active status. Start new items as drafts. |
| `variants` | One entry for every distinct purchasable option combination. A product without size/color choices has one Standard variant. |

Original copy and image URLs were preserved. The Anna Fidler record originally used `Artist`; its local copy uses `artist` so it matches the other records. The original capitalization/value remain in the ID manifest's `sourceMetadata`. This has not modified Stripe or the current page.

## Variant fields

| Field | How to edit it |
| --- | --- |
| `sku` | Permanent unique uppercase identifier, for example `BANANAPHONE-STANDARD`. Keep it stable; never reuse an old SKU for a different item. |
| `name` | A readable label such as `Standard`, `Small / Black`, or `12 × 12 inches`. |
| `options` | `{}` for a single-option item, or named choices such as `{ "size": "Small", "color": "Black" }`. Every variant must have a distinct combination; changing only its display name is insufficient. |
| `price` | `{ "currency": "usd", "unitAmount": 2500 }` means $25.00. Amounts are whole cents, not dollars. Use `null` for a contact-for-price item. The current store supports USD; the local schema allows prices from 50 cents through Stripe's eight-digit limit. |
| `fulfillment.provider` | `unassigned` until reviewed; `manual` when you will pack/ship it yourself. We have not guessed how the existing artworks are fulfilled. Printful-specific fields/providers will be added with that integration later. |

Stock quantities, manufacturing IDs and dimensions have not been inferred. No stock-control system is implemented by this file; original artworks will need inventory decisions before real sales.

## Add a product

1. Copy the product object from `products.example.json` into the `products` array in `products.json`.
2. Give it a new stable `key` and every variant a new stable `sku`.
3. Replace the sample name and fill only verified information. Leave it `draft` while working.
4. Add separate variant entries for different size/color/format choices, each with its own SKU and options. Do not add Stripe IDs here or fabricate Printful IDs.
5. Run validation. Keep secrets out of the content and review all notices before the future importer is built/run.

Do not edit the binding manifest to force a new product to match an old Stripe ID. The future importer will preview/adopt/create records deliberately and retain historical prices. See the [catalog/import plan](../docs/catalog-and-printful-plan.md).
