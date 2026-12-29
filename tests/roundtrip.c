/* Exercise both directions of the native ⇄ JS bridge on synthetic pixels. */
#include <stdio.h>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif
#define main protocol_test
#include "protocol.c"
#undef main
int main(int argc,char **argv){
 (void)argv;
 if(argc==1){
#ifdef _WIN32
    CHECK(_setmode(_fileno(stdin),_O_BINARY)!=-1);
    CHECK(_setmode(_fileno(stdout),_O_BINARY)!=-1);
#endif
    CHECK(fread(fixture,1,sizeof(fixture),stdin)==sizeof(fixture));
    source=fixture;ready=1;key=0;capture();
    CHECK(sequence==1&&transferred);
    CHECK(fwrite(packet,1,sentSize,stdout)==sentSize);
 }else{
    char line[4096]={0};Result result;
    CHECK(fread(line,1,sizeof(line)-1,stdin)>0);
    CHECK(starts(line,"show/")&&readResult(line+5,&result));
    CHECK(result.serial==1&&result.best==3);
    CHECK(result.s[0][0]==0x963f&&result.s[1][0]==0x73e0);
    CHECK(result.s[4][0]==0x6700&&result.s[7][0]==0x5927);
    CHECK(result.s[3][0]&&result.s[6][0]&&result.s[9][0]);
 }
 return 0;
}
