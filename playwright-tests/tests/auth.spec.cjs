const shop = require('../src/selectors/storefront.cjs');
const { signedIn, resetStorefront, addToCart, openCart } = require('../src/actions/index.cjs');
const { test, expect } = require('@playwright/test');
const origin='http://127.0.0.1:3101';
test.beforeEach(resetStorefront);
test('guest links preserve the product destination and protected orders require sign-in',async({page})=>{
  await page.goto('/product/prod_art');
  await shop.signIn(page).click();
  await expect(page).toHaveURL(/\/signin\?callbackUrl=%2Fproduct%2Fprod_art/);
  await expect(shop.googleSignIn(page)).toBeEnabled();
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/signin\?callbackUrl=%2Fdashboard/);
  await expect(shop.alert(page, 'Please sign in to view your orders.')).toBeVisible();
  await expect(shop.orders(page)).toHaveCount(0);
  await expect(page.getByText('alice-order')).toHaveCount(0);
});
test('Google launch uses NextAuth CSRF and shows recoverable cancellation with cart intact',async({page})=>{
  await page.goto('/product/prod_art');
  await addToCart(page);
  await shop.signIn(page).click();
  let requestBody;
  // Simulate the OAuth boundary only: no requests reach Google or create an account.
  await page.route('**/api/auth/signin/google*',async route=>{
    requestBody=new URLSearchParams(route.request().postData());
    await route.fulfill({json:{url:origin+'/signin?error=AccessDenied&callbackUrl=%2Fproduct%2Fprod_art'}});
  });
  await shop.googleSignIn(page).click();
  await expect(shop.alert(page, 'cancelled')).toBeVisible();
  expect(requestBody.get('csrfToken')).toBeTruthy();
  expect(requestBody.get('callbackUrl')).toBe('/product/prod_art');
  await openCart(page);
  await expect(shop.total(page, '$100.00')).toBeVisible();
});
test('connection failure is readable and can be retried',async({page})=>{
  await page.goto('/signin');
  await page.route('**/api/auth/signin/google*',route=>route.abort());
  await shop.googleSignIn(page).click();
  await expect(shop.alert(page, 'Check your connection')).toBeVisible();
  await expect(shop.googleSignIn(page)).toBeEnabled();
});
test('error codes never echo arbitrary provider text',async({page})=>{
  await page.goto('/signin?error=OAuthAccountNotLinked');
  await expect(shop.mainAlert(page)).toContainText('original account');
  await page.goto('/signin?error=SECRET_DATABASE_DETAILS');
  await expect(shop.mainAlert(page)).toHaveText('Sign-in could not be completed. Please try again.');
});
test('valid database sessions show only their owners orders and skip repeated sign-in',async({page,context,request})=>{
  await signedIn(context,request);
  await page.goto('/dashboard');
  await expect(shop.order(page, 'alice-order')).toBeVisible();
  await expect(shop.order(page, 'bob-order')).toHaveCount(0);
  await page.goto('/signin?callbackUrl=%2Fdashboard');
  await expect(page).toHaveURL(origin+'/dashboard');
  await shop.accountMenu(page).focus();
  await page.keyboard.press('Enter');
  await expect(shop.orders(page)).toBeVisible();
  const session=await (await page.request.get('/api/auth/session')).json();
  expect(Object.keys(session.user).sort()).toEqual(['email','id','image','name']);
  expect(session.user.id).toBe('user-a');
});
test('different account cannot read the first accounts orders',async({page,context,request})=>{
  await signedIn(context,request,'bob');await page.goto('/dashboard');
  await expect(shop.order(page, 'bob-order')).toBeVisible();
  await expect(shop.order(page, 'alice-order')).toHaveCount(0);
});
test('signed-in return URLs cannot escape the app or loop through auth',async({page,context,request})=>{
  await signedIn(context,request);
  for(const target of ['https://example.test/steal','//example.test','/api/auth/signout','/signin','/%2f%2fexample.test','/\\example.test']) {
    await page.goto('/signin?callbackUrl='+encodeURIComponent(target));
    await expect(page).toHaveURL(origin+'/');
  }
});
test('sign out removes the database session, keeps the cart, and protects back navigation',async({page,context,request})=>{
  await signedIn(context,request);
  await page.goto('/product/prod_art');await addToCart(page);
  await page.goto('/dashboard');
  await shop.accountMenu(page).click();
  await shop.signOut(page).click();
  await expect(page).toHaveURL(origin+'/');
  await expect(shop.signIn(page)).toBeVisible();
  expect((await (await request.get('http://127.0.0.1:3211/session-exists')).json()).exists).toBe(false);
  await openCart(page);
  await expect(shop.total(page, '$100.00')).toBeVisible();
  await page.goBack();
  await expect(shop.order(page, 'alice-order')).toHaveCount(0);
  await page.goto('/dashboard');await expect(page).toHaveURL(/\/signin/);
});
test('expired and forged session cookies cannot open order history',async({page,context})=>{
  for(const token of ['expired-fixture-token','made-up-token']) {
    await context.addCookies([{name:'next-auth.session-token',value:token,url:origin,httpOnly:true,sameSite:'Lax'}]);
    await page.goto('/dashboard');await expect(page).toHaveURL(/\/signin/);
    await expect(shop.order(page, 'alice-order')).toHaveCount(0);
  }
});
test('session expiry while viewing orders hides private content and returns to sign-in',async({page,context,request})=>{
  await signedIn(context,request);await page.goto('/dashboard');
  await expect(shop.order(page, 'alice-order')).toBeVisible();
  await request.get('http://127.0.0.1:3211/expire-session');
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await expect(page).toHaveURL(/\/signin/);
  await expect(shop.order(page, 'alice-order')).toHaveCount(0);
});
test('sign-out network errors keep a recoverable account control',async({page,context,request})=>{
  await signedIn(context,request);await page.goto('/');
  await page.route('**/api/auth/signout',route=>route.abort());
  await shop.accountMenu(page).click();
  await shop.signOut(page).click();
  await expect(shop.alert(page, 'Sign out could not be completed')).toBeVisible();
  await expect(shop.signOut(page)).toBeEnabled();
});
test('orders database error shows retry UI without leaking technical details',async({page,context,request})=>{
  await signedIn(context,request);
  await request.get('http://127.0.0.1:3211/orders-unavailable');
  try {
    await page.goto('/dashboard');
    await expect(shop.alert(page, 'Your orders could not be loaded')).toBeVisible();
    await expect(shop.retry(page)).toBeVisible();
    await expect(page.getByText('UnavailableOrder')).toHaveCount(0);
  } finally {await request.get('http://127.0.0.1:3211/orders-available');}
});
test('mobile sign-in has a keyboard-operable Google control',async({page},testInfo)=>{
  await page.setViewportSize({width:375,height:812});await page.goto('/signin');
  const google=shop.googleSignIn(page);
  await google.focus();await expect(google).toBeFocused();
  const box=await google.boundingBox();expect(box.x+box.width).toBeLessThanOrEqual(375);
  await page.screenshot({path:testInfo.outputPath('signin-mobile.png'),fullPage:true});
});

test('OAuth retry preserves a safe destination stored by NextAuth',async({page,context})=>{
  await context.addCookies([{name:'next-auth.callback-url',value:origin+'/product/prod_art',url:origin}]);
  await page.goto('/signin?error=OAuthCallback');
  await expect(shop.continueBrowsing(page)).toHaveAttribute('href','/product/prod_art');
  await context.addCookies([{name:'next-auth.callback-url',value:'https://example.test/outside',url:origin}]);
  await page.reload();
  await expect(shop.continueBrowsing(page)).toHaveAttribute('href','/');
});
