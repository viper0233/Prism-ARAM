'use strict';
const $=id=>document.getElementById(id),box=$('box');
const sides=['左','中','右'], positions=['左侧','中间','右侧'];
const desktop=location.hostname==='127.0.0.1'&&/^\/[0-9a-f]{32}\/$/.test(location.pathname);
const title0='棱镜 · 海克斯大乱斗助手 v0.3.0';
const state={h:84,owned:[],slots:examples(84),source:'示例',page:'compare',mode:'mix',focus:-1,readings:[],recent:[84,222,99,157,54,81],changed:false,level:'all',term:'',scan:{y:.4,gap:.328},previous:null};
let testPage=false,imageRequest=0;
const heroStatus={enabled:true,kind:'idle',busy:false,request:0,abort:null,suggested:0,confirmed:0};
function needsHero(){
 return desktop&&state.source!=='示例'&&(heroStatus.busy||!['manual','auto'].includes(heroStatus.kind));
}
function stopProbe(){
 ++heroStatus.request;
 heroStatus.abort?.abort();heroStatus.abort=null;heroStatus.busy=false;
}
function resetHero(){
 stopProbe();heroStatus.kind='idle';heroStatus.confirmed=0;heroStatus.suggested=0;
}
function heroControls(){
 if(!desktop)return '';
 const label=heroStatus.busy?'识别中…':heroStatus.kind==='auto'?'已自动识别':heroStatus.kind==='manual'?'本局手动锁定':
   heroStatus.kind==='changed'?'英雄已改变':heroStatus.kind==='missing'?'未识别 · 按 H':heroStatus.enabled?'热键自动识别':'自动识别已关';
 return '<div class="livehero"><span class="'+(heroStatus.kind==='auto'?'gain':needsHero()?'review':'')+'">'+label+'</span>'+
  btn('detecthero','识别英雄','','text',heroStatus.busy?'disabled':'title="本次从游戏查询，仅在本机处理。成功后解除手动锁定。"')+'</div>';
}
// Only a hotkey frame or an explicit button can initiate a request. Cancelling
// invalidates the reply even when fetch has already completed.
async function probeHero(manual=false){
 if(!desktop||(!manual&&(!heroStatus.enabled||heroStatus.kind==='manual')))return;
 stopProbe();
 if(manual&&state.source==='示例')clearSlots();
 const request=heroStatus.request,controller=new AbortController();
 heroStatus.abort=controller;heroStatus.busy=true;
 const timer=setTimeout(()=>controller.abort(),2000);
 render();
 let id=0;
 try{
   const response=await fetch('hero',{cache:'no-store',redirect:'error',credentials:'omit',signal:controller.signal});
   if(response.ok)id=liveHeroId(await response.json());
 }catch{}finally{clearTimeout(timer)}
 if(request!==heroStatus.request)return;
 heroStatus.busy=false;heroStatus.abort=null;
 if(!id){
   if(heroStatus.kind!=='manual')heroStatus.kind='missing';
   heroStatus.suggested=0;
   say('未能确认本局英雄。进入对局后重试，或按 H 手动选择');
 }else if(heroStatus.confirmed&&state.h!==id&&state.owned.length){
   heroStatus.kind='changed';heroStatus.suggested=id;
   say('检测到不同英雄，已保留原记录。请确认英雄或开始新一局');
 }else{
   heroStatus.kind='auto';heroStatus.confirmed=id;heroStatus.suggested=0;
   if(state.h!==id){
     state.h=id;state.focus=-1;state.previous=null;
     state.recent=[id,...state.recent.filter(h=>h!==id)].slice(0,6);
   }
   if(state.source==='示例')clearSlots();
   if(manual)say('已识别本局英雄 · '+hname());
 }
 render();notifyOverlay();
}
let hotkey='正在连接',activeSeq=0,queued=0,corrSlot=null,toastTimer,filter='all',previousModal='';
const btn=(doit,title,icon='',cls='ghost',more='')=>'<button class="'+cls+'" data-do="'+doit+'" '+more+'>'+(icon?ico(icon,16):'')+title+'</button>';
const tier=a=>'<span class="tier '+A[a][1]+'">'+tiers[A[a][1]]+'</span>';
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const abbr=n=>n>=10000?(n/10000).toFixed(1)+' 万':integer(n);
const link=(url,t)=>'<a href="'+url+'" rel="noreferrer noopener" target="_blank">'+t+'</a>';
const gg=(h=state.h,path='augments')=>'https://op.gg/zh-cn/lol/modes/aram-mayhem/'+(H[h][2]?H[h][2]+'/'+path:'');
const sourceURL=()=>'https://github.com/czgreat/aramhex-data/tree/data-v'+DB.seq+'/patches/'+DB.patch+'/normal';
const ccURL='https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans';
const hname=()=>H[state.h][0];
const pending=()=>state.readings.some((o,j)=>o?.uncertain||(!state.slots[j]&&o));
const rows=()=>state.slots.map(a=>a?assess(state.h,a,state.owned,state.mode):null);
function say(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2800)}
function sheet(title,html,kind=''){
 previousModal=kind;
 box.innerHTML='<div class="sheettitle"><h2>'+title+'</h2>'+btn('close','','x','square','aria-label="关闭"')+'</div><div class="inside">'+html+'</div>';
 if(!box.open)box.showModal();box.scrollTop=0;
}
function closeSheet(){if(box.open)box.close();previousModal=''}
function clearSlots(){++imageRequest;stopProbe();state.slots=[null,null,null];state.source='';state.focus=-1;state.readings=[];activeSeq=0}
function clearRound(){clearSlots();state.owned=[];state.previous=null;state.page='compare';state.changed=false}
function chooseHero(id){
  if(!H[id])return;
  const keep=desktop&&!heroStatus.confirmed;
  stopProbe();heroStatus.kind='manual';heroStatus.confirmed=id;heroStatus.suggested=0;
  if(state.h!==id){
    state.h=id;if(!keep)state.owned=[];state.previous=null;state.focus=-1;state.recent=[id,...state.recent.filter(x=>x!==id)].slice(0,6);
    if(state.source==='示例')state.slots=examples(id).map(a=>state.owned.includes(a)?null:a);
    else state.readings.forEach((r,i)=>{
      if(r?.heldBack&&!state.owned.includes(r.id)&&!state.slots.includes(r.id)){
        state.slots[i]=r.id;state.readings[i]={...r,heldBack:false};
      }
    });
    state.changed=true;
  }
  closeSheet();render();if(activeSeq)notifyOverlay();
}
function heroEmblem(){
 return '<div class="crest"><svg width="40" height="40" viewBox="0 0 48 48" aria-hidden="true"><path d="M4 30 14 6 25 2 20 17 43 8 29 27 26 44 10 31 25 34 35 17 14 24 19 10Z" fill="#b8a7ff"/><path fill="#f1ecff" d="M14 6 25 2 19 10 4 30ZM20 17 43 8 35 17 14 24Z"/><path d="M19 27 30 22 25 31Z" fill="#76ead3"/></svg></div>'
}
function context(){
 let h=state.h,hero=H[h];
 const title=needsHero()?(heroStatus.suggested&&H[heroStatus.suggested]?'核对 '+H[heroStatus.suggested][0]:'选择本局英雄'):hero[0];
 const description=needsHero()?'按 H 手动选择或纠正':'英雄胜率 '+pct(baseWR(h))+'　'+hero[1];
 $('context').innerHTML='<div class="heropanel"><button class="hero" data-do="hero" title="切换英雄（H）">'+heroEmblem()+'<span><span class="row"><strong>'+title+'</strong>'+ico('down',16)+'</span><span class="sub">'+description+'</span></span></button>'+heroControls()+'</div>'+
 '<div class="own"><div class="sub">已选海克斯　'+state.owned.length+' / 6</div><div class="tags">'+state.owned.map(a=>btn('del:'+a,A[a][0]+ico('x',13),'','tag','title="移除这张强化"')).join('')+(state.owned.length<6?btn('add',state.owned.length?'添加':'添加已选强化','plus','add'):'')+'</div></div>'+
 '<div class="action">'+(state.previous?btn('undo','撤销','back','text'):'')+btn('new','新一局','reset','quiet')+'</div>';
}
function notes(r,j){
 const t=state.readings[j];
 if(t?.uncertain)return ['warn','核对名称','文字不够清晰，请检查这张强化。'];
 if(!r.n)return ['warn','暂无样本',known(r.a)&&r.a===9998?'往期强化，仅支持识别，本期未纳入统计。':known(r.a)&&r.a===1337?'任务完成会替换此强化，结算持有率易误导。':'没有该英雄的有效记录，先确认名称和英雄。'];
 if(!r.reliable)return ['warn','小样本','不足 3,000 场，只展示数据，不参与排序。'];
 if(state.mode==='mix'&&r.edges.length){let e=r.edges[0];return [e.p<0?'warn':'good',A[e.x][0]+' · '+(e.p<0?'冲突':'联动'),e.msg]}
 const signs={1048:'技能可以暴击，补充法强还能提高暴击率。',1344:'开大后获得护盾、移速和吸血，更适合进场后持续作战。',1027:'位移路径会延迟爆炸，沿着敌人撤退的方向穿过去。',1019:'多段位移受益更明显，留意能量和法力消耗。',1156:'同时持有帽子和中娅能完成任务，预留购买空间。',1004:'拿到后无法再使用大招，先检查已有强化。',1225:'额外的攻击可以施加特效，适合持续普攻。',1081:'边走边打能积累移速，并进一步提升攻速。',1079:'双基石更适合能不断普攻的长时间团战。',1088:'可在短时间内使用第二次大招，注意触发冷却。',3081:'第一件传说装备会持续成长，下方可看首件参考。',1152:'任务依赖心之钢层数，越早拿到越方便叠层。',1045:'用连续技能叠灼烧，加快基础技能的循环。',1092:'装备特效和持续伤害可以暴击，先确认伤害来源。',1322:'参与击杀后获得攻速和移速。还有一张同名带叹号的飞弹强化。',3004:'替换召唤师技能来驾驶飞弹。注意与无叹号的击杀加速区别。'};
 return ['',tags[r.a][0],(known(r.a)&&signs[r.a])||(state.owned.length&&state.mode==='mix'?'未命中已知搭配，按该英雄的持有胜率比较。':('该英雄结算持有时 '+integer(r.w)+' 胜，'+integer(r.n-r.w)+' 负。'))];
}
function card(r,j,top,focused){
 const change=btn('change:'+j,r?'纠正':'手动选','edit','text','aria-label="修改'+positions[j]+'强化"');
 if(!r)return '<article class="card empty" data-do="change:'+j+'"><div class="cardtop"><span class="pos">'+positions[j]+'</span>'+change+'</div><div class="middle">'+ico('scan',34)+'<strong>'+(state.readings[j]?'未能确认名称':'选择强化')+'</strong><span class="sub">点击搜索，或按数字 '+(j+1)+'</span></div></article>';
 let a=r.a,best=top===r,det=notes(r,j),rating=grade(r,state.readings[j]?.uncertain);
 if(needsHero())return '<article class="card waiting"><div class="cardtop"><span>'+positions[j]+'</span>'+change+'</div><div class="glyph">'+draw(a,j,false)+'</div><h2 class="name">'+A[a][0]+tier(a)+'</h2><p class="sub">'+(state.readings[j]?.uncertain?'名称待核对':'确认英雄后显示胜率与评级')+'</p>'+btn('hero','选择英雄（H）','down','ghost')+'</article>';
 const verified=r.n>=3000,signal=verified?(r.delta>=0?'gain':'neg'):'muted';
 let raw=r.n>=100?pct(r.raw):'—';
 const known=state.slots.filter(Boolean).length,label=known===3&&!pending()?(rating==='C'?'相对优':'首选'):'暂优';
 return '<article class="card '+(best?'best ':'')+(focused===j?'selected':'')+'" data-do="detail:'+j+'"><div class="cardtop"><span class="row"><span class="pos">'+positions[j]+'</span>'+gradeBadge(rating)+(best?'<span class="badge">'+ico('star',13)+label+'</span>':'')+'</span>'+change+'</div>'+
 '<div class="glyph">'+draw(a,j,best)+'</div><h2 class="name '+(A[a][0].length>=8?'long':'')+'">'+A[a][0]+tier(a)+'</h2>'+
 '<div class="stat"><div><small>持有胜率</small><div class="rate">'+raw+'</div></div><div title="'+integer(r.n)+' 场，'+integer(r.w)+' 胜"><small>样本 '+integer(r.n)+' 场</small><div class="delta '+signal+'">'+(verified?'较基准 '+signed(r.delta,2)+' 个百分点':(r.n?'样本偏少':'暂无数据'))+'</div></div></div>'+
 '<div class="note '+det[0]+'">'+ico(det[0]==='warn'?'warn':det[0]==='good'?'link':'star',15)+'<div><b>'+det[1]+'</b>'+det[2]+'</div></div>'+
 '<div class="cardtools">'+btn('inspect:'+j,'看出装','sword','view '+(focused===j?'on':''))+btn('take:'+j,'记为已选','plus','take',state.owned.length>=6?'disabled':'')+'</div></article>';
}
function equip(items,required=[]){
 return '<div class="equips">'+items.map((id,j)=>'<div class="equip">'+itemGlyph(id)+'<div><div class="sub">'+(required.includes(id)?'强化配装':'第'+['一','二','三'][j]+'件')+'</div><strong>'+I[id]+'</strong></div></div>').join('<span class="muted">'+ico('next',15)+'</span>')+'</div>';
}
function buildBlock(a,all=false){
 let h=state.h,p=plan(h,[...state.owned,...(a?[a]:[])]);
 if(!p.route.length)return '<div class="panel items"><div class="bheader"><h2>核心出装</h2>'+link(gg(h,'items'),'OP.GG 装备页 ↗')+'</div><p class="callout">当前版本暂无可用的三件套样本。确认强化时会继续按本版持有胜率排序。</p></div>';
 const b=p.actual,caption=(a?' · '+A[a][0]:'')+(state.owned.length?' ＋ 已选':'');
 let out='<div class="panel items"><div class="bheader"><div class="row"><h2>'+ico('sword',19)+'核心出装</h2><span class="sub">'+hname()+caption+'</span></div>'+(all?btn('compare','返回三选一','back','text'):btn('items','更多路线 '+ico('next',14),'','text'))+'</div>'+
 '<div class="builds">'+equip(p.route,p.req)+'<div class="rail">'+(b?'<div><div class="sub">三件套胜率</div><strong>'+pct(b[2]/b[1])+'</strong></div><div><div class="sub">样本场次</div><strong>'+integer(b[1])+'</strong></div>':'<div class="sub">按强化调整顺序<br>暂无这套组合胜率</div>')+'</div></div>'+
 (p.notes.length?'<p class="callout">'+p.notes.join(' ')+'</p>':'')+'</div>';
 if(all){
   out+='<div class="head" style="margin-top:24px"><h2>该英雄的统计路线</h2>'+link(gg(h,'items'),'OP.GG 装备页 ↗')+'</div><p class="sub">取前三件传说装备，样本来自'+p.band+'。三件套胜率不限定强化，也不代表出完这套就能达到该胜率。</p>';
   for(let [j,v] of p.all.entries()){
     out+='<div class="panel"><div class="bheader"><b>路线 '+(j+1)+'</b><span class="sub">'+(v[3]?'按购买顺序统计':'按组合统计，顺序仅供参考')+'</span></div><div class="builds">'+equip(v[0])+'<div class="rail"><strong>'+pct(v[2]/v[1])+'</strong><span class="sub">'+integer(v[1])+' 场</span></div></div></div>';
   }
   if(DB.f[h]?.length)out+='<div class="panel"><h2>「命运之武器」首件参考</h2>'+DB.f[h].map(([i,n,w])=>'<div class="hint">'+itemGlyph(i)+'<b>'+I[i]+'</b>　'+pct(w/n)+' · '+integer(n)+' 场</div>').join('')+'</div>';
 }
 return out;
}
function result(){
 const list=rows();
 let top=needsHero()?undefined:bestOf(list.filter((v,j)=>!state.readings[j]?.uncertain));
 let focus=state.focus>=0&&list[state.focus]?state.focus:top?list.indexOf(top):list.findIndex(x=>!!x);
 return {list,top,focus};
}
function gradeBadge(g){
 return g?'<span class="rank rank-'+g+'" title="推荐强度 '+g+' 级 · '+grades[g]+'">'+g+'<small>'+grades[g]+'</small></span>':'';
}
function gradeLegend(){
 return '<h3>推荐强度</h3><p>分级按当前排序分计算，首选只比较本轮可推荐的牌。三张同级时仍按分数排序。</p>'+
   '<div class="gradelegend">'+['S','A','B','C'].map((g,i)=>'<div>'+gradeBadge(g)+'<span>'+['至少 4 分','1.5 至不足 4 分','−1.5 至不足 1.5 分','低于 −1.5 分'][i]+'</span></div>').join('')+'</div>'+
   '<p>不足 3,000 场、名称待核对或综合模式下有强冲突时不评级。分级是辅助判断，不能换算成胜率。</p>';
}
function heroPrompt(){
 const suggested=H[heroStatus.suggested]?.[0];
 return '<div class="panel heroprompt"><b>'+(heroStatus.busy?'正在识别本局英雄…':suggested?'检测到 '+suggested+'，已保留原记录':'尚未确认本局英雄')+'</b><span>按 H 选择英雄后查看推荐。'+(suggested?'更换英雄将清空旧英雄的已选记录。':'')+'</span>'+btn('hero','选择英雄','down','ghost')+'</div>';
}
function compare(){
 let {list,top,focus}=result(),mode=state.mode==='mix'?'胜率＋联动':'只看胜率';
 let title=state.source==='示例'?'示例':pending()?'待核对':state.source;
 let head='<div class="head"><div class="row"><h1>海克斯三选一</h1><span class="flag">'+title+'</span>'+btn('grades','分级标准','','text rankinfo')+'</div><div class="action">'+
 btn('mode',mode,'swap','ghost','title="切换排序方式"')+btn('upload','导入截图','pic','ghost','title="也可 Ctrl + V 粘贴完整游戏截图"')+
 (desktop?'<button class="ready" data-do="config"><i></i><kbd id="keyName">'+esc(hotkey)+'</kbd> 屏幕识别</button>':btn('config','识别设置','scan','ghost'))+'</div></div>';
 return head+'<div class="cards">'+list.map((r,j)=>card(r,j,top,focus)).join('')+'</div>'+(needsHero()?heroPrompt():buildBlock(list[focus]?.a))+
 (list.some(Boolean)?'<div class="split" style="margin-top:14px"><span class="sub">'+(pending()?'待核对的强化不参与推荐。':state.source==='示例'?'示例可直接替换。选择英雄后，按实际选项比较。':needsHero()?'请先确认本局英雄。':!top?'暂无可推荐的选项，请检查样本或冲突。':'点击卡片查看样本和推荐依据。')+'</span>'+btn('clear','清空候选','x','text')+'</div>':'');
}
function render(){
 context();Updates.paint();
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.do===state.page));
 $('main').innerHTML=state.page==='compare'?compare():needsHero()?heroPrompt():state.page==='items'?'<div class="head"><h1>'+hname()+'出装路线</h1>'+btn('hero','更换英雄','swap')+'</div>'+buildBlock(result().list[result().focus]?.a,true):book();
 if(state.page==='book'&&!needsHero())bookRows();
 document.querySelector('footer').innerHTML='<span>棱镜 0.3.0 · 国服常规局 · 截至 '+DB.date+'　'+link(sourceURL(),'AramHex 数据')+' · '+link(ccURL,'CC BY-NC 4.0')+'</span><div class="row">'+btn('info','数据与算法','chart','text')+'　'+link(gg(),'OP.GG 对照 ↗')+'</div>';
}
const search=(ph,id='query',val='')=>'<label class="search">'+ico('search',19)+'<input autocomplete="off" id="'+id+'" type="search" placeholder="'+ph+'" value="'+esc(val)+'"></label>';
const tabs=(what,value)=>'<div class="opts">'+[['all','全部'],['p','棱彩'],['g','黄金'],['s','白银']].map(([k,n])=>btn(what+':'+k,n,'',k===value?'active':'')).join('')+'</div>';
function book(){return '<div class="head booktitle"><div class="row"><h1>强化图鉴</h1><span class="sub">'+hname()+' · '+state.owned.length+' 张已选</span></div>'+btn('mode',state.mode==='mix'?'胜率＋联动':'只看胜率','swap')+'</div><div class="filters">'+search('搜强化、拼音或机制，如“位移”','bookquery',state.term)+tabs('level',state.level)+'</div><div id="bookrows" class="panel"></div>'}
function filtered(q,tierFilter){
 let k=norm(q);
 return augIDs.filter(a=>!state.owned.includes(a)&&(tierFilter==='all'||A[a][1]===tierFilter)&&(!k||searchA[a].includes(k)||tags[a].join('').includes(k))).map(a=>assess(state.h,a,state.owned,state.mode)).sort((r,s)=>{
  const rank=o=>k?(norm(A[o.a][0])===k?3:searchA[o.a].startsWith(k)||A[o.a][2].split(' ').includes(k)?2:1):0;
  return rank(s)-rank(r)||(+s.eligible)-(+r.eligible)||(+s.reliable)-(+r.reliable)||(s.eligible?s.score-r.score:s.n-r.n);
 });
}
function bookRows(){
 const rr=filtered(state.term,state.level);
 $('bookrows').innerHTML='<div class="hint">共 '+rr.length+' 项 · 点击查看详情。未收录和小样本排在有效样本之后。</div><div class="hit numbers"><span>#</span><span>强化名称</span><span>持有胜率</span><span>样本</span><span>相对基准</span><span>联动分</span></div>'+rr.map((r,j)=>'<button class="hit" data-do="show:'+r.a+'"><small>'+(j+1)+'</small><span>'+tier(r.a)+'　'+A[r.a][0]+(grade(r)?' <i class="bookgrade rank-'+grade(r)+'">'+grade(r)+'</i>':'')+'</span><b>'+(r.n>=100?pct(r.raw):'—')+'</b><small>'+integer(r.n)+'</small><span class="'+(r.reliable?r.delta>=0?'gain':'neg':'muted')+'">'+(r.reliable?signed(r.delta,2)+' 点':r.n?'小样本':'未收录')+'</span><span>'+(r.bonus?signed(r.bonus):'—')+'</span></button>').join('');
}
function heroSheet(){
 const tip=desktop?'<div class="hint">'+btn('detecthero','识别英雄','scan')+(heroStatus.suggested&&H[heroStatus.suggested]?'检测到 '+H[heroStatus.suggested][0]+'，更换后清空旧英雄的已选记录。':'手选后本局锁定。新一局恢复热键识别。')+'</div>':'';
 sheet('选择当前英雄',search('英雄、称号、外号或拼音首字母')+tip+'<div id="suggest"></div><div class="results hgrid" id="results"></div>','hero');
 fillHero();$('query').focus();
}
function fillHero(){
 let q=norm($('query').value),pool=heroIDs.filter(h=>searchH[h].includes(q)).sort((a,b)=>q?(+(H[b][0]===q))-(+(H[a][0]===q))||(+searchH[b].startsWith(q))-(+searchH[a].startsWith(q)):H[a][0].localeCompare(H[b][0],'zh-CN'));
 $('suggest').innerHTML=q?'<div class="hint">'+pool.length+' 个结果</div>':'<div class="hint">快捷选择 '+state.recent.map(h=>btn('choose:'+h,H[h][0],'','tag')).join('')+'</div>';
 $('results').innerHTML=pool.map(h=>btn('choose:'+h,'<b>'+H[h][0]+'</b><span class="sub">'+H[h][1]+' · '+pct(baseWR(h),1)+'</span>','','heroopt')).join('')||'<p>没有匹配的英雄，试试其他关键词。</p>';
 $('results').scrollTop=0;
}
function changeSheet(j){
 corrSlot=j;filter='all';const add=j<0;
 let current=add?null:state.slots[j],alts=add?[]:(state.readings[j]?.hits||[]);
 let quick=alts.length?alts.map(x=>x.a):[];
 let buttons=quick.filter(x=>!state.owned.includes(x)).map(a=>btn('select:'+a,A[a][0],'','tag')).join('');
 sheet(add?'添加已选海克斯':'修改'+positions[j]+'强化',search('名称、拼音首字母、外号或机制')+
 '<div class="hint">'+(current?btn('remove:'+j,'清空此项','x','quiet'):'')+(buttons?'识别候选 '+buttons:'')+'</div><div class="row" id="filt">'+tabs('filter',filter)+'</div><div class="results" id="results"></div>','change');
 fillOptions();$('query').focus();
}
function fillOptions(){
 let s=filtered($('query').value,filter);
 $('results').innerHTML=s.map(r=>btn('select:'+r.a,tier(r.a)+'<b>'+A[r.a][0]+'</b><span class="sub">'+(known(r.a)&&r.a===1322?'击杀加速':known(r.a)&&r.a===3004?'驾驶飞弹':tags[r.a][0])+'</span><span class="'+(r.reliable&&r.delta>0?'gain':'muted')+'">'+(needsHero()?'':r.reliable?pct(r.raw):r.n?'小样本':'暂无记录')+'</span>','','hit')).join('')||'<p>没有匹配项。已选过的强化不会重复显示。</p>';
 $('results').scrollTop=0;
}
function detail(a,j=-1){
 let r=assess(state.h,a,state.owned,state.mode),p=plan(state.h,[...state.owned,a]);
 let uncertain=!!state.readings[j]?.uncertain,g=grade(r,uncertain);
 const movement=Updates.delta(a);
 let why=r.edges.map(({x,p,msg})=>'<p><b class="'+(p<0?'neg':'gain')+'">'+A[x][0]+' '+signed(p)+'</b>　'+msg+'</p>').join('');
 sheet(A[a][0]+'　'+tier(a),'<div class="tags" style="flex-wrap:wrap">'+tags[a].map(x=>'<span class="flag">'+x+'</span>').join('')+'</div><h3>'+hname()+' · '+(r.n>=100?'持有胜率 '+pct(r.raw):'暂无可靠胜率')+'</h3>'+
 '<p>基准胜率 '+pct(r.base)+'。'+(r.n?'结算时持有这张强化的样本有 '+integer(r.n)+' 场，其中 '+integer(r.w)+' 场获胜。'+(r.n<3000?'样本过少，不参与排序。':''):'数据里没有这组记录。')+'</p>'+
 (movement===null?'':'<p>与切换前的数据相比，持有胜率变化 '+signed(movement,2)+' 个百分点。'+btn('updates','查看版本','chart','text')+'</p>')+
 '<div class="hint">'+(g?gradeBadge(g)+'排序分 '+signed(r.score,2)+' · '+(state.mode==='stats'?'只看胜率':'胜率＋联动'):(uncertain?'标题待核对，暂不评级':r.reliable?'强冲突，不参与综合评级':'样本不足，暂不评级'))+btn('grades','查看分级标准','','text')+'</div>'+
 '<h3>与已选强化的搭配</h3>'+(why||'<p>'+(state.owned.length?'没有匹配的联动规则，按胜率参考。':'添加本局已拿到的强化，就能查看它与这张卡的关系。')+'</p>')+
 (r.reliable?'<p>平滑胜率差 '+signed(r.smoothed,2)+' 点，联动分 '+signed(r.bonus)+'。'+(state.mode==='stats'?'当前仅按平滑胜率差排序。':r.blocked?'存在强冲突，本次不推荐。':'综合排序分 '+signed(r.score,2)+'。')+'分数只用于排序。</p>':'')+
 '<h3>核心装备建议</h3><p>'+p.route.map(x=>I[x]).join(' → ')+'</p><p>'+p.notes.join(' ')+'</p>'+
 '<div class="action">'+(j>=0?btn('change:'+j,'纠正','edit'):'')+(j<0?sides.map((name,i)=>btn('put:'+i+','+a,'放入'+name+'侧')).join(''):'')+btn('own:'+a,'记为已选','plus','primary',state.owned.length>=6||state.readings[j]?.uncertain?'disabled':'')+'</div>','detail');
}
function settings(){
 let controls=[['y','标题高度',.28,.5,state.scan.y],['gap','左右间距',.22,.425,state.scan.gap]];
 sheet('识别设置','<p>'+(desktop?'当前快捷键为 <kbd>'+esc(hotkey)+'</kbd>。仅在按键时读取前台窗口中央的标题区域。':'当前是独立页面，可粘贴或导入完整截图。全局快捷键需要打开 Windows 桌面程序。')+'</p>'+
 (desktop?'<div class="autobox"><div><b>自动识别英雄</b><p>按热键时查询本机对局接口。手选后锁定本局，点「识别英雄」可重新检测。不会上传玩家信息。</p></div>'+btn('autohero',heroStatus.enabled?'已开启':'已关闭','','ghost','role="switch" aria-label="自动识别英雄" aria-checked="'+heroStatus.enabled+'"')+'</div>':'')+
 (desktop?'<div class="action">'+btn('key:0','F8')+btn('key:1','Ctrl + Alt + H')+btn('key:2','F7')+btn('key:3','暂停快捷键')+'</div>':'')+
 '<h3>校准卡片位置</h3><p>以窗口高度为单位。标题高度从窗口顶部算起，间距从中间卡中心量到左卡或右卡中心。标准布局建议先用默认值。</p>'+
 controls.map(([id,n,min,max,v])=>'<label class="range">'+n+'<input type="range" min="'+min+'" max="'+max+'" step=".001" data-range="'+id+'" value="'+v+'"><output>'+(v*100).toFixed(1)+'%</output></label>').join('')+
 '<div class="action">'+btn('defaults','恢复默认','reset')+btn('close','完成','check','primary')+'</div><div class="testbox"><p>本机自检会生成三张测试标题，再读取图片中的文字，可用来检查本机字体。</p><div id="selftest"></div>'+btn('test','运行自检','scan')+(desktop?'　'+btn('trial','测试快捷键','star'):'')+'</div>','config');
}
function trial(){
 ++imageRequest;stopProbe();
 closeSheet();dismissOverlay();
 let screen=document.createElement('div');screen.id='trial';testPage=true;
 screen.innerHTML='<div class="intro"><h1>快捷键测试</h1><p>最大化此窗口，按 '+esc(hotkey)+'。助手应能识别以下三项并显示悬浮条。此操作会替换当前候选，保留已选强化。</p>'+btn('finish','结束测试','x')+'</div>'+trialIDs().map((a,i)=>'<strong style="left:calc(50% + '+((i-1)*32.8)+'vh)">'+A[a][0]+'</strong>').join('');
 document.body.append(screen);
}
function finishTrial(){if($('trial'))$('trial').remove();testPage=false}
function selftest(){
 const c=document.createElement('canvas');c.width=1920;c.height=1080;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.fillStyle='#0d1a28';ctx.fillRect(0,0,c.width,c.height);
 ctx.fillStyle='#f6f1e6';ctx.textAlign='center';ctx.font='bold 21px "Microsoft YaHei",sans-serif';
 const truth=trialIDs();
 truth.forEach((a,j)=>ctx.fillText(A[a][0],960+(j-1)*354,440));
 const first=Vision.detect(Vision.grey(ctx.getImageData(0,0,1920,1080).data),1920,1080);
 $('selftest').innerHTML='<p>'+first.filter((r,j)=>r.id===truth[j]).length+' / 3 识别正确　'+first.map(r=>A[r.id]?.[0]||'未识别').join('、')+'</p>';
}
function info(){
 sheet('数据与推荐依据',gradeLegend()+'<h3>国服常规局 · '+DB.patch+' · #'+DB.seq+'</h3><p>样本来自 '+link(sourceURL(),'czgreat / aramhex-data')+'，按 '+link(ccURL,'CC BY-NC 4.0')+' 许可精简并计算。仅限非商业使用。截至北京时间 '+PrismSync.iso(Date.parse(DB.snapshot_at))+'，共有 '+integer(DB.matches)+' 场有效对局。覆盖国服部分样本。</p>'+btn('updates','查看版本与更新','reset')+'<p>收录 '+heroIDs.length+' 位英雄和 '+augIDs.length+' 个识别词条。持有胜率是对局结束时该英雄持有这个强化的胜场占比。它与玩家水平、选取轮次、能否完成任务都有关，不能据此推断必然提升。</p><h3>怎么算首选</h3><p>用英雄总体胜率作基准，以 3,000 场为平滑权重。排序分为（胜场 − 样本数 × 基准胜率）× 100 ÷（样本数 ＋ 3,000），综合模式再加手写联动分。联动分合计限定在 −16 至 +6，强冲突项退出综合推荐。这里没有双强化的实测胜率。切换到「只看胜率」可以去掉联动影响。</p><p>低于 3,000 场和文字待核对的候选不参与推荐。少于 100 场时隐藏百分比。出装统计优先使用数据源分组前 5% 的三件套，缺少时用全体。为任务或升级单独修改的出装没有套用其他路线胜率。</p><h3>对照资料</h3><p>'+link(gg(),'OP.GG · '+hname()+'强化页 ↗')+'　仅用于核对。页面中的胜率取自上面的国服数据。每日联网检查数据，未成功时继续使用本地数据。</p><p class="legal">棱镜为独立个人工具，与腾讯、Riot Games、OP.GG 无隶属关系。英雄、装备及强化名称属于各自权利人。<br>Prism is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</p>');
}
function help(){
 sheet('使用棱镜','<h3>1　选英雄</h3><p>桌面版按热键时会尝试自动识别本局英雄。也可点「识别英雄」立即查询。无法识别或需要纠正时按 H 手选，手选后本局锁定。独立网页请直接按 H。「新一局」清空已选与候选，并启用待切换数据。默认三张仅为示例。切换至新对局时请点「新一局」。</p><h3>2　识别三张牌</h3><p>桌面版保持窗口打开，在无边框或窗口化游戏里等卡牌动画停下，再按 '+(desktop?esc(hotkey):'F8')+'。按键时仅取前台窗口中部一条画面，在本机匹配文字，图片不保存、不上传。再次按键重新识别。独占全屏、遮挡或非简体中文可能导致失败。</p><p>也可以粘贴完整截图，或按 1、2、3 逐张搜索。点「纠正」能修改候选。按下快捷键时请确保前台是游戏。</p><h3>3　记录已选</h3><p>点「记为已选」只在助手中记录，新的三选一将重新计算联动。悬浮条上点击卡名会打开纠正窗口，点该栏下方的「记下」记录选择，右键收起。助手不会替你点击游戏。请以实际选择为准。</p><h3>遇到问题</h3><p>打开右上角设置查看热键是否注册成功或运行自检。识别异常时先还原默认位置，或用手动搜索。重启桌面版会重新开始一局。</p><div class="action">'+btn('config','识别设置','config')+btn('info','数据与算法','chart')+btn('demo','载入示例','star')+'</div>');
}
function put(j,a){
 if(state.owned.includes(a)||!A[a])return;
 let last=state.slots.indexOf(a);
 if(last!==-1&&last!==j){state.slots[last]=state.slots[j];state.readings[last]=state.readings[j]}
 state.slots[j]=a;state.readings[j]=null;state.source='手动';state.page='compare';state.focus=-1;state.changed=true;
 closeSheet();render();notifyOverlay();
}
function saveUndo(){
 state.previous={slots:[...state.slots],owned:[...state.owned],readings:[...state.readings],source:state.source};
}
function addCard(a,taken=true){
 if(!a||!A[a]||state.owned.includes(a)||state.owned.length>=6)return;
 saveUndo();state.owned.push(a);state.changed=true;
 if(taken){clearSlots();state.page='compare';dismissOverlay()}
 else {let j=state.slots.indexOf(a);if(j>=0){state.slots[j]=null;state.readings[j]=null}state.focus=-1}
 closeSheet();render();say('已记下「'+A[a][0]+'」，仅在助手内生效');if(!taken)notifyOverlay();
}
function act(s){
 const [k,v]=s.split(':'),n=Number(v);
 switch(k){
 case 'close':closeSheet();Updates.commit();break;
 case 'updates':Updates.show();break;
 case 'refresh':Updates.manual();break;
 case 'apply':if(Updates.commit(true)){closeSheet();say('已切换到 '+DB.patch+'，保留本局选择')}break;
 case 'compare':case 'items':case 'book':state.page=k;render();window.scrollTo({top:0});break;
 case 'info':info();break;
 case 'help':help();break;
 case 'hero':heroSheet();break;
 case 'detecthero':closeSheet();probeHero(true);break;
 case 'autohero':heroStatus.enabled=!heroStatus.enabled;stopProbe();render();settings();notifyOverlay();break;
 case 'grades':sheet('分级标准',gradeLegend());break;
 case 'choose':chooseHero(n);break;
 case 'new':closeSheet();resetHero();clearRound();Updates.commit();dismissOverlay();render();if(!desktop||!heroStatus.enabled)heroSheet();break;
 case 'demo':clearSlots();state.slots=examples(state.h).map(x=>state.owned.includes(x)?null:x);state.source='示例';state.page='compare';closeSheet();render();dismissOverlay();break;
 case 'clear':saveUndo();clearSlots();render();dismissOverlay();break;
 case 'undo':if(state.previous){Object.assign(state,state.previous);state.previous=null;state.focus=-1;activeSeq=0;render();dismissOverlay()}break;
 case 'mode':state.mode=state.mode==='mix'?'stats':'mix';state.focus=-1;render();notifyOverlay();break;
 case 'change':changeSheet(n);break;
 case 'add':changeSheet(-1);break;
 case 'select':if(corrSlot<0)addCard(n,false);else put(corrSlot,n);break;
 case 'put':{let [j,a]=v.split(',').map(Number);put(j,a);break}
 case 'take':if(state.readings[n]?.uncertain){changeSheet(n);return}addCard(state.slots[n]);break;
 case 'own':addCard(n);break;
 case 'remove':state.slots[n]=null;state.readings[n]=null;state.source='手动';state.focus=-1;closeSheet();render();notifyOverlay();break;
 case 'del':saveUndo();state.owned=state.owned.filter(a=>a!==n);state.focus=-1;render();notifyOverlay();break;
 case 'show':detail(n);break;
 case 'detail':detail(state.slots[n],n);break;
 case 'inspect':state.focus=n;render();if(innerWidth<730)document.querySelector('.items').scrollIntoView({block:'center'});break;
 case 'filter':filter=v;$('filt').innerHTML=tabs('filter',v);fillOptions();$('query').focus();break;
 case 'level':state.level=v;render();break;
 case 'upload':$('upload').click();break;
 case 'config':settings();break;
 case 'test':selftest();break;
 case 'trial':trial();break;
 case 'finish':finishTrial();break;
 case 'defaults':state.scan={y:.4,gap:.328};settings();break;
 case 'key':if(desktop)fetch('key/'+n,{cache:'no-store'}).then(r=>r.text()).then(t=>{hotkey=t;settings();render()}).catch(()=>say('快捷键设置失败，请重开桌面程序'));break;
 }
}
function init(){
 document.querySelector('[data-do="help"]').innerHTML=ico('help',20);
 document.querySelector('[data-do="config"]').innerHTML=ico('config',20);
 document.addEventListener('click',e=>{
   const x=e.target.closest('[data-do]');if(x){act(x.dataset.do);return}
   if(e.target===box){let b=box.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeSheet()}
 });
 document.addEventListener('input',e=>{
   let t=e.target;
   if(t.id==='query')previousModal==='hero'?fillHero():fillOptions();
   if(t.id==='bookquery'){state.term=t.value;bookRows()}
   if(t.dataset.range){state.scan[t.dataset.range]=+t.value;t.nextElementSibling.textContent=(t.value*100).toFixed(1)+'%'}
 });
 document.addEventListener('keydown',e=>{
   if(e.isComposing||e.altKey||e.metaKey||e.ctrlKey)return;
   if(e.target.id==='query'&&e.key==='Enter'){$('results')?.querySelector('button')?.click();e.preventDefault();return}
   if(testPage){if(e.key==='Escape')finishTrial();return}
   if(box.open||e.target.tagName==='INPUT')return;
   if(e.key.toLowerCase()==='h')heroSheet();else if(/^[123]$/.test(e.key))changeSheet(+e.key-1);
 });
 $('upload').onchange=()=>{if($('upload').files[0])loadImage($('upload').files[0]);$('upload').value=''};
 addEventListener('paste',e=>{const file=Array.from(e.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));if(file)loadImage(file)});
 addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)loadImage(f)});
 if(desktop){
   document.title=title0;
   fetch('key/status').then(r=>r.text()).then(t=>{hotkey=t;render()}).catch(()=>say('未检测到桌面服务'));
   addEventListener('pagehide',()=>{fetch('bye',{keepalive:true}).catch(()=>{})});
   stream();
 }
 render();
 setTimeout(()=>Vision.warm(),300);
 if(window.document===document)Updates.start();
}
async function loadImage(file){
 if(!file.type.startsWith('image/')||file.size>32*1024*1024){say('请选择小于 32 MB 的完整截图');return}
 const request=++imageRequest;
 if(heroStatus.busy){stopProbe();render()}
 try{
  let im=await createImageBitmap(file),c=document.createElement('canvas');
  if(request!==imageRequest){im.close();return}
  let ratio=Math.min(1,2160/im.height,5000/im.width);c.width=Math.round(im.width*ratio);c.height=Math.round(im.height*ratio);
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,c.width,c.height);im.close();
  let gray=Vision.grey(ctx.getImageData(0,0,c.width,c.height).data);dismissOverlay();
  scanned(Vision.detect(gray,c.width,c.height,c.height,0,state.scan),0);gray.fill(0);c.width=1;
 }catch{if(request===imageRequest)say('图片无法读取，请换一张完整游戏截图')}
}
function scanned(items,seq){
 ++imageRequest;stopProbe();
 const trialFrame=testPage;
 if(trialFrame)finishTrial();
 closeSheet();activeSeq=seq;state.source=seq?'屏幕识别':'截图识别';
 state.readings=items.map(t=>state.owned.includes(t.id)?{...t,heldBack:true}:t);
 state.slots=state.readings.map(t=>t.heldBack?null:t.id);
 state.page='compare';state.previous=null;state.focus=-1;state.changed=true;
 if(seq&&desktop&&!trialFrame&&heroStatus.enabled&&heroStatus.kind!=='manual')probeHero();
 else {render();notifyOverlay()}
 if(pending())say('部分名称需要确认，请点「纠正」或按 1、2、3');
}
init();
