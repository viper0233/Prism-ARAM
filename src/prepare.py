"""Build a private, offline statistical snapshot. Pass the dataset directory as argv[1]."""
from pathlib import Path
import sys,json,hashlib,ctypes as c,re
P=Path(__file__).parent
R=Path(sys.argv[1])
latest=json.loads((R/'latest.json').read_text())
def load(name):
    fn=name+'.json'
    data=(R/fn).read_bytes()
    assert hashlib.sha256(data).hexdigest()==latest['files'][fn]['sha256'],fn
    return json.loads(data)
meta,heroes,au,st,items,builds,spec=map(load,'meta heroes augments hero_augments item_metadata core_builds hero_augment_items'.split())
assert latest['seq']==29 and latest['mode']=='normal' and set(st)==set(builds)==set(heroes)
assert sum(v['games'] for v in heroes.values())==10*meta['matches']['valid']
assert sum(v['wins'] for v in heroes.values())==5*meta['matches']['valid']
assert all(v['games']>=v['wins']>=0 and v['games']>0 and abs(v['wins']/v['games']-v['win_rate'])<0.000001 for x in st.values() for v in x.values())
# Use ICU transliteration offline to add Pinyin keyboard search.
icu=c.CDLL('libicui18n.so.76')
def w(x):return c.create_string_buffer(x.encode('utf-16-le')+b'\0\0',1024)
err=c.c_int(0)
icu.utrans_openU_76.restype=c.c_void_p
tr=c.c_void_p(icu.utrans_openU_76(w('Han-Latin; Latin-ASCII; Lower'),-1,0,None,0,None,c.byref(err)))
assert tr and err.value<=0
def py(x):
    buf=w(x)
    n=c.c_int(len(x));l=c.c_int(n.value)
    icu.utrans_transUChars_76(tr,buf,c.byref(n),512,0,c.byref(l),c.byref(err))
    assert err.value<=0
    words=re.findall('[a-z0-9]+',buf.raw[:n.value*2].decode('utf-16-le'))
    return ''.join(words)+' '+''.join(q[0] for q in words)
