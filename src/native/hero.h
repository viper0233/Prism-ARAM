/* Riot Live Client Data API. Both routes and the connection address are fixed.
 * Only the two champion fields of one unambiguous player leave this worker.
 * https://developer.riotgames.com/docs/lol#live-client-data-api */
#define HERO_PLAYER_LIMIT (192u*1024)
#define HERO_NAME_LIMIT 1024u
#define HERO_FIELD_LIMIT 160
#define HERO_REPLY_SIZE (2*HERO_FIELD_LIMIT+64)

/* Decode a bounded, NUL-terminated UTF-8 JSON response in place. Only direct
 * player properties can identify a player; never search nested runes/items. */
static char *jsonSpace(char *p){
 while(*p==' '||*p=='\t'||*p=='\n'||*p=='\r')p++;
 return p;
}
static int jsonHex(char **at){
 int n=0;
 for(int j=0;j<4;j++){
  int d=nibble(**at);if(d<0)return -1;
  n=n*16+d;(*at)++;
 }
 return n;
}
static char *jsonString(char **at){
 char *p=jsonSpace(*at);
 if(*p!='"')return 0;
 char *s=++p,*out=s;
 while(*p!='"'){
  if((B)*p<32)return 0;
  if(*p!='\\'){*out++=*p++;continue;}
  char c=*++p;if(!c)return 0;
  p++;
  if(c=='"'||c=='/'||c=='\\'){*out++=c;continue;}
  if(c=='b'||c=='f'||c=='n'||c=='r'||c=='t'){
   /* Controls never qualify in player or hero fields. */
   *out++='\n';continue;
  }
  if(c!='u')return 0;
  int u=jsonHex(&p);if(u<=0)return 0;
  if(u>=0xd800&&u<=0xdbff){
   if(!starts(p,"\\u"))return 0;
   p+=2;int lo=jsonHex(&p);if(lo<0xdc00||lo>0xdfff)return 0;
   u=0x10000+((u-0xd800)<<10)+lo-0xdc00;
  }else if(u>=0xdc00&&u<=0xdfff)return 0;
  if(u<128){*out++=(char)u;continue;}
  if(u<2048)*out++=(char)(0xc0|(u>>6));
  else{
   if(u<65536)*out++=(char)(0xe0|(u>>12));
   else{*out++=(char)(0xf0|(u>>18));*out++=(char)(0x80|((u>>12)&63));}
   *out++=(char)(0x80|((u>>6)&63));
  }
  *out++=(char)(0x80|(u&63));
 }
 *out=0;*at=jsonSpace(p+1);return s;
}
static int jsonDigit(char c){return c>='0'&&c<='9';}
static char *jsonNumber(char *p){
 if(*p=='-')p++;
 if(!jsonDigit(*p))return 0;
 if(*p=='0')p++;else while(jsonDigit(*p))p++;
 if(*p=='.'){
  p++;if(!jsonDigit(*p))return 0;
  while(jsonDigit(*p))p++;
 }
 if(*p=='e'||*p=='E'){
  p++;if(*p=='+'||*p=='-')p++;
  if(!jsonDigit(*p))return 0;
  while(jsonDigit(*p))p++;
 }
 return p;
}
enum {RIOT_ID,GAME_NAME,TAG_LINE,SUMMONER,CHAMPION,RAW_CHAMPION,N_FIELDS};
static int heroField(const char *s){
 if(length(s)>HERO_FIELD_LIMIT)return 0;
 for(;*s;s++)if((B)*s<32||*s==127)return 0;
 return 1;
}
static char *jsonValue(char *p,int depth,char **fields){
 if(depth>16)return 0;
 p=jsonSpace(p);
 if(*p=='"')return jsonString(&p)?p:0;
 if(starts(p,"null")||starts(p,"true"))return p+4;
 if(starts(p,"false"))return p+5;
 if(*p!='{'&&*p!='[')return jsonNumber(p);
 char close=*p=='{'?'}':']';
 p=jsonSpace(p+1);
 if(*p==close)return p+1;
 for(;;){
  int field=-1;
  if(close=='}'){
   char *k=jsonString(&p);if(!k||*p!=':')return 0;
   p=jsonSpace(p+1);
   if(fields){
    const char *keys[N_FIELDS]={"riotId","riotIdGameName","riotIdTagLine","summonerName","championName","rawChampionName"};
    for(int i=0;i<N_FIELDS;i++)if(same(k,keys[i]))field=i;
   }
  }
  if(field>=0){
   if(fields[field])return 0;
   char *v=jsonString(&p);
   if(!v||!heroField(v))return 0;
   fields[field]=v;
  }else{
   p=jsonValue(p,depth+1,0);if(!p)return 0;
   p=jsonSpace(p);
  }
  if(*p==close)return p+1;
  if(*p!=',')return 0;
  p=jsonSpace(p+1);
 }
}
static int heroMatch(const char *name,const char *tag,char **f){
 if(tag){
  /* A tagged ID must never fall back to a bare display name. */
  int game=f[GAME_NAME]&&*f[GAME_NAME],line=f[TAG_LINE]&&*f[TAG_LINE];
  if(game&&(length(f[GAME_NAME])!=tag-name||!starts(name,f[GAME_NAME])))return 0;
  if(line&&!same(tag+1,f[TAG_LINE]))return 0;
  if(f[RIOT_ID]&&*f[RIOT_ID])return same(name,f[RIOT_ID]);
  return (game&&line)||(f[SUMMONER]&&same(name,f[SUMMONER]));
 }
 /* Legacy installations can supply an untagged name. Count each row once. */
 for(int j=0;j<N_FIELDS;j++){
  if(j!=RIOT_ID&&j!=GAME_NAME&&j!=SUMMONER)continue;
  if(f[j]&&starts(f[j],name)&&(!f[j][length(name)]||f[j][length(name)]=='#'))return 1;
 }
 return 0;
}
static int heroSafe(const char *s){
 /* Already length-bounded and control-free. Do not reflect arbitrary JSON. */
 for(;*s;s++)if(*s=='"'||*s=='\\'||*s=='#'||*s=='<'||*s=='>')return 0;
 return 1;
}
static int heroSelect(const char *name,char *players,char *out){
 const char *tag=0,*champion=0,*raw=0;
 if(!*name||*name==' '||name[length(name)-1]==' ')return 0;
 for(const char *q=name;*q;q++)if(*q=='#'){
  if(tag||q==name||!q[1])return 0;
  tag=q;
 }
 char *p=jsonSpace(players);if(*p!='[')return 0;
 p=jsonSpace(p+1);
 for(int count=0;count<32;count++){
  char *f[N_FIELDS]={0};
  if(*p!='{')return 0;
  p=jsonValue(p,0,f);if(!p)return 0;
  if(heroMatch(name,tag,f)){
   if(champion)return 0;
   champion=f[CHAMPION]?f[CHAMPION]:"";
   raw=f[RAW_CHAMPION]?f[RAW_CHAMPION]:"";
   if((!*champion&&!*raw)||!heroSafe(champion)||!heroSafe(raw))return 0;
  }
  p=jsonSpace(p);
  if(*p==']'){
   if(*jsonSpace(p+1)||!champion)return 0;
   char *end=append(out,"{\"championName\":\"");
   end=append(append(end,champion),"\",\"rawChampionName\":\"");
   append(append(end,raw),"\"}");return 1;
  }
  if(*p!=',')return 0;
  p=jsonSpace(p+1);
 }
 return 0;
}

