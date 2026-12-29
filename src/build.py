"""Build Prism from self-contained offline sources. Run python3 src/build.py.
Build environment: Linux x86-64, Python 3.10+, GCC and GNU ld with i386pep support.
On Windows, use 64-bit MinGW-w64 and Python (gcc.exe and ld.exe in PATH).
"""
import subprocess as sp, re, sys, os, tempfile, runpy
from pathlib import Path
from collections import defaultdict
from contextlib import ExitStack
P=Path(__file__).resolve().parent
R=P.parent
runpy.run_path(str(P/'pack.py'))
def run(*args):
    sp.run(list(map(str,args)),check=True)
with tempfile.TemporaryDirectory() as tmp, ExitStack() as cleanup:
    # Windows cannot remove a directory while it is the process working directory.
    cleanup.callback(os.chdir, Path.cwd())
    os.chdir(tmp)
    libs=defaultdict(list)
    for d,f in re.findall(r'^F\((\w+),[^,]+,(\w+),', (P/'native/win64.h').read_text(),re.M):
        libs[d].append(f)
    win = sys.platform.startswith('win')
    flags='-m64 -mno-red-zone -maccumulate-outgoing-args -ffreestanding -fno-stack-protector -fno-asynchronous-unwind-tables -fno-ident -fshort-wchar -fno-jump-tables -fno-merge-constants -finput-charset=UTF-8 -fexec-charset=UTF-8 -fwide-exec-charset=UTF-16LE -Os -Wall -Wextra -Werror -Wframe-larger-than=2500'.split()
    if not win:flags+=['-mabi=ms','-fpie']
    run('gcc',*flags,'-c',P/'native/host.c','-o','host.o')
    imports=[]
    for d,funcs in libs.items():
        # ld also produces clean import libraries when compiling a throwaway
        # export definition. Only the import library is linked into the app.
        Path('declarations.def').write_text('LIBRARY '+d+'.dll\nEXPORTS\n'+'\n'.join(funcs)+'\n')
        Path('decl.s').write_text('.text\n'+''.join('.globl '+f+'\n'+f+': ret\n' for f in funcs))
        run('gcc','-c','decl.s','-o','decl.o')
        run('ld','-mi386pep','--dll','--no-insert-timestamp','-e','0','declarations.def','decl.o','--out-implib',d+'.a','-o','decl.dll')
        imports.append(d+'.a')
    page=(R/'Prism.html').read_bytes()
    Path('ui.html').write_bytes(page)
    Path('ui.s').write_text(('.section .rdata,"dr"\n' if win else '.section .rdata,"a"\n')+'.globl page_begin,page_end\npage_begin:\n.incbin "ui.html"\npage_end:\n.byte 0\n')
    run('gcc','-c','ui.s','-o','ui.o')
    out=R/'Prism.exe'
    run('ld','-mi386pep','--subsystem','windows:6.2','-e','prismMain','--dynamicbase','--nxcompat','--high-entropy-va','--no-insert-timestamp','--enable-reloc-section','-s','host.o','ui.o',*imports,'-o',out)
    data=out.read_bytes()
    assert data.startswith(b'MZ') and data.count(page)==1
    # Import names are ASCII. A path in the objdump header can use the local code page.
    pe=sp.check_output(['objdump','-p',out.name],cwd=R)
    for d,funcs in libs.items():
        assert (d+'.dll').encode('ascii') in pe and all(f.encode('ascii') in pe for f in funcs)
    print('Desktop build:',out.name,len(data),'bytes,',sum(map(len,libs.values())),'imports')
