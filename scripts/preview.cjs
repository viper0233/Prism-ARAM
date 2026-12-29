// Regenerate the README example using the shipped renderer and ranking inputs.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const source=n=>fs.readFileSync(path.join(root,'src',n),'utf8');
const api=vm.runInNewContext(['data.js','engine.js','icons.js'].map(source).join('\n')+
  '\n;({DB,A,H,I,draw,examples,assess,bestOf,plan,baseWR,pct,integer,signed,grade,grades})');
const {DB,A,H,I,draw,examples,assess,bestOf,plan,baseWR,pct,integer,signed,grade,grades}=api;
const h=84,owned=[1019],cards=examples(h).map(a=>assess(h,a,owned)),best=bestOf(cards);
const route=plan(h,[...owned,best.a]).route.map(i=>I[i]).join('   →   ');
const bright='#f5f5ff',soft='#a8b2cd',mint='#79e6ca',purple='#ccbdff';
const xml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const label=(x,y,s,size,color=bright,weight=500,anchor='start')=>
  '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+color+'">'+xml(s)+'</text>';
const panel=(x,y,w,h,r,bg,edge='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+bg+'" stroke="'+edge+'" stroke-width="1.5"/>';
const logo=source('index.html').split('<div class="brand">')[1].split('</svg>')[0].split('aria-hidden="true">')[1];
let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 522" width="1100" height="522" font-family="Inter,Segoe UI,Microsoft YaHei,Noto Sans CJK SC,sans-serif">'+
 '<title>棱镜 · 三选一示例</title><desc>阿卡丽已选全凭身法，综合模式推荐大地苏醒。</desc>'+
 '<defs><linearGradient id="canvas" x1="0%" y1="0%" x2="90%" y2="55%"><stop stop-color="#1a1732"/><stop offset=".6" stop-color="#10121f"/><stop offset="1" stop-color="#10141e"/></linearGradient>'+
 '<linearGradient id="best" x2="0%" y2="100%"><stop stop-color="#143439"/><stop offset="1" stop-color="#172228"/></linearGradient></defs>'+
 panel(0,0,1100,522,23,'url(#canvas)')+
 '<g transform="translate(28 24) scale(.83)">'+logo+'</g>'+
 label(80,55,'棱镜',28,bright,700)+label(155,54,'海克斯三选一',21,soft)+
 label(1064,52,'国服 '+DB.patch+'   /   胜率 ＋ 联动',18,purple,500,'end')+
 '<path d="M32 81H1068" stroke="#33334a"/>'+
 label(34,124,H[h][0],24,bright,700)+label(136,123,'英雄胜率  '+pct(baseWR(h)),18,soft)+
 label(1064,123,'已选强化   ·   '+A[owned[0]][0],19,purple,600,'end');
cards.forEach((r,j)=>{
 const x=32+350*j,b=r===best,c=x+168;
 const emblem=draw(r.a,j,b).replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'');
 svg+=panel(x,150,336,282,18,b?'url(#best)':'#1a1c2c',b?'#62dabb':'#34374d')+
   label(x+20,183,['左侧','中间','右侧'][j],16,soft)+
   label(x+72,183,grade(r)+'  '+grades[grade(r)],16,grade(r)==='S'?'#ffda84':grade(r)==='A'?mint:purple,700)+
   (b?panel(x+257,164,61,28,8,'#23544c')+label(x+287,184,'首选',16,mint,700,'middle'):'')+
   '<g transform="translate('+c+' 221) scale(.92)">'+emblem+'</g>'+
   label(c,305,A[r.a][0],25,b?mint:bright,700,'middle')+
   '<path d="M'+(x+21)+' 329h294" stroke="'+(b?'#35504f':'#34374d')+'"/>'+
   label(x+22,361,'持有胜率',16,soft)+label(x+312,361,'样本场次',16,soft,500,'end')+
   label(x+21,404,pct(r.raw),32,b?mint:bright,700)+label(x+312,402,integer(r.n),23,bright,600,'end');
});
svg+=label(34,486,'核心出装',18,soft)+label(137,487,route,20,bright,600)+
  label(1066,486,'与'+A[owned[0]][0]+'联动   '+signed(best.bonus)+' 分',18,mint,600,'end')+'</svg>';
fs.writeFileSync(path.join(root,'docs/assets/compare.svg'),svg+'\n');
