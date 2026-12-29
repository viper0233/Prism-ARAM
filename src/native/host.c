/*
 * Prism. Standalone Win64 desktop companion. No game process handles, drivers,
 * hooks, injection or input synthesis. A hotkey reads one visible screen strip.
 * Front end runs locally, served only on 127.0.0.1 at a per-launch random URL.
 */
#include "win64.h"
extern const unsigned char page_begin[], page_end[];
#define RGB(r,g,b) ((r)|((g)<<8)|((b)<<16))
#define BGR(a) RGB(((a)>>16)&255,((a)>>8)&255,(a)&255)
#define WM_SHOW_RESULT 0x8011
#define WM_SET_KEY 0x8012
#define WM_HIDE_RESULT 0x8013
#define WM_READY 0x8014
#define WM_LEAVE 0x8015
static P wnd,heap,signal;
static U guard,server;
static volatile U lastSeen;
static volatile int waiting;
static int key=-1,ready=0,leaving=0,workers=0;
static char token[33],origin[70];
static W url[160],cmdline[260],exe[1024];
static P pending;
static D sentSize,sequence;
static int ox,oy,ow,oh;
typedef struct {D serial,best;W s[10][110];} Result;
static Result result,nextResult;
static U outLock;
static void *allocate(U n){return HeapAlloc(heap,8,n);}
static void release(void *p){if(p)HeapFree(heap,0,p);}
static int length(const char *s){int n=0;while(s[n])n++;return n;}
static int starts(const char *s,const char *prefix){while(*prefix)if(*s++!=*prefix++)return 0;return 1;}
static int same(const char *s,const char *b){return starts(s,b)&&s[length(b)]==0;}
static char *append(char *dest,const char *s){while(*s)*dest++=*s++;*dest=0;return dest;}
static char *number(char *p,D n){if(n>=10)p=number(p,n/10);*p++='0'+n%10;*p=0;return p;}
static D parse(const char *s){D n=0;while(*s>='0'&&*s<='9')n=n*10+(*s++-'0');return n;}
static int wide(W *w,int max,const char *s){return MultiByteToWideChar(65001,8,s,-1,w,max);}
static int nibble(int c){return c>='0'&&c<='9'?c-'0':c>='A'&&c<='F'?c-'A'+10:c>='a'&&c<='f'?c-'a'+10:-1;}
static int dec(W *out,char *data){
 char tmp[420];int len=0;
 while(*data&&len<419){
  int c=(B)*data++;
  if(c=='%'){if(!data[0]||!data[1])return 0;int a=nibble(data[0]),b=nibble(data[1]);if(a<0||b<0)return 0;c=a*16+b;data+=2;}
  if(c<32||c==127)return 0;
  tmp[len++]=c;
 }
 tmp[len]=0;return !*data&&wide(out,110,tmp);
}
static int readResult(char *s,Result *out){
 for(int i=0;i<12;i++){
  char *start=s;while(*s&&*s!='/')s++;
  if(!*s)return 0;
  *s++=0;
  if(!i)out->serial=parse(start);
  else if(i==1)out->best=parse(start);
  else if(!dec(out->s[i-2],start))return 0;
 }
 return same(s,"end")&&out->best<=3&&out->serial;
}
static int clamp(int n,int lo,int hi){return n<lo?lo:n>hi?hi:n;}
static void fatal(S msg){MessageBoxW(0,msg,L"棱镜 · 启动失败",0x10);ExitProcess(1);}
static void launch(){
 char address[145];char *p=append(address,"http://");p=append(p,origin);p=append(p,"/");p=append(p,token);append(p,"/");wide(url,160,address);
 char params[240];p=append(params,"--app=");p=append(p,address);append(p," --window-size=1220,868");
 wide(cmdline,260,params);
 S paths[]={L"%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe",L"%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe",L"%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe",L"%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"};
 for(int i=0;i<4;i++){
  D n=ExpandEnvironmentStringsW(paths[i],exe,1024);
  if(n&&n<=1024&&GetFileAttributesW(exe)!=0xffffffffu&&ShellExecuteW(0,L"open",exe,cmdline,0,1)>32)return;
 }
 if(ShellExecuteW(0,L"open",url,0,0,1)<=32)fatal(L"无法打开桌面窗口。请使用压缩包里的 Prism.html 手动查询。");
}
static int findApp(P target,L addr){
 W name[300];if(!IsWindowVisible(target))return 1;
 int len=GetWindowTextW(target,name,300);
 S needle=L"棱镜 · 海克斯大乱斗助手";
 for(int j=0;j<len;j++){
  int i=0;while(needle[i]&&i+j<len&&name[i+j]==needle[i])i++;
  if(!needle[i]){*(P*)addr=target;return 0;}
 }
 return 1;
}
static P appWindow(){P found=0;EnumWindows(findApp,(L)&found);return found;}
static void focusApp(){
 P target=appWindow();
 if(target){if(IsIconic(target))ShowWindow(target,9);SetForegroundWindow(target);}
}
static void enqueue(P data,D n){
 AcquireSRWLockExclusive(&guard);
 release(pending);pending=data;sentSize=n;SetEvent(signal);
 ReleaseSRWLockExclusive(&guard);
}
static void control(int take,int i){
 char *buf=allocate(80);if(!buf)return;
 char *p=append(buf,take?"take ":"edit ");p=number(p,result.serial);*p++=' ';p=number(p,i);
 enqueue(buf,(D)(p-buf));if(!take)focusApp();
}
static void rect(P dc,int x,int y,int w,int h,int c){
 Rect bounds={x,y,x+w,y+h};
 P brush=CreateSolidBrush(BGR(c));FillRect(dc,&bounds,brush);DeleteObject(brush);
}
static void label(P dc,S s,int x,int y,int w,int h,int font,int color,int weight){
 P f=CreateFontW(-font,0,0,0,weight,0,0,0,1,0,0,5,0,L"Microsoft YaHei UI");
 P prev=SelectObject(dc,f);SetTextColor(dc,BGR(color));
 Rect bounds={x,y,x+w,y+h};DrawTextW(dc,s,-1,&bounds,0x8025|0x800);
 SelectObject(dc,prev);DeleteObject(f);
}
static void paint(P handle){
 Paint ps;P dc=BeginPaint(handle,&ps);SetBkMode(dc,1);rect(dc,0,0,ow,oh,0x0c0f16);
 int col=ow/3,unit=oh/5,small=clamp(unit*57/100,12,20);
 S sides[]={L"左",L"中",L"右"};
 for(int j=0;j<3;j++){
  int x=col*j+1,w=col-2,hot=((D)j+1==result.best),color=hot?0x84edca:0xc8baff;
  rect(dc,x,0,w,oh,hot?0x14312e:0x191b2a);
  rect(dc,x,0,w,3,color);
  S pick=result.s[2+j*3][0]=='C'?L"相对优":L"首选";
  label(dc,hot?pick:sides[j],x,3,w/5,unit*13/10,small,color,700);
  label(dc,result.s[1+j*3],x+w/5,3,w*4/5-5,unit*13/10,small+3,0xffffff,650);
  label(dc,result.s[2+j*3],x+3,unit*13/10,w-6,unit,small+2,color,600);
  label(dc,result.s[3+j*3],x+5,unit*23/10,w-10,unit,small-1,0xe2e6f2,400);
  rect(dc,x+5,unit*34/10,w-10,1,0x36404f);
  label(dc,result.s[0],x,unit*35/10,w/3,oh-unit*35/10,small-1,0xacb9cc,400);
  label(dc,L"点标题纠正",x+w/3,unit*35/10,w/3,oh-unit*35/10,small-1,0xacb9cc,400);
  if(result.s[3+j*3][0])label(dc,L"＋ 记下",x+2*w/3,unit*35/10,w/3,oh-unit*35/10,small,color,600);
 }
 EndPaint(handle,&ps);
}
static void capture(){
 if(!ready||key<0||key>=3||leaving)return;
 P target=GetForegroundWindow();Rect rc;Pt pt={0,0};
 if(!target||!GetClientRect(target,&rc)||!ClientToScreen(target,&pt))return;
 int width=rc.r-rc.l,unit=rc.b-rc.t;
 if(width<500||unit<350||unit>4800||width>12000){
   MessageBoxW(0,L"请在可见的游戏窗口内使用快捷键，或使用截图导入。",L"棱镜",0x40);return;
 }
 ShowWindow(wnd,0);
 int w=clamp(unit*119/100,1,width),h=unit*42/100,y=unit*20/100,x=(width-w)/2;
 ow=3*clamp(unit*328/1000,260,500);if(ow>width)ow=3*(width/3);
 oh=clamp(unit*13/100,102,176);
 ox=pt.x+(width-ow)/2;oy=pt.y+clamp(unit*76/100,0,unit-oh-2);
 D size=24+w*h;B *data=allocate(size);if(!data)return;
 D *head=(D*)data;head[0]=0x31535250;head[1]=++sequence;head[2]=w;head[3]=h;head[4]=unit;head[5]=y;
 P dc=GetDC(0),mem=dc?CreateCompatibleDC(dc):0;Bmp meta={40,w,-h,1,32,0,0,0,0,0,0,{0}};
 P raw=0,bmp=mem?CreateDIBSection(dc,&meta,0,&raw,0,0):0;
 if(bmp&&raw){
  P old=SelectObject(mem,bmp);
  if(old&&BitBlt(mem,0,0,w,h,dc,pt.x+x,pt.y+y,0x40cc0020)){
   GdiFlush();B *pix=raw;
   for(int i=0;i<w*h;i++,pix+=4){
    int m=pix[0]<pix[1]?pix[0]:pix[1];if(pix[2]<m)m=pix[2];
    data[24+i]=(m*2+pix[1]+pix[2])/4;
   }
  }
  if(old)SelectObject(mem,old);
 }
 if(bmp)DeleteObject(bmp);
 if(mem)DeleteDC(mem);
 if(dc)ReleaseDC(0,dc);
 enqueue(data,size);
}
static void changeKey(int desired){
 if(key>=0&&key<3)UnregisterHotKey(wnd,77);
 key=desired;
 if(desired>=0&&desired<3&&!RegisterHotKey(wnd,77,0x4000|(desired==1?3:0),desired==1?'H':desired==2?0x76:0x77))key=-1;
}
static const char *keyText(int k){
 switch(k){case 0:return "F8";case 1:return "Ctrl + Alt + H";case 2:return "F7";case 3:return "已暂停";default:return "快捷键被占用";}
}
static L callback(P handle,D msg,U wp,L lp){
 switch(msg){
 case WM_READY:
  if(!ready){ready=1;changeKey(0);if(key<0)changeKey(1);}
  leaving=0;SetEvent(signal);return key;
 case WM_LEAVE:leaving=1;ShowWindow(wnd,0);return 0;
 case WM_SET_KEY:if(wp<=3)changeKey(wp);return key;
 case WM_HIDE_RESULT:ShowWindow(wnd,0);return 0;
 case WM_SHOW_RESULT:{
  AcquireSRWLockExclusive(&outLock);
  int ok=nextResult.serial&&nextResult.serial==sequence&&!leaving;
  if(ok)result=nextResult;
  ReleaseSRWLockExclusive(&outLock);
  if(!ok)return 0;
  SetWindowPos(wnd,(P)(L)-1,ox,oy,ow,oh,0x0050);
  InvalidateRect(wnd,0,0);SetTimer(wnd,2,15500,0);return 1;
 }
 case 0x312:if(wp==77)capture();return 0;
 case 0x21:return 3;
 case 0x202:{
  int j=ow?clamp((lp&65535)*3/ow,0,2):0;
  int take=ow&&((lp>>16)&65535)>=(oh/5)*34/10&&(lp&65535)-j*(ow/3)>=2*(ow/3)/3&&result.s[3*j+3][0];
  ShowWindow(wnd,0);control(take,j);return 0;
 }
 case 0x205:ShowWindow(wnd,0);return 0;
 case 0xf:paint(handle);return 0;
 case 0x14:return 1;
 case 0x113:
  if(wp==2){ShowWindow(handle,0);KillTimer(handle,2);return 0;}
  if(wp==1){
   U elapsed=GetTickCount64()-lastSeen;
   if((leaving&&elapsed>2300)||(!ready&&elapsed>60000)||(ready&&elapsed>28000&&!appWindow())){
    changeKey(3);ExitProcess(0);
   }
  }return 0;
 case 0x10:ShowWindow(handle,0);return 0;
 }
 return DefWindowProcW(handle,msg,wp,lp);
}
static void sendAll(U sock,const void *data,int len){
 const char *p=data;
 while(len>0){int n=send(sock,p,len,0);if(n<=0)return;p+=n;len-=n;}
}
static void response(U sock,const char *mime,const void *bytes,D n){
 char header[900];
 char *p=append(header,"HTTP/1.1 200 OK\r\nConnection: close\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\nCross-Origin-Resource-Policy: same-origin\r\nContent-Security-Policy: default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'self' https://raw.githubusercontent.com/czgreat/aramhex-data/ https://cdn.jsdelivr.net/gh/; frame-ancestors 'none'; base-uri 'none'; form-action 'none'\r\nContent-Type: ");
 p=append(p,mime);p=append(p,"\r\nContent-Length: ");p=number(p,n);p=append(p,"\r\n\r\n");
 sendAll(sock,header,(int)(p-header));sendAll(sock,bytes,n);
}
#include "storage.h"
#include "hero.h"
static int authorized(char *buf){
 if((!starts(buf,"GET /")&&!starts(buf,"PUT /"))||!starts(buf+5,token)||buf[37]!='/')return 0;
 int found=0,n=length(origin);
 for(char *q=buf;*q;q++)if(*q=='\n'){
  q++;
  if(starts(q,"Host: ")||starts(q,"host: ")){
   if(!starts(q+6,origin)||q[6+n]!='\r')return 0;
   found++;
  }
  if(starts(q,"Sec-Fetch-Site: cross-site"))return 0;
  if(!*q)break;
 }
 return found==1;
}
static void serve(U sock,char *buf){
 int timeout=2400;
 setsockopt(sock,0xffff,0x1006,&timeout,4);setsockopt(sock,0xffff,0x1005,&timeout,4);
 int n=0,head=0;
 for(;;){
  if(n>=12288)return;
  int z=recv(sock,buf+n,12288-n,0);if(z<=0)return;
  n+=z;buf[n]=0;
  head=headEnd(buf,n,n-z);if(head)break;
 }
 buf[head-1]=0;
 if(!authorized(buf))return;
 if(starts(buf,"PUT ")){
  if(starts(buf+38,"storage/live HTTP/1."))saveRequest(sock,buf,buf+head,n-head);
  return;
 }
 if(head!=n)return;
 char *path=buf+38,*p=path;
 while(*p&&*p!=' ')p++;
 if(!starts(p," HTTP/1."))return;
 *p=0;
 const char *reply="ok";
 if(!path[0]){
  response(sock,"text/html; charset=utf-8",page_begin,(D)((U)page_end-(U)page_begin));return;
 }
 if(same(path,"storage/live")||same(path,"storage/daily")){serveLocal(sock,same(path,"storage/daily"));return;}
 if(same(path,"hero")){serveHero(sock);return;}
 if(same(path,"wait")){
  lastSeen=GetTickCount64();
  AcquireSRWLockExclusive(&guard);
  if(waiting){ReleaseSRWLockExclusive(&guard);response(sock,"text/plain","stop",4);return;}
  waiting=1;
  ReleaseSRWLockExclusive(&guard);
  WaitForSingleObject(signal,8000);
  AcquireSRWLockExclusive(&guard);
  P bytes=pending;D bytesN=sentSize;pending=0;sentSize=0;waiting=0;
  ReleaseSRWLockExclusive(&guard);
  response(sock,"application/octet-stream",bytes,bytesN);release(bytes);return;
 }
 if(same(path,"key/status")){lastSeen=GetTickCount64();reply=keyText((int)SendMessageW(wnd,WM_READY,0,0));}
 else if(starts(path,"key/")&&path[4]>='0'&&path[4]<='3'&&!path[5])reply=keyText((int)SendMessageW(wnd,WM_SET_KEY,path[4]-'0',0));
 else if(same(path,"dismiss"))PostMessageW(wnd,WM_HIDE_RESULT,0,0);
 else if(same(path,"bye"))PostMessageW(wnd,WM_LEAVE,0,0);
 else if(starts(path,"show/")){
   Result *out=allocate(sizeof(Result));
   if(out&&readResult(path+5,out)){
    AcquireSRWLockExclusive(&outLock);nextResult=*out;ReleaseSRWLockExclusive(&outLock);
    PostMessageW(wnd,WM_SHOW_RESULT,0,0);
   }
   release(out);
 }else return;
 response(sock,"text/plain; charset=utf-8",reply,length(reply));
}
static D client(P arg){
 U sock=(U)arg;char *buf=allocate(12310);
 if(buf){serve(sock,buf);release(buf);}
 closesocket(sock);
 AcquireSRWLockExclusive(&guard);workers--;ReleaseSRWLockExclusive(&guard);
 return 0;
}
static D listener(P unused){
 (void)unused;
 for(;;){
  U peer=accept(server,0,0);if(peer==(U)-1)return 1;
  AcquireSRWLockExclusive(&guard);
  if(workers>=10){ReleaseSRWLockExclusive(&guard);closesocket(peer);continue;}
  workers++;
  ReleaseSRWLockExclusive(&guard);
  P task=CreateThread(0,0,client,(P)peer,0,0);
  if(task)CloseHandle(task);else{closesocket(peer);AcquireSRWLockExclusive(&guard);workers--;ReleaseSRWLockExclusive(&guard);}
 }
}
static int startServer(){
 B startup[512],random[16];
 if(WSAStartup(0x202,startup)||BCryptGenRandom(0,random,16,2)<0)return 0;
 char digits[]="0123456789abcdef";
 for(int i=0;i<16;i++){token[i*2]=digits[random[i]>>4];token[i*2+1]=digits[random[i]&15];}

 prepareStorage();
 server=socket(2,1,6);if(server==(U)-1)return 0;
 Addr a={2,0,0x0100007f,{0}};int len=sizeof a,yes=1;
 setsockopt(server,0xffff,~4,&yes,4);
 if(bind(server,&a,len)||getsockname(server,&a,&len)||listen(server,8))return 0;
 number(append(origin,"127.0.0.1:"),ntohs(a.port));
 signal=CreateEventW(0,0,0,0);if(!signal)return 0;
 P thread=CreateThread(0,0,listener,0,0,0);if(!thread)return 0;
 CloseHandle(thread);return 1;
}
void prismMain(void){
 heap=GetProcessHeap();
 SetProcessDpiAwarenessContext((P)(L)-4);
 Wclass cls={0,callback,0,0,GetModuleHandleW(0),0,LoadCursorW(0,(S)32512),0,0,L"PrismQuickGuideClass"};
 if(!RegisterClassW(&cls))fatal(L"无法注册窗口。");
 wnd=CreateWindowExW(0x08000088,cls.cls,L"棱镜 · 三选一",0x80000000,0,0,0,0,0,0,cls.instance,0);
 if(!wnd)fatal(L"无法创建悬浮条。");
 lastSeen=GetTickCount64();
 if(!startServer())fatal(L"无法启动本机通信。可以直接打开 Prism.html 手动查询。");
 SetTimer(wnd,1,1200,0);launch();
 Msg m;
 while(GetMessageW(&m,0,0,0)>0){TranslateMessage(&m);DispatchMessageW(&m);}
 ExitProcess(0);
}
