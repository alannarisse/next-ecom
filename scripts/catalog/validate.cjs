// Local files only. This module never loads environment variables or calls Stripe.
const fs = require('node:fs');
const path = require('node:path');
const Ajv = require('ajv');
const addFormats = require('ajv-formats');
const schema = require('../../content/products.schema.json');
const ajv = new Ajv({ allErrors: true, strict: true });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

function validateCatalog(catalog) {
  const errors = [], warnings = [];
  if (!validateSchema(catalog)) {
    for (const error of validateSchema.errors) errors.push(`${error.instancePath || '/'} ${error.message}${error.keyword === 'additionalProperties' ? ` (${error.params.additionalProperty})` : ''}`);
    return { valid: false, errors, warnings };
  }
  const keys = new Set(), skus = new Set();
  for (const product of catalog.products) {
    if (keys.has(product.key)) errors.push(`Duplicate product key: ${product.key}`);
    keys.add(product.key);
    const combinations = new Set();
    for (const variant of product.variants) {
      if (skus.has(variant.sku)) errors.push(`Duplicate SKU: ${variant.sku}`);
      skus.add(variant.sku);
      const options = Object.entries(variant.options).map(([key, value]) => [key.trim().toLowerCase(), value.trim().toLowerCase()]).sort(([a], [b]) => a.localeCompare(b));
      if (new Set(options.map(([key]) => key)).size !== options.length) errors.push(`${variant.sku}: option names differ only by capitalization or spaces`);
      const combination = JSON.stringify(options);
      if (combinations.has(combination)) errors.push(`${product.key}: duplicate option combination; give each variant distinct options`);
      combinations.add(combination);
      if (variant.fulfillment.provider === 'unassigned') warnings.push(`${variant.sku}: fulfillment is unassigned; review before a future publish/import`);
      if (variant.price === null) warnings.push(`${variant.sku}: contact-for-price item; not directly purchasable`);
    }
    for (const image of product.images) {
      try {
        const url = new URL(image);
        if (!url.hostname || url.username || url.password) errors.push(`${product.key}: images must be HTTPS URLs without credentials`);
      } catch { errors.push(`${product.key}: invalid image URL`); }
    }
  }
  return { valid: errors.length === 0, errors, warnings, productCount: catalog.products.length, variantCount: skus.size };
}
function main() {
  const filename = path.resolve(process.argv[2] || path.join(__dirname, '../../content/products.json'));
  let catalog;
  try { catalog = JSON.parse(fs.readFileSync(filename, 'utf8')); }
  catch { console.error('Cannot read valid JSON from the catalog file. Check its path, quotes, commas and brackets.'); process.exitCode = 1; return; }
  const result = validateCatalog(catalog);
  for (const error of result.errors) console.error(`ERROR: ${error}`);
  for (const warning of result.warnings) console.warn(`REVIEW: ${warning}`);
  if (result.valid) console.log(`Valid catalog: ${result.productCount} products, ${result.variantCount} variants. Local validation only; no Stripe or database changes.`);
  else process.exitCode = 1;
}
module.exports = { validateCatalog };
if (require.main === module) main();
