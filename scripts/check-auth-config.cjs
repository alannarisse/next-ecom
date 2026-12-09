// Configuration presence only: no network/database calls, no secret values printed.
require('@next/env').loadEnvConfig(process.cwd());
const required=['GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','NEXTAUTH_SECRET','DATABASE_URL'];
let missing=false;
for(const name of required) {
  const value=process.env[name];
  const ready=Boolean(value && !/^(YOUR_|REPLACE_|\[)/i.test(value));
  console.log(`${name}: ${ready?'set':'missing or placeholder'}`);
  if(!ready) missing=true;
}
try {
  const url=new URL(process.env.NEXTAUTH_URL);
  if(!['http:','https:'].includes(url.protocol) || url.username || url.password || url.pathname!=='/' || url.search || url.hash) throw new Error();
  console.log(`Google callback to register: ${url.origin}/api/auth/callback/google`);
  console.log('Use the exact same host and port in the browser.');
} catch { console.log('NEXTAUTH_URL: set the canonical origin, for example http://localhost:3000');missing=true; }
console.log('Stripe keys are not required to sign in. This check does not verify Google credentials or database connectivity.');
process.exitCode=missing?1:0;
