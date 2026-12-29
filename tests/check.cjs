/* Node 22+ tests. No network or browser. DOM facade covers the commands in ui.js. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=path.resolve(__dirname,'../src');
function el(id){return {value:'',innerHTML:'',textContent:'',dataset:{},id,open:false,scrollTop:0,
 classList:{toggle(){},add(){},remove(){}},showModal(){this.open=true},close(){this.open=false},focus(){},querySelector(){return null},addEventListener(){}}}
const fake=new Map(), get=id=>{if(!fake.has(id))fake.set(id,el(id));return fake.get(id)};
const ctx={console,assert,document:{getElementById:get,querySelector:get,querySelectorAll:()=>[],addEventListener(){}},
  addEventListener(){},setTimeout(){},clearTimeout(){},location:{hostname:'',pathname:''},window:{scrollTo(){}},innerWidth:1280,
  TextDecoder,fetch:()=>{throw new Error('unwanted request')}};
const load=f=>fs.readFileSync(path.join(src,f+'.js'),'utf8');
const all=['data','engine','features','vision','icons','bridge','sync','update','ui'].map(load).join('\n');
vm.runInNewContext(all+'\n('+test.toString()+')()',ctx);
function test(){
 let pairs=0,valid=0,buildCount=0,missing=0;
 assert.equal(heroIDs.length,173);assert.equal(augIDs.length,240);
 for(const id of heroIDs){
   assert.equal(liveHeroId({championName:H[id][0]}),id);
   assert.equal(liveHeroId({rawChampionName:'game_character_displayname_'+H[id][2]}),id);
 }
 assert.equal(liveHeroId({championName:'阿卡丽',rawChampionName:'game_character_displayname_Jinx'}),0);
 assert.equal(liveHeroId({championName:'Wukong'}),62);
 assert.equal(liveHeroId({championName:'Zz-unknown'}),0);
 assert.equal(liveHeroId(null),0);
 for(const [score,g] of [[4,'S'],[3.99,'A'],[1.5,'A'],[1.49,'B'],[-1.5,'B'],[-1.501,'C']]){
   assert.equal(grade({eligible:true,score}),g);
   assert.equal(grade({eligible:true,score},true),'');
 }
 assert.equal(grade(assess(84,1045)),'');
 assert.equal(grade(assess(84,1344,[1004])),'');
 assert.equal(grade(assess(84,1027,[1019])),'S');
 assert.equal(grade(assess(84,1027,[1019],'stats')),'B');
 assert.equal(grade(assess(84,1344)),'A');
 assert($('main').innerHTML.includes('最终形态'));assert($('context').innerHTML.includes('阿卡丽'));
 for(let h of heroIDs){
  assert(examples(h).length===3);
  assert(H[h][4]>=H[h][5]);
  for(let [a,[n,w]] of Object.entries(DB.s[h])){
   pairs++;assert(A[a]);assert(n>=w&&n>0&&w>=0);
  }
  for(let a of augIDs){
    const r=assess(h,a);if(r.eligible)valid++;if(!r.n)missing++;
    assert.equal(!!grade(r),r.eligible);
    assert(Number.isFinite(r.score)&&r.n>=0&&tags[a]?.length);
    if(r.n<3000)assert(!r.eligible);
    const p=plan(h,[a]);
    assert(p.route.length===3&&new Set(p.route).size===3&&p.route.every(it=>I[it]));
    if(p.actual)assert.deepEqual(p.actual[0],p.route);
    buildCount++;
  }
 }
 for(let a of augIDs)for(let b of augIDs)if(a!==b){
   assert.equal(assess(84,a,[b]).bonus,assess(84,b,[a]).bonus);
 }
 assert.equal(pairs,25674);
 assert(assess(84,1045).raw===1&&!assess(84,1045).eligible);
 assert.equal(bestOf([assess(84,1045),assess(84,1048)]).a,1048);
 assert.equal(bestOf([assess(84,1048),assess(84,1344),assess(84,1027)]).a,1344);
 assert.equal(bestOf([1048,1344,1027].map(a=>assess(84,a,[1019]))).a,1027);
 assert.equal(bestOf([1048,1344,1027].map(a=>assess(84,a,[1019],'stats'))).a,1344);
 assert.equal(assess(84,1344,[1004]).eligible,false);
 assert(assess(84,1048,[1047]).bonus>0);
 assert.deepEqual(plan(84,[1156]).route.slice(-2),[3089,3157]);
 assert.equal(plan(84,[3081]).route[0],3146);
 assert.equal(plan(84,[1156]).actual,undefined);
 assert.equal(filtered('zghs','all')[0].a,1048);
 assert.equal(filtered('法爆','all')[0].a,1048);
 act('hero');$('query').value='金克斯';fillHero();assert($('results').innerHTML.includes('金克丝'));$('query').value='';
 act('choose:222');assert.deepEqual(state.slots,[1225,1081,1079]);
 act('take:0');assert.deepEqual(state.owned,[1225]);assert.deepEqual(state.slots,[null,null,null]);
 act('undo');assert.deepEqual(state.owned,[]);assert.equal(state.slots[0],1225);
 act('add');act('select:1036');assert.deepEqual(state.owned,[1036]);
 act('del:1036');assert.deepEqual(state.owned,[]);
 act('new');act('choose:84');assert.deepEqual(state.slots,[null,null,null]);
 act('change:0');act('select:1048');act('change:1');act('select:1344');act('change:2');act('select:1027');
 assert.equal(result().focus,1);
 act('add');act('select:1019');assert.equal(result().focus,2);
 act('mode');assert.equal(result().focus,1);
 act('change:2');act('select:1048');assert.deepEqual(state.slots,[1027,1344,1048]);
 act('detail:2');assert(box.innerHTML.includes('254,692'));act('close');
 act('items');act('book');act('level:g');assert($('bookrows').innerHTML.includes('黄金'));act('compare');
 scanned([{id:1048,uncertain:false},{id:null,hits:[],uncertain:true},{id:1344,uncertain:true}],0);
 assert.equal(result().focus,0);
 act('change:1');act('select:1027');assert.equal(state.slots[2],1344);
 act('change:2');act('select:1344');assert.equal(result().focus,2);
 for(let h of heroIDs){chooseHero(h);act('demo');assert(!/undefined|NaN/.test($('context').innerHTML+$('main').innerHTML));act('items');assert(!/undefined|NaN/.test($('main').innerHTML));act('compare')}
 for(let flag of ['info','config','help','new']){act(flag);assert(box.open);act('close')}
 console.log({heroes:heroIDs.length,terms:augIDs.length,rows:pairs,valid,missing,buildCount,links:byPair.size});console.log('Logic and UI command tests passed.');
}
