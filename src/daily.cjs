/* Optional, unprivileged Windows user task. Requires Node.js 22+.
   Uses the same snapshot parser, rules and integrity checks as the desktop app.
   It cannot start the UI, capture the screen, or send game state. */
'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const model=require('./sync.js'),seed=require('./data.js');
function io(dir,get=globalThis.fetch){
  return {
    fetch:get,
    async read(){
      return Promise.all(['live.json','daily.json'].map(async name=>{
        const file=path.join(dir,name);
        try{
          if((await fs.stat(file)).size>model.LIMIT)return '';
          return await fs.readFile(file,'utf8');
        }catch(e){if(e.code==='ENOENT')return '';throw e}
      }));
    },
    async write(text){
      const out=path.join(dir,'daily.json'),tmp=out+'.'+process.pid+'.'+Date.now()+'.tmp';
      await fs.mkdir(dir,{recursive:true});
      const fd=await fs.open(tmp,'wx');
      try{
        try{await fd.writeFile(text,'utf8');await fd.sync()}finally{await fd.close()}
        await fs.rename(tmp,out);
      }catch(e){await fs.rm(tmp,{force:true}).catch(()=>{});throw e}
    }
  };
}
async function sync(storage,force=true){
  const active=model.create(seed,storage);
  await active.read();
  return active.refresh(force);
}
if(require.main===module){
  if(!process.env.LOCALAPPDATA||!path.isAbsolute(process.env.LOCALAPPDATA)||parseInt(process.versions.node)<22){
    console.error('Prism needs Node.js 22+ and LOCALAPPDATA.');process.exitCode=2;
  }else{
    sync(io(path.join(process.env.LOCALAPPDATA,'PrismARAM'))).then(r=>{
      console.log('Prism ARAM',r.db.patch,'#'+r.db.seq,r.error||'OK',r.disk?'':'cache write failed');
      process.exitCode=!r.disk?3:r.error?1:0;
    }).catch(()=>{console.error('Prism update failed.');process.exitCode=2});
  }
}
module.exports={io,sync};
