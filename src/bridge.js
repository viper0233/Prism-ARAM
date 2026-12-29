/* In desktop mode the native host delivers a single grayscale strip per hotkey press.
   protocol: GET wait -> one binary frame, or a short event. Relative URLs stay local. */
function dismissOverlay(){if(desktop)fetch('dismiss').catch(()=>{})}
function notifyOverlay(){
 if(!desktop||!activeSeq)return;
 if(heroStatus.busy)return;
 const {list,top}=result();
 const tab=[needsHero()?'按 H 选英雄':hname(),...list.flatMap((r,i)=>{
   if(needsHero())return [(r?A[r.a][0]:'未识别'),'请在助手中确认英雄',''];
   if(!r||state.readings[i]?.uncertain)return [(r?A[r.a][0]+' ?':'未识别'),'点此手动纠正',''];
   const g=grade(r),reason=r.n<3000?'样本不足':r.blocked&&state.mode==='mix'?'强冲突':r.bonus&&state.mode==='mix'?'联动 '+signed(r.bonus):signed(r.smoothed,1)+' 分';
   let build=plan(state.h,[...state.owned,r.a]).route;
   return [A[r.a][0],(g?g+'级  ':'')+(r.n>=100?pct(r.raw)+'  ':'')+reason,build.map(x=>I[x]).join(' › ')||'本版暂无出装样本'];
 })];
 const q=[activeSeq,pending()||!list.every(Boolean)?0:list.indexOf(top)+1,...tab.map(t=>encodeURIComponent(t))].join('/');
 fetch('show/'+q+'/end',{cache:'no-store'}).catch(()=>{});
}
async function stream(){
 let errors=0;
 while(true){
  try{
   let r=await fetch('wait',{cache:'no-store'});
   if(!r.ok)throw Error('offline');
   let a=new Uint8Array(await r.arrayBuffer());errors=0;
   if(!a.length)continue;
   if(a[0]===80&&a[1]===82&&a.length>=24){
     const header=new DataView(a.buffer),get=i=>header.getUint32(i,true);
     const seq=get(4),w=get(8),h=get(12),unit=get(16),top=get(20);
     if(w*h===a.length-24&&unit>0&&w*h<=24000000){
       const cards=Vision.detect(a.subarray(24),w,h,unit,top/unit,state.scan);a.fill(0);
       scanned(cards,seq);
     }
   }else{
     const [action,seq,i]=new TextDecoder().decode(a).split(' ');
     if(action==='stop'){await new Promise(resolve=>setTimeout(resolve,800));continue}
     if(+seq===activeSeq&&+i>=0&&+i<=2){
       if(action==='edit')needsHero()?heroSheet():changeSheet(+i);
       if(action==='take')act('take:'+i);
     }
   }
  }catch{
   if(++errors>=4){hotkey='已断开';render();say('请重新启动棱镜桌面版，当前仍可手动查询');return}
   await new Promise(resolve=>setTimeout(resolve,1000));
  }
 }
}
