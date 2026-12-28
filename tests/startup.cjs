/* Exercise the packaged browser script with a simulated window and native
   transport. The embedded HTML must run without fetching executable code. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {webcrypto}=require('node:crypto'),seed=require('../src/data.js');
const page=fs.readFileSync(path.join(__dirname,'../Prism.html'),'utf8');
const code=page.split('<script>')[1].split('</script>')[0];
const release={schema_version:1,mode:'normal',patch:seed.patch,seq:seed.seq,path:'patches/'+seed.patch+'/normal',snapshot_at:seed.snapshot_at,matches:seed.matches,files:{}};
for(let name of ['heroes','augments','hero_augments','meta'])release.files[name+'.json']={size:1024,sha256:'0'.repeat(64)};
let live='',writes=0,requests=0,offline=false;
async function network(uri,o={}){
  if(uri==='key/status')return new Response('F8');
  if(uri==='wait')return new Promise(()=>{});
  if(uri==='storage/daily')return new Response('');
  if(uri==='storage/live'){
    if(o.method==='PUT'){
      assert.equal(o.headers['Content-Type'],'application/octet-stream');
      live=new TextDecoder().decode(o.body);assert(live.startsWith('{"format":2,'));
      assert.equal(JSON.parse(live).seq,seed.seq);writes++;return new Response('ok');
    }
    return new Response(live);
  }
  assert(/^https:\/\/(?:raw\.githubusercontent\.com|cdn\.jsdelivr\.net\/gh)\/czgreat\/aramhex-data[\/@]main\/latest\.json$/.test(uri));
  assert(!o.body);requests++;
  if(offline)throw Error('offline');
  return new Response(JSON.stringify(release));
}
async function boot(){
  const els=new Map(),el=k=>{
    if(!els.has(k))els.set(k,{value:'',open:false,showModal(){this.open=true},close(){this.open=false},dataset:{},classList:{toggle(){},add(){},remove(){}}});
    return els.get(k);
  };
  const doc={getElementById:el,querySelector:el,querySelectorAll:()=>[],addEventListener(){}};
  const ctx=vm.createContext({console,window:{document:doc},document:doc,location:{hostname:'127.0.0.1',pathname:'/a123456789abcdefa123456789abcdef/'},crypto:webcrypto,AbortController,TextDecoder,TextEncoder,fetch:network,addEventListener(){},setTimeout(){},clearTimeout(){},setInterval(fn,t){assert.equal(t,60000);ctx.tick=fn}});
  new vm.Script(code,{filename:'Prism.html'}).runInContext(ctx);
  await new Promise(resolve=>setImmediate(resolve));
  assert(ctx.tick);
  assert(el('main').innerHTML.includes('F8'));
  assert(el('patch').innerHTML.includes(seed.patch));
  vm.runInContext("act('updates')",ctx);
  return {ctx,el};
}
(async()=>{
 let a=await boot();
 assert.equal(requests,1);assert.equal(writes,1);assert(a.el('box').innerHTML.includes('已核对数据源'));
 const first=JSON.parse(live);assert(first.success>0);
 let b=await boot();assert.equal(requests,1);assert.equal(writes,1);await b.ctx.tick();assert.equal(requests,1);
 offline=true;await vm.runInContext('Updates.manual()',b.ctx);
 assert.equal(requests,3);assert.equal(writes,2);
 assert.equal(JSON.parse(live).success,first.success);
 assert(b.el('box').innerHTML.includes('暂时连不上数据源'));assert(b.el('patch').innerHTML.includes('待重试'));
 let c=await boot();assert.equal(requests,3);assert(c.el('box').innerHTML.includes('暂时连不上数据源'));
 offline=false;await vm.runInContext('Updates.manual()',c.ctx);
 assert.equal(requests,4);assert.equal(writes,3);assert(c.el('box').innerHTML.includes('已核对数据源'));
 console.log('Packaged HTML startup, local persistence across launches, auto and manual refresh passed.');
})().catch(e=>{console.error(String(e.stack).slice(0,500));process.exitCode=1});
