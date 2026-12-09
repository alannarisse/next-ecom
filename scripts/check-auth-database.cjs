// Read-only diagnostics. Never print errors verbatim: they may include a database URL.
function classify(error) {
  const message=String(error?.message||'');
  const rawCode=error?.code || error?.errorCode;
  const code=/^P\d{4}$/.test(String(rawCode))?rawCode:null;
  const category=/Can't reach database server|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/.test(message) || code==='P1001'
    ? 'database-unreachable'
    : code==='P1000' || /Authentication failed/.test(message) ? 'database-authentication-failed'
    : ['P2021','P2022'].includes(code) || /does not exist/.test(message) ? 'database-schema-mismatch'
    : 'database-error';
  return {category,code};
}
async function checkDatabase(prisma) {
  let stage='connection';
  try {
    await prisma.$connect();
    stage='account-lookup';
    await prisma.account.findUnique({
      where:{provider_providerAccountId:{provider:'google',providerAccountId:'__auth_readonly_diagnostic__'}},include:{user:true},
    });
    stage='session-lookup';
    await prisma.session.findUnique({where:{sessionToken:'__auth_readonly_diagnostic__'},include:{user:true}});
    return {ok:true,stage:'complete',message:'Database connection and Google account/session lookup schema are available. No records were changed.'};
  } catch(error) {return {ok:false,stage,...classify(error)};}
  finally {await prisma.$disconnect();}
}
async function main() {
  require('@next/env').loadEnvConfig(process.cwd());
  const {PrismaClient}=require('@prisma/client');
  const {writeFile}=require('node:fs/promises');
  let url;
  try {
    url=new URL(process.env.DATABASE_URL);
    if(!['postgres:','postgresql:'].includes(url.protocol)) throw new Error();
    url.searchParams.set('connect_timeout','5');
    url.searchParams.set('pool_timeout','5');
  } catch {console.log('DATABASE_URL is missing or invalid.');process.exitCode=1;return;}
  const result=await checkDatabase(new PrismaClient({datasources:{db:{url:url.href}},log:[]}));
  console.log(JSON.stringify(result,null,2));
  if(!result.ok) {
    console.log(result.category==='database-unreachable'
      ? 'Check that the Railway PostgreSQL service is running and DATABASE_URL uses its current public connection details for local development.'
      : 'Review database credentials/schema before retrying Google sign-in. Do not reset or migrate the database blindly.');
    process.exitCode=1;
  }
  const reportIndex=process.argv.indexOf('--report');
  if(reportIndex!==-1 && process.argv[reportIndex+1]) await writeFile(process.argv[reportIndex+1],JSON.stringify(result,null,2)+'\n');
}
module.exports={classify,checkDatabase};
if(require.main===module) main().catch(()=>{console.error('Database diagnostic failed. No credentials were printed.');process.exitCode=1;});
