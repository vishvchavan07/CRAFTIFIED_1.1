'use strict';
const fs=require('node:fs'),path=require('node:path');
const {DatabaseSync,backup}=require('node:sqlite');
require('dotenv').config({path:path.resolve(__dirname,'../backend/.env')});
async function run(){
  process.umask(0o077);
  const source=path.join(process.env.KALAA_DATA_DIR||path.resolve(__dirname,'../backend/data'),'kalaakart.sqlite');
  const db=new DatabaseSync(source,{readOnly:true});
  const dir=fs.mkdtempSync(path.join(process.argv[2]||require('node:os').homedir(),'craftified-backup-'));
  const file=path.join(dir,'snapshot.sqlite');
  try{await backup(db,file);}finally{db.close();}
  const copy=new DatabaseSync(file,{readOnly:true});
  try{
    if(copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Backup integrity check failed');
    console.log('Verified',file,copy.prepare('SELECT count(*) AS records FROM records').get());
  }finally{copy.close();}
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
