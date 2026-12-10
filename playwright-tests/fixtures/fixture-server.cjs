// Local-only fake Stripe and Next dev server. No real credentials or database writes.
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { startDatabase } = require('./test-database.cjs');
const database = startDatabase();
const root = path.resolve(__dirname, '../..');
let mode = 'normal';
const appEnvironment = {...process.env,
  SHOP_TEST_MODE:'1', STRIPE_MOCK_PORT:'3211', STRIPE_SECRET_KEY:'sk_test_local_fixture',
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:'', STRIPE_WEBHOOK_SECRET:'',
  NEXTAUTH_URL:'http://127.0.0.1:3101', NEXTAUTH_SECRET:'local-fixture-secret-not-a-real-account',
  DATABASE_URL:database.url, GOOGLE_CLIENT_ID:'fixture', GOOGLE_CLIENT_SECRET:'fixture',
};
try {
  execFileSync(process.execPath,[path.join(root,'node_modules/prisma/build/index.js'),'db','push','--skip-generate','--schema',path.join(root,'prisma/schema.prisma')],{cwd:root,env:appEnvironment,stdio:'pipe'});
  database.sql(`
    INSERT INTO users (id,name,email,"updatedAt") VALUES ('user-a','Fixture Alice','alice@example.test',now()),('user-b','Fixture Bob','bob@example.test',now());
    INSERT INTO sessions (id,user_id,session_token,expires,"updatedAt") VALUES
      ('session-a','user-a','${database.tokenA}',now()+interval '1 day',now()),
      ('session-b','user-b','${database.tokenB}',now()+interval '1 day',now()),
      ('expired-session','user-a','expired-fixture-token',now()-interval '1 day',now());
    INSERT INTO "Order" (id,"userId",amount,currency,status) VALUES
      ('alice-order','user-a',10000,'usd','complete'),('bob-order','user-b',7500,'usd','complete');
  `);
} catch(error) { database.stop(); throw new Error('Failed to prepare isolated authentication fixture database.'); }

const products = [
  { id: 'prod_art', name: 'Fixture Artwork', description: 'Local test artwork', price: 10000 },
  { id: 'prod_object', name: 'Fixture Object', description: 'Local test object', price: 7500 },
  { id: 'prod_contact', name: 'Fixture Commission', description: 'Ask for a price', price: null },
];
const toProduct = p => ({ id:p.id, object:'product', active:true, name:p.name, description:p.description, images:['/basket-icon.png'], metadata:{artist:'Fixture Artist',features:'Local fixtures only'}, default_price:`price_${p.id}` });
const mock = http.createServer((req,res) => {
  const url = new URL(req.url, 'http://localhost');
  const send = (status,data) => { res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data)); };
  if(url.pathname==='/session-fixture') {
    if (url.searchParams.get('user')==='alice') {
      database.sql(`INSERT INTO sessions (id,user_id,session_token,expires,"updatedAt") VALUES ('session-a','user-a','${database.tokenA}',now()+interval '1 day',now()) ON CONFLICT (id) DO UPDATE SET expires=now()+interval '1 day';`);
      return send(200,{token:database.tokenA});
    }
    return send(200,{token:database.tokenB});
  }
  if(url.pathname==='/expire-session') { database.sql(`UPDATE sessions SET expires=now()-interval '1 day' WHERE id='session-a';`); return send(200,{expired:true}); }
  if(url.pathname==='/session-exists') return send(200,{exists:database.sql(`SELECT count(*) FROM sessions WHERE id='session-a'`).trim()==='1'});
  if(url.pathname==='/orders-unavailable') { database.sql('ALTER TABLE "Order" RENAME TO "UnavailableOrder"'); return send(200,{ok:true}); }
  if(url.pathname==='/orders-available') { database.sql('ALTER TABLE "UnavailableOrder" RENAME TO "Order"'); return send(200,{ok:true}); }
  if(url.pathname==='/control') {mode=url.searchParams.get('mode')||'normal';return send(200,{mode});}
  if(mode==='error') return send(401,{error:{message:'Fixture unavailable',type:'invalid_request_error'}});
  if(url.pathname==='/v1/products') return send(200,{object:'list',data:mode==='empty'?[]:products.map(toProduct),has_more:false,url:'/v1/products'});
  if(url.pathname.startsWith('/v1/products/')) {
    const product=products.find(p=>p.id===url.pathname.split('/').pop());
    return product?send(200,toProduct(product)):send(404,{error:{message:'No such product',type:'invalid_request_error',code:'resource_missing'}});
  }
  if(url.pathname==='/v1/prices') {
    const p=products.find(p=>p.id===url.searchParams.get('product'));
    return send(200,{object:'list',has_more:false,data:p && p.price!==null?[{id:`price_${p.id}`,object:'price',active:true,currency:'usd',unit_amount:p.price,type:'one_time',product:p.id}]:[]});
  }
  // Fail if a test ever attempts a payment/customer write.
  send(500,{error:{message:'Unexpected fixture endpoint',type:'api_error'}});
});
let app;
mock.listen(3211,'127.0.0.1',()=>{
  app=spawn(process.execPath,[path.join(root,'node_modules/next/dist/bin/next'),'dev','--hostname','127.0.0.1','--port','3101'],{cwd:root,stdio:'inherit',env:appEnvironment});
  app.on('exit',code=>{mock.close();database.stop();process.exit(code??1)});
});
function stop(){app?.kill('SIGTERM');mock.close();database.stop();}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
