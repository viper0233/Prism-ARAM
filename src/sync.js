/* Shared data-only updater for Edge and the optional user scheduled task.
   Neither a manifest nor a file can supply executable code or a URL. */
const PrismSync=(()=>{
 'use strict';
 const LIMIT=16*1024*1024, RETRY=30*60*1000, MAX_MANIFEST=192*1024;
 const required=['meta','heroes','augments','hero_augments'];
 const roots=['https://raw.githubusercontent.com/czgreat/aramhex-data/','https://cdn.jsdelivr.net/gh/czgreat/aramhex-data@'];
 const day=t=>new Date(t+8*3600000).toISOString().slice(0,10);
 const iso=t=>new Date(t+8*3600000).toISOString().slice(0,16).replace('T',' ');
 const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
 const int=(n,lo=0,hi=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
 const fail=code=>{throw new Error(code)};
 function guard(ok,err='invalid'){if(!ok)fail(err)}
 function id(k){guard(typeof k==='string'&&/^[1-9]\d{0,7}$/.test(k));return +k}
 function label(x,empty=false){
   guard(typeof x==='string'&&x.length<=30&&(empty||x.trim().length>0)&&!/[<>&"'\\\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/.test(x));
   return x;
 }
 function stat(v,max){
   guard(plain(v)&&int(v.games,1,max)&&int(v.wins,0,v.games));
   return [v.games,v.wins];
 }
 function map(obj,maxsize){
   guard(plain(obj));
   const e=Object.entries(obj);guard(e.length<=maxsize);for(const [k] of e)id(k);return e;
 }
 function list(x,max){guard(Array.isArray(x)&&x.length<=max);return x}
 function json(s){try{return JSON.parse(s)}catch{fail('invalid')}}
 const patch=x=>x.split('.').reduce((n,v)=>n*1000+Number(v),0);
 function check(m){
   guard(plain(m)&&m.schema_version===1&&m.mode==='normal'&&int(m.seq,1,1e8)&&int(m.matches,1,1e11),'schema');
   guard(typeof m.patch==='string'&&/^[1-9]\d{0,2}\.\d{1,3}$/.test(m.patch)&&m.path==='patches/'+m.patch+'/normal','schema');
   guard(typeof m.snapshot_at==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:\+08:00|Z)$/.test(m.snapshot_at)&&Number.isFinite(Date.parse(m.snapshot_at)),'schema');
   guard(plain(m.files),'schema');
   const parts=required.slice();
   if(m.files['item_metadata.json']){
     parts.push('item_metadata');
     for(let key of ['core_builds','hero_augment_items'])if(m.files[key+'.json'])parts.push(key);
   }
   let total=0;
   for(let key of parts){
     const f=m.files[key+'.json'];
     guard(plain(f)&&int(f.size,2,9*1024*1024)&&typeof f.sha256==='string'&&/^[a-f0-9]{64}$/.test(f.sha256),'schema');
     total+=f.size;
   }
   guard(total<=11*1024*1024,'size');
   return parts;
 }
 function compare(m,base){
   const d=patch(m.patch)-patch(base.patch);
   guard(d>=0&&m.seq>=base.seq&&Date.parse(m.snapshot_at)>=Date.parse(base.snapshot_at),'stale');
   if(m.seq===base.seq)guard(m.patch===base.patch&&m.snapshot_at===base.snapshot_at&&m.matches===base.matches,'stale');
   return m.seq-base.seq;
 }
 function build(seed,m,{meta,heroes,augments,hero_augments,item_metadata={},core_builds={},hero_augment_items={}}){
   guard(plain(meta)&&meta.schema_version===1&&meta.mode==='normal'&&meta.patch===m.patch&&meta.snapshot_at===m.snapshot_at&&meta.matches?.valid===m.matches&&meta.license==='CC BY-NC 4.0','schema');
   const h={},a={},s={},i={},t={},b={},f={};
   let games=0,wins=0,count=0;
   for(let [k,v] of map(heroes,600)){
     const [n,w]=stat(v,m.matches),old=seed.h[k],same=old?.[0]===v.name;
     h[k]=[label(v.name),label(v.title,true),same?old[2]:'',same?old[3]:'',n,w];
     games+=n;wins+=w;s[k]={};b[k]=[];f[k]=[];
   }
   guard(Object.keys(h).length>=100&&Object.keys(h).length===meta.heroes&&games===10*m.matches&&wins===5*m.matches);
   for(let [k,v] of map(augments,1200)){
     guard(plain(v)&&['silver','gold','prismatic'].includes(v.rarity));
     a[k]=[label(v.name),v.rarity[0],seed.a[k]?.[0]===v.name?seed.a[k][2]:''];
   }
   guard(Object.keys(a).length>=30);
   for(let [k,rows] of map(hero_augments,600)){
     guard(h[k]);
     for(let [ak,v] of map(rows,1200)){
       guard(a[ak]);const z=stat(v,h[k][4]);
       guard(z[1]<=h[k][5]&&z[0]-z[1]<=h[k][4]-h[k][5]);
       s[k][ak]=z;count++;
     }
   }
   guard(count>0&&Object.keys(hero_augments).length===Object.keys(h).length);
   // Legacy recognition-only entries. Never copy statistics from another patch.
   for(let k of [1337,9998])if(!a[k]&&seed.a[k])a[k]=seed.a[k].slice();
   let comp=meta.components||{};
   const fresh=key=>!comp[key]?.patch||comp[key].patch===m.patch;
   if(fresh('equipment_holdings'))for(let [k,v] of map(item_metadata,4000)){
     i[k]=label(v.name);
     if(v.types?.length)t[k]=list(v.types,40).map(x=>{guard(typeof x==='string'&&/^[a-zA-Z0-9_]{1,50}$/.test(x));return x});
   }
   const item=k=>{const n=id(String(k));guard(!!i[n]);return n};
   let all=[],band='unknown';
   if(Object.keys(i).length&&fresh('core')){
     for(let [k,rows] of map(core_builds,600)){
       guard(h[k]);
       for(let v of list(rows,20)){
         const items=list(v.items,3).map(item);
         guard(new Set(items).size===3&&typeof v.ordered==='boolean');
         b[k].push([items,...stat(v,m.matches*10),v.ordered]);
       }
     }
     all=list(comp.core?.all_fallback_heroes||[],600).map(k=>String(id(String(k))));
     if(['all','high','top'].includes(comp.core?.default_band))band=comp.core.default_band;
   }
   if(Object.keys(i).length&&fresh('destiny')&&a[3081]?.[0]===seed.a[3081]?.[0]){
     for(let [k,rows] of map(hero_augment_items,600)){
       guard(h[k]&&plain(rows));
       for(let v of list(rows['3081']?.items||[],80))f[k].push([item(v.item),...stat(v,m.matches*10)]);
     }
   }
   return {seq:m.seq,snapshot_at:m.snapshot_at,band,h,a,s,i,t,b,f,all,patch:m.patch,date:day(Date.parse(m.snapshot_at)),matches:m.matches};
 }
 async function verify(seed,blob){
   guard(plain(blob)&&plain(blob.files));
   const m=blob.manifest,keys=check(m),data={};
   compare(m,seed);
   guard(globalThis.crypto?.subtle,'crypto');
   for(let k of keys){
     const text=blob.files[k],meta=m.files[k+'.json'];
     guard(typeof text==='string'&&text.length<=meta.size,'hash');
     const bytes=new TextEncoder().encode(text);
     guard(bytes.length===meta.size,'hash');
     const buf=await globalThis.crypto.subtle.digest('SHA-256',bytes);
     const hash=Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('');
     guard(hash===meta.sha256,'hash');data[k]=json(text);
   }
   return build(seed,m,data);
 }
 async function readURL(fetcher,url,limit,timeout){
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeout);
   try{
     const r=await fetcher(url,{signal:ctrl.signal,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
     guard(r.ok&&r.body,'network');
     const reader=r.body.getReader(),dec=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
     let total=0,str='';
     for(;;){
       const {done,value}=await reader.read();if(done)break;
       total+=value.byteLength;if(total>limit){ctrl.abort();fail('size')}
       str+=dec.decode(value,{stream:true});
     }
     return str+dec.decode();
   }finally{clearTimeout(timer)}
 }
 const errors=['network','stale','schema','invalid','size','hash','crypto'];
 function status(e){return errors.includes(e?.message)?e.message:'network'}
 async function pull(seed,base,fetcher){
   // Retry an independent CDN using its own complete manifest. Never combine tags.
   let last='network',announced=base.seq;
   for(let root of roots){
     try{
       const m=json(await readURL(fetcher,root+'main/latest.json',MAX_MANIFEST,9500));
       const keys=check(m),delta=compare(m,base);
       if(m.seq<announced)continue;
       if(!delta)return null;
       announced=m.seq;
       const blob={manifest:m,files:{}},prefix=root+'data-v'+m.seq+'/'+m.path+'/';
       // At most 3 requests in flight. Wait for a batch before switching origins.
       for(let j=0;j<keys.length;j+=3){
         const res=await Promise.allSettled(keys.slice(j,j+3).map(async k=>{
           blob.files[k]=await readURL(fetcher,prefix+k+'.json',m.files[k+'.json'].size,24000);
         }));
         const bad=res.find(r=>r.status==='rejected');if(bad)throw bad.reason;
       }
       return {blob,db:await verify(seed,blob)};
     }catch(e){if(status(e)!=='network'||last==='network')last=status(e)}
   }
   fail(last);
 }
 function due(r,t){
   return r.attempt>t||(!r.error?(!r.success||day(t)!==day(r.success)):t-r.attempt>=RETRY||day(t)!==day(r.attempt));
 }
 function create(seed,io){
   let db=seed,rec={format:2,attempt:0,success:0,error:'',blob:null},disk=true,damaged=false;
   const now=io.now||Date.now;
   function view(){return {db,attempt:rec.attempt,success:rec.success,error:rec.error,disk,damaged}}
   async function read(){
     const cache=await io.read().catch(()=>{disk=false;return []});
     for(let str of cache){
       if(!str)continue;
       try{
         guard(typeof str==='string'&&str.length<=LIMIT);
         let c=json(str);guard(plain(c)&&c.format===2&&int(c.attempt)&&int(c.success,0,c.attempt)&&(!c.error||errors.includes(c.error)));
         if(c.seq<db.seq||(c.seq===db.seq&&rec.attempt&&rec.attempt>=c.attempt))continue;
         const next=c.blob?await verify(seed,c.blob):seed;
         if(c.seq!==next.seq||next.seq<db.seq)continue;
         if(c.attempt>now()+60*1000){c.attempt=0;c.success=0;c.error=''}
         compare(next,db);db=next;rec=c;
       }catch{damaged=true}
     }
     return view();
   }
   async function refresh(force=false){
     if(!force&&!due(rec,now()))return view();
     try{
       const newer=await pull(seed,db,io.fetch);
       if(newer){db=newer.db;rec.blob=newer.blob}
       rec.error='';rec.success=now();damaged=false;
     }catch(e){rec.error=status(e)}
     rec.attempt=now();rec.seq=db.seq;
     try{
       const txt=JSON.stringify(rec);
       guard(new TextEncoder().encode(txt).length<=LIMIT,'size');
       await io.write(txt);disk=true;
     }catch{disk=false}
     return view();
   }
   return {view,read,refresh,due:()=>due(rec,now())};
 }
 return {day,iso,check,compare,verify,create,due,LIMIT,RETRY};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PrismSync;
