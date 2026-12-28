/* Compile on Linux x86-64 with -fshort-wchar -ffunction-sections -fdata-sections
 * -Wl,--gc-sections. Exercises the real request parser, result decoder, hotkey
 * registration and frame conversion with test substitutes for Windows calls. */
#include "../src/native/host.c"
#define CHECK(x) do{if(!(x))return __LINE__;}while(0)
static B fixture[1920*1080*4],plane[1920*1080*4],packet[1920*1080+128];
static int transferred,events,failF8,registered;
static B *source;
static int bitmapW,bitmapH;
int MultiByteToWideChar(D code,D flags,const char *src,int n,W *dst,int m){
 if(code!=65001||flags!=8||n!=-1)return 0;
 int i=0;
 for(;*src&&i<m;){D a=(B)*src++;if(a>=224&&*src&&src[1]){unsigned b=(B)*src++,c=(B)*src++;a=((a&15)<<12)|((b&63)<<6)|(c&63);}else if(a>=128)return 0;dst[i++]=(W)a;}
 if(i==m)return 0;
 dst[i]=0;return i+1;
}
P GetForegroundWindow(void){return (P)123;}
int GetClientRect(P a,Rect *b){*b=(Rect){0,0,1920,1080};return a==(P)123;}
int ClientToScreen(P a,Pt *p){return a==(P)123&&p->x==0&&p->y==0;}
P GetDC(P a){(void)a;return (P)6;}
P CreateCompatibleDC(P dc){return dc?(P)7:0;}
P CreateDIBSection(P dc,const Bmp *b,D colors,P *v,P section,D offset){
 if(dc!=(P)6||b->size!=40||b->bpp!=32||colors||section||offset)return 0;
 *v=plane;bitmapW=b->width;bitmapH=-b->height;return (P)8;
}
P SelectObject(P dc,P b){return dc&&b?(P)9:0;}
int BitBlt(P dst,int x,int y,int w,int h,P dc,int fromX,int fromY,D op){
 if(dst!=(P)7||dc!=(P)6||x||y||w!=bitmapW||h!=bitmapH||op!=0x40cc0020)return 0;
 for(int i=0;i<h;i++)for(int j=0;j<w;j++)for(int k=0;k<4;k++)
   plane[(i*w+j)*4+k]=source[((i+fromY)*1920+j+fromX)*4+k];
 transferred=1;return 1;
}
int GdiFlush(void){return 1;}
int DeleteObject(P p){return !!p;}
int DeleteDC(P p){return !!p;}
int ReleaseDC(P a,P b){return !a&&!!b;}
int ShowWindow(P a,int b){return !!a+b;}
int MessageBoxW(P a,S b,S c,D d){(void)a;(void)b;(void)c;(void)d;return 0;}
P HeapAlloc(P h,D f,U n){(void)h;return f==8&&n<=sizeof packet?packet:0;}
int HeapFree(P h,D f,P p){(void)h;(void)f;(void)p;return 1;}
int SetEvent(P a){(void)a;events++;return 1;}
void AcquireSRWLockExclusive(P a){(void)a;}
void ReleaseSRWLockExclusive(P a){(void)a;}
int RegisterHotKey(P a,int b,D mod,D vk){
 (void)a;if(b!=77||!(mod&0x4000))return 0;
 if((vk==0x77&&failF8)||(vk=='H'&&mod!=0x4003))return 0;
 registered=vk;return 1;
}
int UnregisterHotKey(P a,int b){(void)a;(void)b;registered=0;return 1;}
int main(void){
 append(token,"0123456789abcdef0123456789abcdef");append(origin,"127.0.0.1:56264");
 char valid[]="GET /0123456789abcdef0123456789abcdef/wait HTTP/1.1\r\nHost: 127.0.0.1:56264\r\nConnection: keep-alive\r\nSec-Fetch-Site: same-origin\r\n\r\n";
 CHECK(authorized(valid));CHECK(starts(valid+38,"wait "));valid[5]='1';CHECK(!authorized(valid));
 CHECK(!authorized("GET /0123456789abcdef0123456789abcdef/ HTTP/1.1\r\nHost: invalid.local\r\n\r\n"));
 CHECK(!authorized("GET /0123456789abcdef0123456789abcdef/ HTTP/1.1\r\nHost: 127.0.0.1:56264\r\nSec-Fetch-Site: cross-site\r\n\r\n"));
 Result res;
 char msg[]="25/2/%E9%98%BF%E5%8D%A1%E4%B8%BD/Left/44.16%25/Foo/Middle/46.11%25/Bar/Right/43.57%25/Baz/end";
 CHECK(readResult(msg,&res));CHECK(res.serial==25&&res.best==2);CHECK(res.s[0][0]==0x963f&&res.s[0][2]==0x4e3d);CHECK(res.s[9][2]=='z');
 char empty[]="1/0/H/Left/Unknown//Middle/Unknown//Right/Unknown//end";
 CHECK(readResult(empty,&res)&&!res.s[3][0]);char invalid[]="1/2/%%/fail";CHECK(!readResult(invalid,&res));
 changeKey(0);CHECK(key==0&&registered==0x77);changeKey(3);CHECK(!registered);
 failF8=1;changeKey(0);CHECK(key==-1);changeKey(1);CHECK(key==1&&registered=='H');
 source=fixture;ready=1;
 for(int i=0;i<1920*1080;i++){fixture[4*i+2]=240;fixture[4*i+1]=190;fixture[4*i]=90;}
 capture();CHECK(transferred&&events==1&&pending==packet);D *h=(D*)packet;
 CHECK(packet[0]=='P'&&packet[1]=='R'&&h[1]==1&&h[2]==1285&&h[3]==453&&h[4]==1080&&h[5]==216);
 CHECK(sentSize==h[2]*h[3]+24&&packet[24]==152&&packet[sentSize-1]==152);
 changeKey(3);capture();CHECK(events==1);
 return 0;
}
