/* Two fixed app-owned cache paths, with separate writers. A new snapshot is
   flushed and renamed only after a complete local PUT. No arbitrary paths. */
#define MAX_CACHE (16u*1024*1024)
static W livePath[2048],taskPath[2048],tempPath[2048];
static int storageReady;
static U fileGuard;
static void prepareStorage(void){
 static W dir[2048];
 D n=ExpandEnvironmentStringsW(L"%LOCALAPPDATA%\\PrismARAM",dir,2048);
 if(!n||n>1940||dir[0]=='%')return;
 CreateDirectoryW(dir,0);
 for(D i=0;i<n-1;i++)livePath[i]=taskPath[i]=tempPath[i]=dir[i];
 char tmp[80];append(append(tmp,"\\live.tmp."),token);
 storageReady=wide(livePath+n-1,100,"\\live.json")&&wide(taskPath+n-1,100,"\\daily.json")&&wide(tempPath+n-1,100,tmp);
}
static int saveLocal(const char *bytes,D n){
 if(!storageReady||n<20||n>MAX_CACHE||!starts(bytes,"{\"format\":2,"))return 0;
 AcquireSRWLockExclusive(&fileGuard);
 int ok=0;
 P file=CreateFileW(tempPath,0x40000000,0,0,1,0x80,0);
 if(file!=(P)(L)-1){
  D count=0;
  ok=WriteFile(file,bytes,n,&count,0)&&count==n&&FlushFileBuffers(file);
  CloseHandle(file);
  ok=ok&&MoveFileExW(tempPath,livePath,9);
  if(!ok)DeleteFileW(tempPath);
 }
 ReleaseSRWLockExclusive(&fileGuard);
 return ok;
}
static void serveLocal(U sock,int scheduled){
 char *bytes=0;D n=0;
 P file=storageReady?CreateFileW(scheduled?taskPath:livePath,0x80000000u,5,0,3,0x80,0):(P)(L)-1;
 if(file!=(P)(L)-1){
  D upper=0,size=GetFileSize(file,&upper);
  if(!upper&&size&&size<=MAX_CACHE){
   bytes=allocate(size);
   if(!bytes||!ReadFile(file,bytes,size,&n,0)||n!=size)n=0;
  }
  CloseHandle(file);
 }
 response(sock,"application/json; charset=utf-8",bytes,n);release(bytes);
}
static int headEnd(const char *buf,int used,int old){
 for(int i=old<3?0:old-3;i+3<used;i++)
  if(buf[i]=='\r'&&buf[i+1]=='\n'&&buf[i+2]=='\r'&&buf[i+3]=='\n')return i+4;
 return 0;
}
static int prefixCI(const char *p,const char *lower){
 while(*lower){
  char c=*p++;
  if(c>='A'&&c<='Z')c+=32;
  if(c!=*lower++)return 0;
 }
 return 1;
}
static D bodyLength(char *head){
 D n=0;int seen=0,local=0,kind=0;
 for(char *p=head;*p;p++)if(*p=='\n'){
  char *line=p+1;
  if(prefixCI(line,"transfer-encoding:"))return 0;
  if(prefixCI(line,"origin: ")){
    line+=8;
    if(!starts(line,"http://")||!starts(line+7,origin)||line[7+length(origin)]!='\r')return 0;
    local++;
  }else if(prefixCI(line,"content-type: application/octet-stream\r"))kind++;
  else if(prefixCI(line,"content-length: ")){
    line+=16;seen++;
    while(*line>='0'&&*line<='9'){
     n=n*10+(*line++-'0');if(n>MAX_CACHE)return 0;
    }
    if(*line!='\r')return 0;
  }
 }
 return seen==1&&local==1&&kind==1?n:0;
}
static void saveRequest(U sock,char *head,char *body,D have){
 D n=bodyLength(head);int ok=0;
 if(n&&n>=have){
  char *bytes=allocate(n+1);
  if(bytes){
   for(D i=0;i<have;i++)bytes[i]=body[i];
   while(have<n){
    int z=recv(sock,bytes+have,n-have,0);if(z<=0)break;
    have+=z;
   }
   if(have==n)ok=saveLocal(bytes,n);
   release(bytes);
  }
 }
 response(sock,"text/plain",ok?"ok":"failed",ok?2:6);
}
