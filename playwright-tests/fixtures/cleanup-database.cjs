const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const descriptor = path.resolve(__dirname, '../.runtime/next-ecom-db.json');
function cleanup() {
  if (!fs.existsSync(descriptor)) return;
  const { directory } = JSON.parse(fs.readFileSync(descriptor,'utf8'));
  if (!/^\/private\/tmp\/next-ecom-auth-[A-Za-z0-9]+$/.test(directory)) throw new Error('Unexpected test database path');
  const data=path.join(directory,'data');
  if (fs.existsSync(path.join(data,'postmaster.pid'))) {
    execFileSync('pg_ctl',['-D',data,'-m','immediate','-w','stop'],{stdio:'pipe'});
  }
  fs.rmSync(directory,{recursive:true,force:true});
  fs.rmSync(descriptor,{force:true});
}
module.exports=cleanup;
