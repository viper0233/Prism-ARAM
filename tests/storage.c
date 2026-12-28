/* Offline cache framing and atomic-replace tests. Win32 boundaries are stubbed. */
#include "../src/native/host.c"
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#define CHECK(x) do{if(!(x)){fprintf(stderr,"Cache check failed at %d\n",__LINE__);return __LINE__;}}while(0)
static char saved[1024],temp[1024],reply[1600],wire[1024];
static int failure,out,at,remain;
P HeapAlloc(P h,D flags,U n){(void)h;return flags==8?calloc(n,1):0;}
int HeapFree(P h,D flags,P p){(void)h;(void)flags;free(p);return 1;}
int CloseHandle(P p){return !!p;}
void AcquireSRWLockExclusive(P lock){(void)lock;}
void ReleaseSRWLockExclusive(P lock){(void)lock;}
P CreateFileW(S f,D access,D shared,P sa,D create,D a,P tp){
 (void)a;(void)tp;(void)sa;
 if(f==tempPath&&create==1&&access==0x40000000&&!shared)return temp;
 if(f==livePath&&create==3&&access==0x80000000u&&shared==5)return saved;
 return (P)(L)-1;
}
int WriteFile(P f,const void *s,D n,D *w,P extra){
 if(n>=sizeof(temp)||f!=temp||extra)return 0;
 memcpy(f,s,n);temp[n]=0;*w=n-(failure==1);return 1;
}
int FlushFileBuffers(P f){return f==temp&&failure!=2;}
int MoveFileExW(S t,S dest,D flags){
 if(t!=tempPath||dest!=livePath||flags!=9||failure==3)return 0;
 memcpy(saved,temp,sizeof(saved));temp[0]=0;return 1;
}
int DeleteFileW(S f){if(f!=tempPath)return 0;temp[0]=0;return 1;}
D GetFileSize(P f,D *upper){*upper=0;return (D)strlen(f);}
int ReadFile(P f,P dest,D size,D *n,P extra){
 if(f!=saved||extra||size>=sizeof(saved))return 0;
 memcpy(dest,saved,size);*n=size;return 1;
}
int send(U sock,const char *p,int n,int flags){
 if(sock!=110||flags||out+n>=(int)sizeof(reply))return -1;
 if(n)memcpy(reply+out,p,n);
 out+=n;reply[out]=0;return n;
}
int recv(U sock,char *p,int n,int flags){
 if(sock!=110||flags||remain<=0)return -1;
 if(n>4)n=4;
 if(n>remain)n=remain;
 memcpy(p,wire+at,n);remain-=n;at+=n;return n;
}
static void request(char *b,const char *data){
 snprintf(b,1200,"PUT /%s/storage/live HTTP/1.1\r\nHost: %s\r\nOrigin: http://%s\r\nSec-Fetch-Site: same-origin\r\nContent-Length: %zu\r\nContent-Type: application/octet-stream\r\n\r\n%s",token,origin,origin,strlen(data),data);
}
int main(void){
 append(token,"0123456789abcdef0123456789abcdef");append(origin,"127.0.0.1:50179");
 storageReady=1;
 const char *data="{\"format\":2,\"seq\":29,\"message\":\"海克斯\"}";
 char b[1200];request(b,data);int len=length(b),body=length(data),head=len-body;
 CHECK(headEnd(b,head-1,0)==0&&headEnd(b,len,head-1)==head);
 CHECK(authorized(b));b[head-1]=0;CHECK(bodyLength(b)==(D)body);
 for(int k=0;k<=body;k++){
   saved[0]=0;remain=body-k;at=0;out=0;
   memcpy(wire,data+k,remain);
   saveRequest(110,b,b+head,k);
   CHECK(same(saved,data)&&strstr(reply,"\r\n\r\nok"));
 }
 out=0;serveLocal(110,0);CHECK(strstr(reply,data));CHECK(strstr(reply,"https://raw.githubusercontent.com/czgreat/aramhex-data/"));
 for(failure=1;failure<=3;failure++){
   append(saved,"last-good");out=0;saveRequest(110,b,b+head,body);
   CHECK(same(saved,"last-good")&&!temp[0]&&strstr(reply,"failed"));
 }
 failure=0;remain=0;out=0;saveRequest(110,b,b+head,4);CHECK(same(saved,"last-good")&&strstr(reply,"failed"));
 CHECK(!saveLocal(data,MAX_CACHE+1)&&!saveLocal("XXXXXXXXXXXXXXXXXXXX",20));
 CHECK(!bodyLength("PUT / HTTP/1.1\r\nContent-Length: 32\r\nContent-Type: application/octet-stream\r\n\r\n"));
 CHECK(!bodyLength("PUT / HTTP/1.1\r\nOrigin: http://127.0.0.1:50179\r\nContent-Length: 9999999999999999999\r\nContent-Type: application/octet-stream\r\n\r\n"));
 CHECK(!bodyLength("PUT / HTTP/1.1\r\nOrigin: http://127.0.0.1:50179\r\nContent-Length: 10\r\nContent-length: 12\r\nContent-Type: application/octet-stream\r\n\r\n"));
 CHECK(!bodyLength("PUT / HTTP/1.1\r\nOrigin: http://127.0.0.1:50179\r\nContent-Length: 10\r\nTransfer-Encoding: chunked\r\nContent-Type: application/octet-stream\r\n\r\n"));
 CHECK(!bodyLength("PUT / HTTP/1.1\r\nOrigin: https://site.invalid\r\nContent-Length: 20\r\nContent-Type: application/octet-stream\r\n\r\n"));
 puts("Cache framing, split writes, partial transfers, failed disk operations and origin checks passed.");
 return 0;
}