slugs='''1 annie 2 olaf 3 galio 4 twistedfate 5 xinzhao 6 urgot 7 leblanc 8 vladimir 9 fiddlesticks 10 kayle 11 masteryi 12 alistar 13 ryze 14 sion 15 sivir 16 soraka 17 teemo 18 tristana 19 warwick 20 nunu 21 missfortune 22 ashe 23 tryndamere 24 jax 25 morgana 26 zilean 27 singed 28 evelynn 29 twitch 30 karthus 31 chogath 32 amumu 33 rammus 34 anivia 35 shaco 36 drmundo 37 sona 38 kassadin 39 irelia 40 janna 41 gangplank 42 corki 43 karma 44 taric 45 veigar 48 trundle 50 swain 51 caitlyn 53 blitzcrank 54 malphite 55 katarina 56 nocturne 57 maokai 58 renekton 59 jarvaniv 60 elise 61 orianna 62 monkeyking 63 brand 64 leesin 67 vayne 68 rumble 69 cassiopeia 72 skarner 74 heimerdinger 75 nasus 76 nidalee 77 udyr 78 poppy 79 gragas 80 pantheon 81 ezreal 82 mordekaiser 83 yorick 84 akali 85 kennen 86 garen 89 leona 90 malzahar 91 talon 92 riven 96 kogmaw 98 shen 99 lux 101 xerath 102 shyvana 103 ahri 104 graves 105 fizz 106 volibear 107 rengar 110 varus 111 nautilus 112 viktor 113 sejuani 114 fiora 115 ziggs 117 lulu 119 draven 120 hecarim 121 khazix 122 darius 126 jayce 127 lissandra 131 diana 133 quinn 134 syndra 136 aurelionsol 141 kayn 142 zoe 143 zyra 145 kaisa 147 seraphine 150 gnar 154 zac 157 yasuo 161 velkoz 163 taliyah 164 camille 166 akshan 200 belveth 201 braum 202 jhin 203 kindred 221 zeri 222 jinx 223 tahmkench 233 briar 234 viego 235 senna 236 lucian 238 zed 240 kled 245 ekko 246 qiyana 254 vi 266 aatrox 267 nami 268 azir 350 yuumi 360 samira 412 thresh 420 illaoi 421 reksai 427 ivern 429 kalista 432 bard 497 rakan 498 xayah 516 ornn 517 sylas 518 neeko 523 aphelios 526 rell 555 pyke 711 vex 777 yone 799 ambessa 800 mel 804 yunara 805 locke 875 sett 876 lillia 887 gwen 888 renata 893 aurora 895 nilah 897 ksante 901 smolder 902 milio 904 zaahen 910 hwei 950 naafiri'''.split()
slug=dict(zip(slugs[0::2],slugs[1::2]))
aliases='''1 火女 3 石像鬼 4 卡牌 5 菊花 6 螃蟹 7 妖姬 8 吸血鬼 9 稻草人 10 天使 11 剑圣js 12 牛头老牛 13 光头 14 老司机塞恩 15 轮子妈 16 奶妈星妈 17 蘑菇 18 小炮 19 狼人 20 雪人 21 女枪mf好运姐 22 寒冰 23 蛮王 24 武器 26 时光 27 炼金 28 寡妇 29 老鼠 30 死歌 31 大虫子 33 龙龟 34 冰鸟 35 小丑 36 蒙多 37 琴女 38 卡萨丁 39 刀妹 40 风女 41 船长 42 飞机 43 扇子妈 44 宝石 45 小法师 48 巨魔 50 乌鸦 51 女警 53 机器人 54 石头人 55 卡特 56 梦魇 57 大树 58 鳄鱼 59 皇子 60 蜘蛛 61 发条 62 猴子wukong 63 火男 64 瞎子盲僧 67 vn 68 兰博 69 蛇女 72 蝎子 74 大头 75 狗头 76 豹女 77 乌迪尔 78 波比 79 酒桶 81 ez黄毛 82 铁男 83 掘墓 84 阿卡利akl 85 电耗子 86 德玛 89 日女曙光 90 蚂蚱 91 男刀 92 瑞文 96 大嘴 98 腰子 99 光辉 101 棺材板 102 龙女 103 狐狸 104 男枪 105 小鱼人 106 狗熊 107 狮子狗 110 维鲁斯 111 泰坦 112 三只手 113 猪妹 114 剑姬 115 炸弹人 117 露露 120 人马 121 螳螂 122 诺手 127 冰女 131 皎月 134 球女 136 龙王 143 荆棘 145 卡莎 147 歌姬 157 风男快乐风男 161 大眼 163 岩雀 164 青钢影 200 虚空女皇 202 烬瘸子 222 金克斯jinx 223 蛤蟆 233 贝蕾亚 234 破败王 236 卢仙奥巴马 254 拳女 266 剑魔 268 沙皇 350 猫咪 420 触手妈 421 挖掘机 429 滑板鞋 516 羊 523 月男 555 派克 777 永恩 799 狼母 875 腕豪劲夫 887 剪刀妹 888 烈娜塔 897 黑哥 901 小火龙 902 火娃 910 画师 950 狗子''' .split()
alias=dict(zip(aliases[::2],aliases[1::2]))
assert set(slug)==set(heroes),set(heroes)-slug.keys()
H={}
for k,v in heroes.items():
    extra=alias.get(k,'')
    H[k]=[v['name'], v['title'],slug[k],extra+' '+py(v['name'])+' '+py(v['title'])+' '+py(extra),v['games'],v['wins']]
A={k:[v['name'],v['rarity'][0],py(v['name'])] for k,v in au.items()}
A['1337']=['尊我为王','p',py('尊我为王')]
A['9998']=['刃下生风','s',py('刃下生风')]
S={k:{aid:[x['games'],x['wins']] for aid,x in a.items()} for k,a in st.items()}
B={k:[[[int(i) for i in r['items']],r['games'],r['wins'],r['ordered']] for r in rows] for k,rows in builds.items()}
F={k:[[int(v['item']),v['games'],v['wins']] for v in spec[k].get('3081',{}).get('items',[])] for k in spec}
I={k:v['name'] for k,v in items.items()}
assert all(str(it) in I for builds in B.values() for b in builds for it in b[0])
assert all(str(it[0]) in I for opts in F.values() for it in opts)
T={k:v["types"] for k,v in items.items() if v["name"] and v.get("types")}
D=dict(seq=latest['seq'],snapshot_at=latest['snapshot_at'],band=meta['components']['core']['default_band'],t=T,h=H,a=A,s=S,b=B,i=I,f=F,all=meta['components']['core']['all_fallback_heroes'],patch=latest['patch'],date=latest['snapshot_at'][:10],matches=meta['matches']['valid'])
(P/'data.js').write_text('const shipped='+json.dumps(D,ensure_ascii=False,separators=(',',':'))+';\nlet DB=shipped;\nif(typeof module!=="undefined"&&module.exports)module.exports=shipped;\n',encoding='utf-8')
print('snapshot',len(H),len(A),sum(len(v) for v in S.values()),sum(len(v) for v in B.values()),H['84'],A['1048'])
