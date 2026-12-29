/* Exercise the WinHTTP boundary offline. No game client or socket is opened. */
#include "../src/native/host.c"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define CHECK(x) do{if(!(x)){fprintf(stderr,"Hero test failed at %d: %s\n",__LINE__,#x);exit(1);}}while(0)
static const char *active,*roster,*cursor;
static int requests,opened,closed,blocks,options,sends,mode;
static char body[HERO_REPLY_SIZE];
static U ticks;
enum {NORMAL,BAD_STATUS,REDIRECT,OFFLINE,TOO_LONG,TOO_SLOW,BAD_UTF8,REJECT_OPTION,HUGE_LIST};
static int equalW(S a,S b){
 while(*a&&*a==*b){a++;b++;}
 return *a==*b;
}
P HeapAlloc(P h,D flags,U size){(void)h;CHECK(flags==8&&size==HERO_PLAYER_LIMIT+1);blocks++;return calloc(1,size);}
int HeapFree(P h,D flags,P p){(void)h;CHECK(!flags&&blocks==1);blocks--;free(p);return 1;}
int MultiByteToWideChar(D cp,D flags,const char *s,int count,W *out,int size){
 CHECK(cp==65001&&flags==8&&count==(int)strlen(s)&&!out&&!size);return mode==BAD_UTF8?0:count;
}
U GetTickCount64(void){return ticks;}
P WinHttpOpen(S agent,D proxy,S host,S skip,D flags){
 CHECK(agent&&proxy==1&&!host&&!skip&&!flags);
 opened++;return (P)1;
}
int WinHttpSetTimeouts(P s,int resolve,int connect,int tx,int rx){
 CHECK(s==(P)1&&resolve>0&&resolve<=500&&connect>0&&connect<=500&&tx>0&&tx<=500&&rx>0&&rx<=500);
 return 1;
}
P WinHttpConnect(P s,S host,W port,D reserved){
 CHECK(s==(P)1&&equalW(host,L"127.0.0.1")&&port==2999&&!reserved);
 opened++;return (P)2;
}
P WinHttpOpenRequest(P c,S method,S path,S version,S ref,S *types,D flags){
 CHECK(c==(P)2&&equalW(method,L"GET")&&!version&&!ref&&!types&&flags==0x00800000);
 CHECK(requests<2&&equalW(path,requests?L"/liveclientdata/playerlist":L"/liveclientdata/activeplayername"));
 options=0;cursor=requests++?roster:active;opened++;return (P)3;
}
int WinHttpSetOption(P h,D option,P value,D size){
 CHECK(size==4);
 if(h==(P)1){CHECK(option==4&&*(D*)value==1);return 1;}
 CHECK(h==(P)3);
 if(option==63){CHECK(*(D*)value==7);options|=1;}
 else{CHECK(option==31&&*(D*)value==0x1100);options|=2;}
 return mode!=REJECT_OPTION;
}
int WinHttpSendRequest(P h,S hdr,D n,P data,D len,D total,U context){
 CHECK(h==(P)3&&options==3&&!hdr&&!n&&!data&&!len&&!total&&!context);
 return mode!=OFFLINE;
}
int WinHttpReceiveResponse(P h,P reserved){CHECK(h==(P)3&&!reserved);return 1;}
int WinHttpQueryHeaders(P h,D info,S name,P out,D *size,D *index){
 CHECK(h==(P)3&&info==(19|0x20000000)&&!name&&*size==4&&!index);
 *(D*)out=mode==BAD_STATUS?404:mode==REDIRECT?302:200;return 1;
}
int WinHttpReadData(P h,P dest,D cap,D *readBytes){
 CHECK(h==(P)3&&cap>0&&cap<=(requests==1?HERO_NAME_LIMIT:HERO_PLAYER_LIMIT)+1);
 if(mode==TOO_LONG||(mode==HUGE_LIST&&requests==2)){
  memset(dest,'X',cap);*readBytes=cap;return 1;
 }
 if(mode==TOO_SLOW)ticks+=2000;
 D n=(D)strlen(cursor);if(n>7)n=7;
 CHECK(n<=cap);memcpy(dest,cursor,n);cursor+=n;*readBytes=n;return 1;
}
int WinHttpCloseHandle(P h){CHECK(h==(P)1||h==(P)2||h==(P)3);closed++;return 1;}
int send(U sock,const char *buf,int n,int flags){
 CHECK(sock==77&&!flags&&n>0);
 if(!sends){
  CHECK(strstr(buf,"Cache-Control: no-store")&&strstr(buf,"application/json"));
 }else{
  CHECK(sends==1&&n<(int)sizeof body);
  memcpy(body,buf,n);body[n]=0;
 }
 sends++;return n;
}
static void verify(const char *a,const char *players,int failure,int calls,const char *expect){
 active=a;roster=players;mode=failure;ticks=1000;
 requests=opened=closed=sends=0;
 serveHero(77);
 CHECK(requests==calls&&opened==closed&&!blocks&&sends==2);
 CHECK(same(body,expect));
}
int main(void){
 const char *pick="{\"championName\":\"阿卡丽\",\"rawChampionName\":\"game_character_displayname_Akali\"}";
 const char *list=" [ {\"championName\":\"Jinx\",\"riotId\":\"棱镜#EUW\",\"summonerName\":\"棱镜\"},"
  "{\"items\":[{\"riotId\":\"other\",\"championName\":\"Fake\"},null,true,false,0,-0.123e+3],"
  "\"riotId\":\"\\u68f1\\u955c#CN1\",\"riotIdGameName\":\"棱镜\",\"riotIdTagLine\":\"CN1\","
  "\"rawChampionName\":\"game_character_displayname_Akali\",\"championName\":\"\\u963f卡丽\"}] \r\n";
 const char *name=" \"棱镜#CN1\"\n";
 verify(name,list,NORMAL,2,pick);
 verify("\"棱镜\"",list,NORMAL,2,"{}"); /* same name on both teams */
 verify("\"other\"",list,NORMAL,2,"{}"); /* nested field */
 verify("\"棱镜#KR\"",list,NORMAL,2,"{}");
 verify("\"\\u68f1镜\"","[{\"summonerName\":\"棱镜\",\"championName\":\"卡莎\"}]",NORMAL,2,
  "{\"championName\":\"卡莎\",\"rawChampionName\":\"\"}");
 verify("\"Riot Tuxedo#TXC1\"","[{\"riotIdGameName\":\"Riot Tuxedo\",\"riotIdTagLine\":\"TXC1\",\"rawChampionName\":\"game_character_displayname_Annie\"}]",
  NORMAL,2,"{\"championName\":\"\",\"rawChampionName\":\"game_character_displayname_Annie\"}");
 verify("\"Hi\\ud83c\\udf19\"","[{\"riotIdGameName\":\"Hi🌙\",\"championName\":\"Kai'Sa\"}]",NORMAL,2,
  "{\"championName\":\"Kai'Sa\",\"rawChampionName\":\"\"}");
 verify(name,"[{\"riotId\":\"棱镜#CN1\",\"championName\":\"A\"},{\"riotId\":\"棱镜#CN1\",\"championName\":\"B\"}]",NORMAL,2,"{}");
 verify(name,"[{\"riotId\":\"棱镜#CN1\",\"championName\":\"A\",\"championName\":\"B\"}]",NORMAL,2,"{}");
 verify(name,"[{\"riotId\":\"棱镜#CN1\",\"championName\":\"A\\\"B\"}]",NORMAL,2,"{}");
 verify(name,"[{\"riotId\":\"棱镜#CN1\",\"championName\":\"A\"}] trailing",NORMAL,2,"{}");
 verify(name,"[{\"riotId\":\"棱镜#CN1\",\"championName\":\"A\"},",NORMAL,2,"{}");
 verify(name,"[{\"summonerName\":\"棱镜\",\"championName\":\"A\"}]",NORMAL,2,"{}");
 verify(name,"[{\"riotId\":\"棱镜#CN1\",\"riotIdTagLine\":\"EUW\",\"championName\":\"A\"}]",NORMAL,2,"{}");
 verify(name,"[{\"summonerName\":\"棱镜#CN1\",\"championName\":\"阿卡丽\"}]",NORMAL,2,
  "{\"championName\":\"阿卡丽\",\"rawChampionName\":\"\"}");
 verify("\"\\uDABC\"",list,NORMAL,1,"{}");
 verify("\"\" ",list,NORMAL,1,"{}");
 verify("\"n\" extra",list,NORMAL,1,"{}");
 verify("{}",list,NORMAL,1,"{}");
 for(int f=BAD_STATUS;f<=HUGE_LIST;f++)verify(name,list,f,f==HUGE_LIST?2:1,"{}");
 puts("Local hero transport, unique identity, minimized response and failure tests passed.");
 return 0;
}
