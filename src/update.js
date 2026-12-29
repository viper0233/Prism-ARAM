/* Session policy. On desktop, a random port cannot provide a stable browser
   origin. The authenticated loopback endpoint owns the per-user cache. */
const Updates=(()=>{
 let store,last,busy=false,waiting=null,prior=null,lastPoll=0;
 const err={network:'暂时连不上数据源',stale:'数据源返回了更早或冲突的版本',schema:'数据格式或模式不匹配',invalid:'数据内容不完整',size:'下载大小与预期不符',hash:'文件完整性校验失败',crypto:'浏览器不支持完整性校验'};
 const label=x=>x.patch+' · #'+x.seq;
 const time=t=>t?PrismSync.iso(t):'尚无记录';
 function browserCache(text){
   return new Promise((resolve,reject)=>{
     const req=indexedDB.open('PrismARAM-2',1);
     req.onupgradeneeded=()=>req.result.createObjectStore('cache');
     req.onerror=req.onblocked=()=>reject(Error('open'));
     req.onsuccess=()=>{
       const db=req.result;
       try{
         const tx=db.transaction('cache',text?'readwrite':'readonly'),t=tx.objectStore('cache');
         const op=text?t.put(text,'live'):t.get('live');
         tx.oncomplete=()=>{db.close();resolve([op.result])};
         tx.onabort=tx.onerror=()=>{db.close();reject(Error('storage'))};
       }catch(e){db.close();reject(e)}
     };
   });
 }
 function defaultIO(){
   return {
     fetch:(url,options)=>fetch(url,options),
     async read(){
       if(!desktop)return browserCache();
       return Promise.all(['live','daily'].map(async k=>{
         const r=await fetch('storage/'+k,{cache:'no-store'});
         if(!r.ok||Number(r.headers.get('Content-Length'))>PrismSync.LIMIT)throw Error('cache');
         return r.text();
       }));
     },
     async write(text){
       if(!desktop)return browserCache(text);
       const r=await fetch('storage/live',{method:'PUT',referrerPolicy:'same-origin',redirect:'error',headers:{'Content-Type':'application/octet-stream'},body:new TextEncoder().encode(text)});
       if(!r.ok||await r.text()!=='ok')throw Error('cache');
     }
   };
 }
 function inGame(){
   return !!(activeSeq||testPage||state.owned.length||state.previous||state.readings.length||
     (state.source!=='示例'&&state.slots.some(Boolean)));
 }
 function canKeep(d){
   return !!d.h[state.h]&&d.h[state.h][0]===H[state.h][0]&&[...state.owned,...state.slots].filter(Boolean).every(a=>d.a[a]?.[0]===A[a][0]);
 }
 function adopt(d){
   const namesChanged=Object.keys(d.a).length!==augIDs.length||augIDs.some(a=>d.a[a]?.[0]!==A[a][0]);
   prior=DB;useData(d);
   if(!H[state.h]||prior.h[state.h]?.[0]!==H[state.h][0]){
     resetHero();state.h=H[84]?84:heroIDs[0];
   }
   state.recent=[...new Set([state.h,...state.recent.filter(k=>H[k])])].slice(0,6);
   if(state.source==='示例')state.slots=examples(state.h).map(a=>state.owned.includes(a)?null:a);
   state.previous=null;state.focus=-1;
   for(let v of state.readings)if(v?.hits)v.hits=v.hits.filter(k=>A[k.a]&&prior.a[k.a]?.[0]===A[k.a][0]);
   if(namesChanged){Vision.reset();setTimeout(()=>Vision.warm(),250)}
   waiting=null;
   render();if(activeSeq)notifyOverlay();
 }
 function commit(force=false){
   if(!waiting||testPage)return false;
   if(!force&&(inGame()||(box.open&&previousModal!=='updates')||document.activeElement?.id==='bookquery'))return false;
   if(force&&!canKeep(waiting))return false;
   adopt(waiting);paint();
   return true;
 }
 function observe(info){
   last=info;
   if(info.db.seq>DB.seq){waiting=info.db;commit()}
   paint();
 }
 function paint(){
   let el=$('patch');
   const flag=waiting?'待切换':busy?'检查中':last?.error?'待重试':last?.disk===false?'未保存':'';
   el.innerHTML='<i></i>国服 '+DB.patch+(flag?'<span>'+flag+'</span>':'');
   el.dataset.status=waiting?'ready':busy?'work':flag?'warn':'';
   el.title='数据截至 '+DB.date+' · '+(last?.error?err[last.error]:'上次成功检查 '+time(last?.success))+' · 点击查看更新';
   if(box.open&&previousModal==='updates')show();
 }
 async function run(force=false,readDisk=false){
   if(busy||!store)return;
   if(!force&&!readDisk&&!store.due())return;
   busy=true;paint();
   try{
     if(readDisk){observe(await store.read());lastPoll=Date.now()}
     if(force||store.due())observe(await store.refresh(force));
   }finally{busy=false;paint()}
 }
 function tick(){
   const poll=desktop&&(Date.now()-lastPoll>=60*60*1000||store.due());
   return run(false,poll);
 }
 async function start(io=defaultIO()){
   if(store)return;
   store=PrismSync.create(shipped,io);
   await run(false,true);
   setInterval(tick,60000);
   addEventListener('online',tick);addEventListener('focus',tick);
   document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
   document.addEventListener('focusout',()=>setTimeout(()=>commit(),0));
 }
 function delta(a){
   if(!prior||!prior.h[state.h]||prior.h[state.h][0]!==hname()||prior.a[a]?.[0]!==A[a]?.[0])return null;
   const u=prior.s[state.h]?.[a],v=DB.s[state.h]?.[a];
   if(!u||!v||Math.min(u[0],v[0])<3000)return null;
   return 100*(v[1]/v[0]-u[1]/u[0]);
 }
 function changes(){
   if(!prior)return '';
   let entries=augIDs.map(a=>[a,delta(a)]).filter(([,d])=>d!==null&&Math.abs(d)>=.005).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,3);
   if(!entries.length)return '';
   return '<h3>'+hname()+' · 持有胜率变化</h3><p class="legal">与 '+label(prior)+' 相比，显示变化最大的三项。两期均至少 3,000 场，单位为百分点。</p><div class="moves">'+entries.map(([a,d])=>'<div><span>'+A[a][0]+'</span><b class="'+(d>0?'gain':'neg')+'">'+signed(d,2)+'</b></div>').join('')+'</div>';
 }
 function show(){
   const r=last||{},d=waiting||DB;
   let title=busy?'正在检查数据':waiting?'新数据已就绪':r.error?err[r.error]:r.success?'已核对数据源':'等待首次检查';
   let note=waiting?'为保留当前选择，点击「新一局」时自动切换到 '+label(d)+'。':r.error?'继续使用已验证数据。若助手保持打开，将在 '+time(r.attempt+PrismSync.RETRY)+' 左右重试。':'每天按北京时间检查，同版本补充样本也会更新。';
   if(waiting&&r.error)note+=' 上次联网检查未成功，将自动重试。';
   if(!r.disk&&last)note+=' 本次缓存读写失败，重启后可能需要重新下载。';
   if(r.damaged)note+=' 已跳过无效的本地缓存。';
   const key=(k,v)=>'<div><small>'+k+'</small><b>'+v+'</b></div>';
   const button=(waiting&&canKeep(waiting)&&!testPage?btn('apply','立即切换并保留选择','swap','primary'):'')+
     btn('refresh',busy?'正在检查…':'立即检查','reset',waiting?'ghost':'primary',busy?'disabled':'');
   sheet('版本与数据更新','<section class="syncbox"><strong>'+title+'</strong><p>'+note+'</p><div class="syncgrid">'+
    key('当前数据','国服 '+label(DB))+key('数据截至',time(Date.parse(DB.snapshot_at)))+
    key('上次成功检查',time(r.success))+key('有效对局',integer(DB.matches)+' 场')+
    '</div><div class="action">'+button+'</div></section>'+changes()+
    '<h3>更新范围</h3><p>自动同步英雄、海克斯持有胜率、样本和出装，重新计算三选一排序。新强化先按统计比较。联动规则随程序版本维护。</p>'+
    '<p>仅下载公开统计文件。数据源不一定每天发布，游戏更新后请核对上方的版本。截图和已选强化始终留在本机。</p>'+
    '<p class="legal">时间均为北京时间。'+(desktop?'退出后，下次启动会补查。需要关闭助手后也检查，可按使用说明启用每日任务。':'独立页面关闭后，下次打开补查。缓存取决于浏览器权限。')+'</p>'+
    '<div class="action">'+btn('info','数据与算法','chart')+link(sourceURL(),'查看本期来源 ↗')+'</div>','updates');
 }
 return {start,show,manual:()=>run(true,true),tick,paint,commit,delta,active:()=>waiting?.seq};
})();
