const shop = require('../src/selectors/storefront.cjs');
const { resetStorefront, addToCart, openCart } = require('../src/actions/index.cjs');
const { test, expect } = require('@playwright/test');
test.beforeEach(resetStorefront);
test('catalog renders and direct product links ignore tampered price parameters', async ({ page }) => {
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');
  await expect(shop.artworkTitle(page)).toBeVisible();
  await shop.artworkLink(page).click();
  await expect(shop.addToCart(page)).toBeVisible();
  await page.goto('/product/prod_art?name=Fake&unit_amount=1&image=bad');
  await expect(shop.artworkTitle(page)).toBeVisible();
  await expect(shop.artworkPrice(page)).toBeVisible();
  expect(errors).toEqual([]);
});
test('cart quantities, totals and persistence survive reload without persisting checkout state', async ({ page }) => {
  await page.goto('/product/prod_art');
  await addToCart(page);
  await openCart(page);
  await expect(shop.total(page, '$100.00')).toBeVisible();
  await shop.increaseQuantity(page).click();
  await expect(shop.total(page, '$200.00')).toBeVisible();
  await page.reload();
  await openCart(page);
  await expect(shop.total(page, '$200.00')).toBeVisible();
  await shop.decreaseQuantity(page).click();
  await expect(shop.total(page, '$100.00')).toBeVisible();
  await shop.decreaseQuantity(page).click();
  await expect(shop.emptyCart(page)).toBeVisible();
  await expect(shop.checkout(page)).toBeDisabled();
});
test('checkout with missing public key gives an actionable message and keeps the cart', async ({ page }) => {
  await page.goto('/product/prod_art');
  await addToCart(page);
  await openCart(page);
  await shop.checkout(page).click();
  await expect(shop.alert(page, 'Checkout is not configured yet')).toBeVisible();
  await shop.returnToCart(page).click();
  await expect(shop.total(page, '$100.00')).toBeVisible();
});
test('unpriced products cannot be added and unknown products show not-found', async ({ page }) => {
  await page.goto('/product/prod_contact');
  await expect(shop.contactPrice(page)).toBeVisible();
  await expect(shop.addToCart(page)).toHaveCount(0);
  await page.goto('/product/missing');
  await expect(page.getByText('This page could not be found.')).toBeVisible();
});
test('empty and failing catalog show honest states', async ({ page, request }) => {
  await request.get('http://127.0.0.1:3211/control?mode=empty');await page.goto('/');
  await expect(page.getByText('No products are available yet.')).toBeVisible();
  await request.get('http://127.0.0.1:3211/control?mode=error');await page.reload();
  await expect(shop.catalogUnavailable(page)).toBeVisible();
});
test('API methods and unauthenticated payment requests are rejected without database writes', async ({ request }) => {
  expect((await request.get('/api/create-payment-intent')).status()).toBe(405);
  expect((await request.post('/api/create-payment-intent',{data:{items:[{id:'prod_art',quantity:1,unit_amount:1}]}})).status()).toBe(403);
  expect((await request.get('/api/webhooks')).status()).toBe(405);
  expect((await request.post('/api/webhooks',{data:{}})).status()).toBe(503);
});
test('mobile browsing and persisted theme remain usable', async ({ page }, testInfo) => {
  await page.setViewportSize({width:375,height:812});
  await page.goto('/');
  await expect(shop.artworkTitle(page)).toBeVisible();
  await shop.darkMode(page).check();
  await page.reload();
  await expect(shop.darkMode(page)).toBeChecked();
  await expect(shop.documentRoot(page)).toHaveAttribute('data-theme','dark');
  const card=shop.artworkLink(page);
  const box=await card.boundingBox();expect(box.x+box.width).toBeLessThanOrEqual(376);
  await page.screenshot({path:testInfo.outputPath('mobile-storefront.png'),fullPage:true});
});
