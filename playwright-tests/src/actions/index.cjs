const shop = require('../selectors/storefront.cjs');

async function resetStorefront({ page, request }) {
  await request.get('http://127.0.0.1:3211/control?mode=normal');
  await page.route('**/*', route => {
    const local = new URL(route.request().url()).hostname === '127.0.0.1';
    return local ? route.continue() : route.abort();
  });
}

async function signedIn(context,request,user='alice') {
  const data=await (await request.get(`http://127.0.0.1:3211/session-fixture?user=${user}`)).json();
  await context.addCookies([{name:'next-auth.session-token',value:data.token,url:'http://127.0.0.1:3101',httpOnly:true,sameSite:'Lax'}]);
}

function addToCart(page) {
  return shop.addToCart(page).click();
}

function openCart(page) {
  return shop.openCart(page).click();
}

module.exports = { signedIn, resetStorefront, addToCart, openCart };