/* Use only an explicit loopback connection, no system proxy, redirects,
 * authentication or cookies. Riot serves a local self-signed certificate.
 * The two exceptions (unknown CA and host name) apply only to these requests. */
static int heroRead(P connection,int list,char *buf,D limit,U start){
 S route=list?L"/liveclientdata/playerlist":L"/liveclientdata/activeplayername";
 P req=WinHttpOpenRequest(connection,L"GET",route,0,0,0,0x00800000);
 if(!req)return 0;
 D disabled=1|2|4,localCert=0x100|0x1000,status=0,size=sizeof status;
 int ok=WinHttpSetOption(req,63,&disabled,sizeof disabled)&&
        WinHttpSetOption(req,31,&localCert,sizeof localCert)&&
        WinHttpSendRequest(req,0,0,0,0,0,0)&&WinHttpReceiveResponse(req,0)&&
        WinHttpQueryHeaders(req,19|0x20000000,0,&status,&size,0)&&status==200;
 D used=0;
 while(ok){
  D n=0;
  if(GetTickCount64()-start>1400||!WinHttpReadData(req,buf+used,limit+1-used,&n)||n>limit-used){
   ok=0;break;
  }
  if(!n)break;
  used+=n;
 }
 WinHttpCloseHandle(req);
 buf[used]=0;
 return ok&&used&&(D)length(buf)==used&&MultiByteToWideChar(65001,8,buf,used,0,0)>0;
}
static void serveHero(U sock){
 char reply[HERO_REPLY_SIZE]="{}";
 U start=GetTickCount64();
 P session=WinHttpOpen(L"Prism",1,0,0,0);
 if(session){
  D attempts=1;
  if(WinHttpSetTimeouts(session,250,300,350,500)&&WinHttpSetOption(session,4,&attempts,sizeof attempts)){
   P conn=WinHttpConnect(session,L"127.0.0.1",2999,0);
   if(conn){
    char active[HERO_NAME_LIMIT+1];
    if(heroRead(conn,0,active,HERO_NAME_LIMIT,start)){
     char *p=active,*name=jsonString(&p);
     if(name&&*name&&!*p&&heroField(name)){
      char *players=allocate(HERO_PLAYER_LIMIT+1);
      if(players&&heroRead(conn,1,players,HERO_PLAYER_LIMIT,start))heroSelect(name,players,reply);
      release(players);
     }
    }
    WinHttpCloseHandle(conn);
   }
  }
  WinHttpCloseHandle(session);
 }
 response(sock,"application/json; charset=utf-8",reply,length(reply));
}
