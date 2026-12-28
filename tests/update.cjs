/* Offline validation of release handling. Fake releases live only in memory.
   Optional first argument: original full JSON files for data-v29. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createHash,webcrypto}=require('node:crypto');
const shipped=require('../src/data.js'),model=require('../src/sync.js'),cli=require('../src/daily.cjs');
const map=(a,f)=>Object.fromEntries(Object.entries(a).map(([k,v])=>[k,f(v,k)]));
const stat=(games,wins)=>({games,wins});
const tier={p:'prismatic',g:'gold',s:'silver'};
function fixture(seq=29,patch='16.24',change=()=>{}){
 const d=shipped;
 const manifest={seq,mode:'normal',schema_version:1,patch,path:'patches/'+patch+'/normal',matches:d.matches,snapshot_at:d.snapshot_at,files:{}};
 const input={
  meta:{...manifest,component:'test',heroes:Object.keys(d.h).length,matches:{valid:d.matches},license:'CC BY-NC 4.0',components:{core:{patch,default_band:'high',all_fallback_heroes:d.all},destiny:{patch}}},
  heroes:map(d.h,([name,title,,,n,w])=>({name,title,...stat(n,w)})),
  augments:map(d.a,([name,t])=>({name,rarity:tier[t]})),
  hero_augments:map(d.s,rows=>map(rows,([n,w])=>stat(n,w))),
  core_builds:map(d.b,rows=>rows.map(([its,n,w,ordered])=>({items:its.map(String),ordered,...stat(n,w)}))),
  item_metadata:map(d.i,(name,k)=>({name,types:d.t[k]})),
  hero_augment_items:map(d.f,rows=>({3081:{items:rows.map(([item,n,w])=>({item,...stat(n,w)}))}}))
 };
 delete input.augments[9998];delete input.augments[1337];
 change(input,manifest);
 const files={};
 for(let [k,v] of Object.entries(input)){
   let text=JSON.stringify(v);
   manifest.files[k+'.json']={size:Buffer.byteLength(text),sha256:createHash('sha256').update(text).digest('hex')};files[k]=text;
 }
 return {manifest,files};
}
function net(blob){
 const io={requests:[],time:Date.parse('2026-12-28T15:59:59Z'),live:'',daily:'',blob,
   async read(){return [io.live,io.daily]},
   async write(x){io.live=x},
   now(){return io.time},
   async fetch(url,options){
     io.requests.push(url);
     assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');assert.equal(options.redirect,'error');
     const prefix=url.startsWith('https://raw.githubusercontent.com/')?'https://raw.githubusercontent.com/czgreat/aramhex-data/':'https://cdn.jsdelivr.net/gh/czgreat/aramhex-data@';
     assert(url.startsWith(prefix));const ref=url.slice(prefix.length);
     if(io.offline||(io.backupOnly&&prefix.includes('raw.github')))throw Error('disconnected');
     if(ref==='main/latest.json')return new Response(JSON.stringify(io.blob.manifest));
     assert(ref.startsWith('data-v'+io.blob.manifest.seq+'/'+io.blob.manifest.path+'/'));
     const k=ref.split('/').at(-1).split('.')[0];
     return new Response(io.blob.files[k]);
   }
 };return io;
}
function ui(){
 const els={},el=k=>els[k]??={dataset:{},id:k,innerHTML:'',textContent:'',value:'',open:false,focus(){},classList:{toggle(){},add(){},remove(){}},close(){this.open=false},showModal(){this.open=true},addEventListener(){}};
 const context={console,document:{activeElement:null,querySelectorAll(){return []},querySelector:el,getElementById:el,addEventListener(){}},window:{scrollTo(){}},location:{hostname:'',pathname:''},innerWidth:1400,addEventListener(){},setInterval(){},setTimeout(){},clearTimeout(){},AbortController,TextEncoder,TextDecoder,crypto:webcrypto};
 const src=path.resolve(__dirname,'../src');
 const code=['data','engine','features','vision','icons','bridge','sync','update','ui'].map(f=>fs.readFileSync(path.join(src,f+'.js'),'utf8')).join('\n');
 return vm.runInNewContext(code+'\n({act,Updates,result,state,assess,el:$,plan,Vision,filtered,db:()=>DB})',context);
}
const change=x=>{x.hero_augments[84][1048].wins=155000;x.core_builds[84].reverse()};
async function suite(){
 const a=fixture(),b=fixture(30,'16.24',change);
 const c=fixture(31,'17.1',x=>{
   x.augments[60001]={name:'测试新强化',rarity:'gold'};
   x.hero_augments[84][60001]=stat(24000,14000);
   x.augments[1019].name='同号新词条';
   for(let k of ['heroes','hero_augments','core_builds','hero_augment_items']){
     x[k][12345]=x[k][1];delete x[k][1];
   }
   x.heroes[12345].name='测试新英雄';
 });
 const z=await model.verify(shipped,a);
 assert.deepEqual(z,shipped);
 if(process.argv[2]){
   const load=n=>fs.readFileSync(path.join(process.argv[2],n+'.json'),'utf8');
   const manifest=JSON.parse(load('latest')),files=Object.fromEntries(model.check(manifest).map(k=>[k,load(k)]));
   assert.deepEqual(await model.verify(shipped,{manifest,files}),shipped);
   const live=net({manifest,files}),demo={...shipped,seq:shipped.seq-1};
   const remote=await model.create(demo,live).refresh();
   assert.deepEqual(remote.db,shipped);assert.equal(live.requests.length,8);
   assert.deepEqual((await model.create(demo,live).read()).db,shipped);
   console.log('Seven original JSON files passed the download pipeline and a cold cache reload, matching bundled data field by field.');
 }
 const io=net(a),client=model.create(shipped,io);
 assert(client.due());assert.equal((await client.refresh()).error,'');assert.equal(io.requests.length,1);
 await client.refresh();assert.equal(io.requests.length,1);assert(!client.due());
 let same=model.create(shipped,io);await same.read();assert(!same.due());await same.refresh();assert.equal(io.requests.length,1);
 io.time+=1000;assert.equal(model.day(io.time),'2026-12-29');assert(same.due());
 io.blob=b;io.backupOnly=true;
 const v=await same.refresh();assert.equal(v.db.seq,30);assert.equal(v.db.patch,'16.24');assert.equal(v.db.s[84][1048][1],155000);
 assert.equal(io.requests.length,10);assert(io.requests.at(-1).startsWith('https://cdn.jsdelivr.net/'));
 const offline=model.create(shipped,io);
 io.offline=true;let snap=await offline.read();assert.equal(snap.db.seq,30);assert(!offline.due());
 io.time+=86400000;
 snap=await offline.refresh();assert.equal(snap.error,'network');assert.equal(snap.db.seq,30);
 assert(!offline.due());io.time+=1799999;assert(!offline.due());io.time++;assert(offline.due());
 io.offline=io.backupOnly=false;io.blob=a;
 snap=await offline.refresh();assert.equal(snap.error,'stale');assert.equal(snap.db.seq,30);
 io.blob=structuredClone(c);io.blob.files.heroes=io.blob.files.heroes.replace('安妮','安倪').replace('测试新英雄','测试新英雌');
 snap=await offline.refresh(true);assert.equal(snap.error,'hash');assert.equal(snap.db.seq,30);
 io.blob=c;snap=await offline.refresh(true);assert.equal(snap.db.seq,31);assert.equal(snap.db.patch,'17.1');
 io.blob=fixture(32,'16.24');snap=await offline.refresh(true);assert.equal(snap.db.seq,31);assert.equal(snap.error,'stale');
 const before=io.live;io.daily=before;io.live='{"format":';
 snap=await model.create(shipped,io).read();assert.equal(snap.db.seq,31);assert(snap.damaged);
 io.daily='';snap=await model.create(shipped,io).read();assert.equal(snap.db.seq,29);
 console.log('Check frequency, Shanghai midnight, restart, offline retry, mirror, tamper, downgrade, corrupt cache passed.');
 const unsafe=[
  x=>x.augments[1048].name='<img onerror=x>',
  x=>x.heroes[84].wins++,
  x=>x.hero_augments[84][1048].wins=9999999,
  x=>x.meta.patch='16.1',
  x=>x.core_builds[84][0].items[0]='99001234',
  x=>x.augments['__test']={name:'X',rarity:'silver'},
  (x,m)=>m.mode='first-prismatic',
  (x,m)=>m.path='../invalid',
  (x,m)=>m.schema_version=2
 ];
 for(let fn of unsafe)await assert.rejects(model.verify(shipped,fixture(30,'16.24',fn)));
 let noItems=fixture(32,'17.2',x=>{delete x.core_builds;delete x.item_metadata;delete x.hero_augment_items});
 assert.equal((await model.verify(shipped,noItems)).b[84].length,0);
 const t=net(a),app=ui();
 await app.Updates.start(t);
 assert.equal(app.result().top.a,1344);
 app.act('updates');assert(app.el('box').innerHTML.includes('已核对数据源'));
 t.blob=b;t.time+=1000;
 await app.Updates.tick();assert.equal(app.db().seq,30);
 assert.equal(app.result().top.a,1048);assert(app.Updates.delta(1048)>16);assert(app.el('box').innerHTML.includes('持有胜率变化'));
 assert.deepEqual(Array.from(app.plan(84,[]).route),[...shipped.b[84].at(-1)[0]]);
 app.act('close');app.act('add');app.act('select:1019');assert.equal(app.state.owned[0],1019);
 t.blob=c;await app.Updates.manual();assert.equal(app.db().seq,30);assert.equal(app.Updates.active(),31);
 app.act('updates');assert(!app.el('box').innerHTML.includes('立即切换并保留选择'));app.act('close');
 app.act('new');assert.equal(app.db().seq,31);assert.equal(app.state.owned.length,0);
 app.act('choose:84');app.act('demo');assert.equal(app.assess(84,1027,[1019]).bonus,0);assert.equal(app.assess(84,60001,[1019]).bonus,0);
 assert.equal(app.filtered('测试新强化','all')[0].a,60001);
 app.act('hero');assert(app.el('results').innerHTML.includes('测试新英雄'));app.act('choose:12345');
 app.act('book');assert(app.el('bookrows').innerHTML.includes('测试新强化'));app.act('items');assert(!/undefined|NaN/.test(app.el('main').innerHTML));
 app.act('new');app.act('choose:84');app.act('change:0');app.act('select:1048');app.act('add');app.act('select:1344');
 t.blob=noItems;await app.Updates.manual();assert.equal(app.Updates.active(),32);app.act('updates');app.act('apply');
 assert.equal(app.db().seq,32);assert.equal(app.state.slots[0],1048);assert.equal(app.state.owned[0],1344);
 assert(app.el('main').innerHTML.includes('暂无可用的三件套样本'));
 app.act('info');assert(app.el('box').innerHTML.includes('17.2'));assert(app.el('box').innerHTML.includes('data-v32/patches/17.2/normal'));
 console.log('Ranking and item changes, new patch and dictionary, retained picks and delayed activation passed.');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'prism-stats-'));
 try{
   const f=net(c),test=cli.io(tmp,f.fetch);
   const done=await cli.sync(test);assert.equal(done.db.seq,31);assert(done.disk);
   const u=net(a);u.daily=fs.readFileSync(path.join(tmp,'daily.json'),'utf8');u.time=Date.now();
   assert.equal((await model.create(shipped,u).read()).db.seq,31);
   f.offline=true;const bad=await cli.sync(test);assert.equal(bad.db.seq,31);assert.equal(bad.error,'network');
   assert.deepEqual(fs.readdirSync(tmp),['daily.json']);
 }finally{fs.rmSync(tmp,{force:true,recursive:true})}
 const full=net(b);full.write=async()=>{throw Error('full')};const mem=await model.create(shipped,full).refresh();
 assert.equal(mem.disk,false);assert.equal(mem.db.seq,30);
 console.log('Optional scheduled worker, atomic on-disk roundtrip, failed save and offline reuse passed.');
}
suite().catch(e=>{console.error(String(e.stack).slice(0,950));process.exitCode=1});
