const { addToCart, openCart } = require('../src/actions/index.cjs');
const shop = require('../src/selectors/storefront.cjs');
// Explicit local smoke check: reads the configured test catalog; never checks out.
const { chromium } = require('@playwright/test');
const fs = require('node:fs/promises');
const path = require('node:path');
(async()=>{
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage();
    await page.route('**/*',route=>['localhost','127.0.0.1'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
    await page.goto('http://127.0.0.1:3000/');
    const products=shop.productLinks(page);
    await products.first().waitFor();
    const count=await products.count();
    await products.first().click();
    await addToCart(page);
    await openCart(page);
    await page.getByText(/^Total: \$/).waitFor();
    await fs.mkdir(path.resolve(__dirname, '../../test-results/local-smoke'), {recursive:true});
    await page.screenshot({path:path.join(__dirname,'../../test-results/local-smoke/local-cart.png')});
    const result={passed:true,productCount:count,cartTotal:await page.getByText(/^Total: \$/).textContent(),scope:'Local app with configured Stripe test catalog; new temporary browser context; no checkout or order writes'};
    await fs.writeFile(path.join(__dirname,'../../test-results/local-smoke/local-smoke.json'),JSON.stringify(result,null,2));console.log(result);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
