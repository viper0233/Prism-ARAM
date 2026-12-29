/* Data IDs are numeric in application state. Never put rule scores in the win-rate field. */
let H=DB.h,A=DB.a,I=DB.i;
const tiers={p:'棱彩',g:'黄金',s:'白银'};
const ids=o=>Object.keys(o).map(Number);
let augIDs=ids(A), heroIDs=ids(H);
const integer=n=>Number(n).toLocaleString('zh-CN');
const pct=(n,d=2)=>(n*100).toFixed(d)+'%';
const signed=(n,d=1)=>(n>0?'+':'')+n.toFixed(d);
const baseWR=h=>H[h][5]/H[h][4];
const norm=s=>s.toLowerCase().replace(/[\s·：:，,。\-]/g,'').replace(/!/g,'！');
const extraA={1048:'法爆 珠光',1156:'巫师帽 帽子',1152:'心之钢 心钢',1349:'终极觉醒',3116:'放倒',1004:'回归基本功',1103:'q急速',1150:'w急速',1151:'e急速',1379:'花晓',1180:'脑子',1318:'金身',1323:'残忍',1225:'双刀',2141:'大九头蛇',1071:'更万用瞄准镜',1115:'最万用瞄准镜',1195:'巨杀',3150:'风暴狂涌',3018:'大腕儿',1019:'身法',1045:'导管',1133:'飞弹',12317:'潘多拉',3004:'导弹 罪恶快感飞弹',1322:'击杀 罪恶快感移速',1336:'无尽'};
let searchH,searchA;
const known=a=>!!A[a]&&shipped.a[a]?.[0]===A[a][0];
const sameItem=i=>!!I[i]&&shipped.i[i]===I[i];
const groups={};
let tags={};
function tag(key,words){
  let ns=words.split(' ').map(Number);
  groups[key]=ns;
  for(let a of ns){if(!A[a])throw Error('Unknown id '+a);(tags[a]??=[]).push(key)}
}
tag('位移','1019 1027 1063 1073 1315 2064');
tag('暴击','1047 1048 1077 1080 1092 1118 1328 1336 1415 2009 2010 3018 3123');
tag('暴伤','1048 1092 1118 1336 2010 3018 3123');
tag('普攻','1022 1036 1051 1054 1058 1074 1079 1081 1087 1225 1322 1328 2009 2010 2016 2096 2135 3016 3048 3058 3085 3088 3131');
tag('特效','1036 1051 1058 1074 1129 1181 2016 3058 3116 3129');
tag('附伤','1027 1036 1045 1046 1051 1061 1072 1076 1133 1181 1308 1323 1329 1358 1415 1416 2016 2088 2091 2102 2103 2111 2139 3049 3086 3116 3262');
tag('灼烧','1036 1045 2102');
tag('技能','1004 1030 1045 1068 1103 1113 1150 1151 1214 1388 2018 2062 2087 2100 2123 2134');
tag('急速','1030 1068 1373 1388 2018 2134');
tag('终极','1011 1088 1112 1194 1211 1344 1349 1413 3055 3118 3173');
tag('法强','1097 1156 1205 1332 1390 3094');
tag('法强收益','1030 1048 1129 1180 2009 2132');
tag('生命','1001 1013 1041 1056 1152 1353 1375 1401 3053');
tag('生命收益','1018 1020 1041 1152 1181 1353 2102 3094');
tag('护甲','1001 1063 1149 2076 2138 3134 3263 3265');
tag('控制','1018 1136 1149 1323 1375 2077');
tag('护盾','1018 1034 1057 1180 1315 1333 1344 2131 2144 3051');
tag('保护','1005 1037 1095 1118 1141 1324 1331 2144');
tag('援护','1076 1095 1141 1331 1379 1420 2004 2104 2133 3025 3149 3163');
tag('回复','1020 1037 1060 1067 1077 1138 1332 2043 2073 2077 2091 2098 2132 3116 3129 3131 3262');
tag('移速','1073 1081 1098 1105 1195 1305 1322 1332 1344 1347 1373 2026 2125 3078');
tag('射程','1071 1115 1170 2096 3052');
tag('狙击','1113 1133 2054 2055 2072 2103 3075');
tag('雪球','1329 1358 1392 2088');
tag('切入','1006 1025 1310 1329 1392 1401 1413 1421 2032 2065 2115 3079 3134');
tag('穿透','1084 2083 3063');
tag('装备','1002 1152 1156 1318 1319 1320 1336 1361 1379 1996 2140 2141 2143 2157 3081 3150');
tag('成长','1154 1204 1335 1353 1373 1390 2100 2103 2116 3016 3132');
tag('转化','1205 1206 12317 1237 1238 1243 2018 3058 3059 3063');
tag('经济','1154 1335 1384 1402 1403 1404');
tag('防护','1011 1020 1034 1057 1112 1301 1318 1333 1347 1392 2138 3039 3263 3264 3265');
tag('施法','1029 1038 1044 1054 1072 1104 1133 1214 1311 1415 2054 2055 2062 2072 2116 2129 2136 3036 3060 3086 3159 3170 3171 3172');
tag('近战','1134 1319 1361 2091 2102 2139 2140 2141 2143 3049 3134 3262');
tag('功能','1053 1062 1116 1187 1301 1310 1347 1348 1386 1389 1416 1420 1421 2005 2078 2098 2099 2107 2119 2134 3004 3039 3071 3121 3132');
tag('伤害','1007 1028 1038 1129 1195 1325 1326 1389 2005 2111 3048 3078 3088');
tag('增益','1044 1104 1134 1204 1214 1337 1416 2099 2129 2131 3053 3159');
tag('机制','1015 1026 1314 2127 9998');
const originalTags=tags;
function useData(next){
  DB=next;H=DB.h;A=DB.a;I=DB.i;
  augIDs=ids(A);heroIDs=ids(H);
  tags=Object.fromEntries(augIDs.map(a=>[a,known(a)&&originalTags[a]?originalTags[a]:['新版强化']]));
  searchH=Object.fromEntries(heroIDs.map(h=>[h,norm(H[h].slice(0,4).join(' '))]));
  searchA=Object.fromEntries(augIDs.map(a=>[a,norm(A[a][0]+A[a][2]+(known(a)?extraA[a]||'':''))]));
}
useData(shipped);
const links=[];
function rule(x,y,p,msg){
  const resolve=k=>typeof k==='string'?groups[k]:Array.isArray(k)?k:[k];
  links.push([new Set(resolve(x)),new Set(resolve(y)),p,msg]);
}
rule(1004,'终极',-16,'回归基本功会禁用大招，这组搭配会失去关键触发条件。');
rule(1205,1206,-9,'两种属性转换方向相反，避免把核心属性来回转换。');
rule(2018,[1022,1079,1081,1225,1328,3085,3058],-5,'攻速会被换成技能急速，持续普攻路线受限。');
rule(3059,[1311,1056,3051,3036],-5,'装备法力转为法强后，堆蓝量的收益会打折。');
rule(1134,3052,-5,'转为近战后，需要贴近目标，难以继续靠远射消耗。');
rule(1206,'法强收益',-4,'法强转为攻击力，会减少依赖法强的额外收益。');
rule(3063,'生命收益',-6,'额外生命会转成穿甲，堆血路线收益降低。');
rule(1325,'生命收益',-3,'最大生命值下降，按血量计算的收益一起缩水。');
rule(1349,1088,4,'双大招能给第二轮进场留机会，注意基础技能刷新的内置冷却。');
rule(1019,1027,4.7,'位移更频繁，能多次留下爆炸路径，贴着对方后撤路线走。');
rule(1156,1318,4.5,'巫师帽任务需要中娅，凝滞强化正好复用这件装备。');
rule(1045,1092,4.5,'持续灼烧也能暴击，接下来补暴击率更划算。');
rule(1036,1092,4,'叠加的灼烧能吃到持续伤害暴击。');
rule(2010,[1047,1328,2009],4,'提高暴击频率，更多普攻能重复施加攻击特效。');
rule(1048,[1047,1077,1415],4,'补暴击率后，技能暴击更稳定。');
rule(1030,'法强',3.8,'法强还能换来技能急速，核心装备同时改善输出和循环。');
rule([1029,1225,2010,1087],'特效',4.3,'增加施加攻击特效的机会，后续可以围绕特效出装。');
rule(1152,[1041,1353,1181,2102],4.2,'心之钢叠起来后，生命值能继续放大输出或坦度。');
rule(1314,'护盾',3.3,'更容易主动触发护盾，接着打出短时间的强化输出。');
rule(1088,'终极',3.3,'第二次大招提供新的触发机会，留意各自的冷却时间。');
rule('终极',[3055,3118],2.4,'缩短大招空窗期，下一波团更容易带着关键技能进场。');
rule(3149,'援护',4,'一次施法覆盖更多队友，治疗或护盾触发机会增加。');
rule(1045,'灼烧',3.8,'更多灼烧来源可以帮助基础技能更快转好。');
rule(2141,2140,4,'贪欲九头蛇本来就是合成任务的一环。');
rule(1361,1319,4,'两件献祭装都在任务里，成装前就能利用献祭效果。');
rule(1092,'灼烧',3.5,'灼烧提供可暴击的持续伤害来源。');
rule(2127,'附伤',3.7,'强化自带的额外伤害能受益于大师铸就。');
rule(1015,'回复',3,'持续回复可以转为对附近敌人的额外伤害。');
rule(1026,'移速',2.5,'维持移速优势，更容易打出额外伤害。');
rule(1081,'移速',2.8,'高移速能继续转为攻速，方便边走边打。');
rule(1098,'急速',3.4,'技能急速同时换来移速，拉扯空间更大。');
rule(3060,'急速',3.3,'技能急速能强化指定技能单次伤害，注意它不再靠急速减冷却。');
rule([1324,3049],'护甲',3,'额外抗性还能提供第二份收益，优先补有护甲的装备。');
rule(3052,'射程',3,'增大最远攻击距离，留在射程边缘触发增伤。');
rule(1336,'暴击',2.3,'沿用暴击装备路线，有机会更早发挥无尽的收益。');
rule(1311,[3036,3051],3,'额外法力或耗蓝护盾可以配合高蓝耗的施法节奏。');
rule(1996,[1058,3048,3078,3129],3,'施法后衔接普攻，一次穿插能利用多种特效。');
rule('法强','法强收益',2.8,'已有法强路线能直接放大额外收益。');
rule('生命','生命收益',2.8,'已有的生命成长可以继续转化为伤害、护盾或回复。');
rule('暴击','暴伤',2.6,'暴击率与暴击收益能互相补足。');
rule('普攻','特效',2.4,'连续普攻能更频繁地触发攻击特效。');
rule('保护','援护',2.8,'强化队友的同时，还能从治疗和护盾触发额外效果。');
rule('控制','控制',2.3,'同一次定身或缚地可以触发两种强化。');
rule('位移','位移',2.4,'两张强化都围绕位移，进出战场时能一起触发。');
rule('技能','施法',1.8,'基础技能转得更快，有更多施法触发机会。');
rule('狙击','狙击',2.3,'都适合远程技能消耗，先拉开距离再出手。');
rule('雪球','切入',2.2,'雪球提供进场途径，方便贴近后触发范围效果。');
rule('雪球','雪球',2.2,'两种强化都作用于雪球，命中后再决定是否跟进。');
rule('普攻','射程',1.6,'输出距离越安全，持续普攻的时间越长。');
rule('近战','生命',1.6,'额外血量让你贴住对手的时间更长。');
rule('护盾','切入',1.5,'进场后更有机会扛住第一波反击。');
rule('穿透','伤害',1.4,'围绕伤害和穿透配装，适合集中火力。');
rule([1002],[1318,3150,1996,2143],2.1,'装备急速有助于缩短这件装备的触发间隔。');
const byPair=new Map();
for(let [X,Y,p,msg] of links)for(let x of X)for(let y of Y)if(x!==y){
  const k=Math.min(x,y)*20000+Math.max(x,y),old=byPair.get(k);
  if(!old||(p<0&&p<old.p)||(old.p>0&&p>old.p))byPair.set(k,{p,msg});
}
function assess(h,a,owned=[],mode='mix'){
  const [n,w]=DB.s[h]?.[a]||[0,0],raw=n?w/n:null,base=baseWR(h);
  const edges=owned.filter(x=>x!==a&&known(a)&&known(x)).map(x=>({x,...byPair.get(Math.min(x,a)*20000+Math.max(x,a))})).filter(o=>o.p).sort((a,b)=>a.p<0||b.p<0?a.p-b.p:b.p-a.p);
  const sum=edges.reduce((r,l)=>r+l.p,0),bonus=Math.min(6,Math.max(-16,sum)),blocked=edges.some(t=>t.p<=-9);
  const reliable=n>=3000 && !owned.includes(a);
  const smoothed=100*(w-base*n)/(n+3000);
  const score=mode==='stats'?smoothed:smoothed+bonus;
  return {a,h,n,w,raw,base,delta:n?100*(raw-base):null,edges,bonus,blocked,score,smoothed,reliable,eligible:reliable&&(!blocked||mode==='stats')};
}
function bestOf(list){return list.filter(o=>o?.eligible).sort((a,b)=>b.score-a.score||b.n-a.n)[0]}
// A grade describes this card on the current scoring scale. It neither changes
// the measured rate nor forces a winner among the three cards.
const grades={S:'优先',A:'推荐',B:'可选',C:'慎选'};
function grade(r,uncertain=false){
  if(!r?.eligible||uncertain||!Number.isFinite(r.score))return '';
  return r.score>=4?'S':r.score>=1.5?'A':r.score>=-1.5?'B':'C';
}
function liveHeroId(payload){
  // Match only exact, unique names. Fuzzy search is for the manual picker.
  if(!payload||typeof payload!=='object')return 0;
  const clean=x=>typeof x==='string'&&x.length<=120?x.toLowerCase().replace(/^game_character_displayname_/,'').replace(/[’' .·&-]/g,''):'';
  const raw=clean(payload.rawChampionName),local=clean(payload.championName);
  const aliases={wukong:'monkeyking',renataglasc:'renata',nunuandwillump:'nunu',nunuwillump:'nunu',jarvan4:'jarvaniv'};
  const matches=[raw,local].filter(Boolean).map(name=>{
    const key=Object.hasOwn(aliases,name)?aliases[name]:name;
    return heroIDs.filter(h=>H[h].slice(0,3).some(n=>clean(n)===key));
  });
  const unique=new Set(matches.flat());
  return unique.size===1?[...unique][0]:0;
}
const need={1152:[3084],1156:[3089,3157],1318:[3157],1319:[3068],1320:[6676],1336:[3031],1361:[3068,6664],1379:[124011],2140:[3074],2141:[3074,3748,6698],2143:[6610],2157:[6333],3150:[4646]};
// Prefer an existing three-item route before adapting for explicit item requirements.
const traits={
  '普攻':['AttackSpeed','攻速'],'特效':['OnHit','攻击特效'],'暴击':['CriticalStrike','暴击率'],
  '生命':['Health','生命值'],'生命收益':['Health','生命值'],'护甲':['Armor','护甲'],
  '法强':['SpellDamage','法强'],'法强收益':['SpellDamage','法强'],'技能':['AbilityHaste','技能急速'],
  '保护':['ManaRegen','回蓝辅助装'],'援护':['ManaRegen','回蓝辅助装'],'移速':['NonbootsMovement','移速']
};
const directTypes={1002:['Active','主动效果'],1029:['OnHit','攻击特效'],1048:['SpellDamage','法强'],1056:['Mana','法力值'],1098:['AbilityHaste','技能急速'],1152:['Health','生命值'],1311:['Mana','法力值'],2018:['AbilityHaste','技能急速'],3018:['CriticalStrike','暴击率'],3049:['Armor','护甲'],3051:['Mana','法力值'],3060:['AbilityHaste','技能急速'],3264:['MagicResist','魔抗'],3265:['Armor','护甲']};
function routeFit(cards,b){
 let weight=0,details=[];
 for(let a of cards){
  const t=directTypes[a]||tags[a].map(g=>traits[g]).find(Boolean);
  if(!t)continue;
  const n=b[0].filter(i=>DB.t[i]?.includes(t[0])).length;
  if(n){weight+=n;details.push(t[1])}
 }
 return {weight,details:[...new Set(details)]};
}
function plan(h,cards){
  if(!DB.b[h]?.length)return {route:[],notes:['当前版本尚无可用的三件套统计。'],all:[],req:[]};
  cards=cards.filter(a=>known(a)&&(!need[a]||need[a].every(sameItem)));
  let req=[],notes=[],fate=null;
  for(let a of cards){
    if(need[a])req.push(...need[a]);
    if(a===1996){
      const options=[3078,3100,6662],usual=DB.b[h].flatMap(r=>r[0]).find(x=>options.includes(x));
      if(usual)req.push(usual);else notes.push('耀光升级可搭配三相之力、巫妖之祸或冰脉护手，按流派选一件。');
    }
    if(a===3081&&DB.f[h]?.length){fate=DB.f[h][0];req.unshift(fate[0]);notes.push('命运之武器首件参考 '+I[fate[0]]+'，专属样本 '+integer(fate[1])+' 场，胜率 '+pct(fate[2]/fate[1])+'。')}
  }
  req=[...new Set(req)];
  if(req.includes(3084))req=[3084,...req.filter(x=>x!==3084)];
  if(req.includes(6664)&&cards.includes(1319)&&!cards.includes(1361))req=req.filter(x=>x!==3068);
  const arr=DB.b[h].map((b,i)=>({b,i,affinity:routeFit(cards,b),fit:req.reduce((r,x)=>r+(b[0].includes(x)?1:0),0)})).sort((a,b)=>b.fit-a.fit||b.affinity.weight-a.affinity.weight||a.i-b.i);
  if(!req.length&&arr[0].affinity.weight>0&&arr.some(r=>r.affinity.weight<arr[0].affinity.weight))notes.push('已按强化偏向，优先展示含'+arr[0].affinity.details.slice(0,2).join('和')+'的统计路线。');
  const normal=arr[0].b, same=normal[0].slice(),missing=req.filter(x=>!same.includes(x));
  let route=[...same];
  if(req.length){
    if(missing.length||fate||req.includes(3084)||cards.includes(2141)||cards.includes(1361)){
      const family=[[3078,3100,6662],[3074,6698,3748,6631],[3068,6664],[3033,3036,6694,3071]];
      const rest=route.filter(x=>!req.includes(x)&&!family.some(g=>g.includes(x)&&req.some(y=>g.includes(y))));
      if(cards.includes(1156)&&req.length<=2&&!req.includes(3084)&&!fate&&rest.length)route=[rest[0],...req,...rest.slice(1)];
      else if(req.length===1&&!fate&&![3084,3068,4646,6676].includes(req[0])&&rest.length)route=[rest[0],req[0],...rest.slice(1)];
      else route=[...req,...rest];
      route=route.slice(0,3);
    }
    if(route.length<3){
      for(let b of DB.b[h])for(let it of b[0]){
        if(route.length<3&&!route.includes(it)&&![3078,3100,6662,3074,6698,3748,6631,3068,6664].includes(it))route.push(it);
      }
    }
    const omitted=req.filter(x=>!route.includes(x));
    if(omitted.length)notes.push('剩余需求或互斥装备请核对：'+omitted.map(x=>I[x]).join('、')+'。');
  }
  if(cards.includes(1004)&&route.includes(3118)){
    const other=[6655,2503,3135].find(it=>sameItem(it)&&!route.includes(it));
    if(other){route=route.map(it=>it===3118?other:it);notes.push('回归基本功禁用大招，已将残疫换成'+I[other]+'。')}
  }
  if(cards.includes(1156))notes.push('巫师帽任务需要同时持有帽子和中娅。');
  if(cards.includes(1152))notes.push('尽早叠心之钢，后期拿到时先看剩余时间。');
  if(cards.includes(1361))notes.push('任务路线按日炎与璀璨合成考虑。');
  if(cards.includes(2141))notes.push('九头蛇合成任务需要三种九头蛇。');
  const actual=DB.b[h].find(b=>b[0].join()===route.join());
  return {route,notes,actual,req,normal,all:DB.b[h],band:DB.all.includes(String(h))||DB.band==='all'?'全体':DB.band==='unknown'?'数据源默认分组':'前 5% 分组'};
}
function examples(h){
  const seed=h===84?[1048,1344,1027]:h===222?[1225,1081,1079]:[];
  if(seed.length&&seed.every(a=>known(a)&&DB.s[h][a]))return seed;
  const options=augIDs.filter(a=>A[a][1]==='p'&&DB.s[h][a]?.[0]>=3000).sort((a,b)=>DB.s[h][b][0]-DB.s[h][a][0]);
  return [...options,null,null,null].slice(0,3);
}
function trialIDs(){return [1048,1344,1027].every(known)?[1048,1344,1027]:augIDs.slice(0,3)}
