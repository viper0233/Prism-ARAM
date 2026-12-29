"""Build Prism and run offline tests on Linux x86-64 or Windows x64 with MinGW-w64."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import subprocess as sp
import tempfile
from zipfile import ZipFile
import sys

ROOT = Path(__file__).resolve().parents[1]


def run(*cmd):
    sp.run([str(arg) for arg in cmd], cwd=ROOT, check=True)


def archived_release_integrity():
    """Verify the older, checked-in download. package.py validates the new artifacts."""
    folder = ROOT / 'downloads'
    digest, name = (folder / 'SHA256SUMS').read_text(encoding='ascii').split()
    package = folder / name
    if package.parent != folder or sha256(package.read_bytes()).hexdigest() != digest:
        raise RuntimeError('Distributed ZIP does not match SHA256SUMS')
    with ZipFile(package) as z:
        if z.testzip():
            raise RuntimeError('Invalid package')
        required = ['Prism.exe', 'Prism.html', '使用说明.txt', '开发说明.md',
                    'Enable-Daily.cmd', 'Disable-Daily.cmd', 'src/daily.cjs']
        for filename in required:
            z.getinfo('Prism-0.2/' + filename)
    print('Archived v0.2 ZIP checksum and layout verified.')


def main():
    parser = ArgumentParser()
    parser.add_argument('--vision', action='store_true', help='Also run optional canvas and OCR tests')
    args = parser.parse_args()
    archived_release_integrity()
    run(sys.executable, 'src/build.py')
    for test in ('check', 'update', 'startup', 'hero-ui'):
        run('node', 'tests/' + test + '.cjs')
    flags = ['-O2', '-std=c11', '-fshort-wchar', '-ffunction-sections',
             '-fdata-sections', '-Wl,--gc-sections']
    windows = sys.platform == 'win32'
    if windows:
        # Each mock test includes host.c directly. Discard its unused Win32 entry points.
        flags.append('-fwhole-program')
    with tempfile.TemporaryDirectory() as tmp:
        for test in ['protocol', 'storage', 'hero'] + (['roundtrip'] if args.vision else []):
            output = Path(tmp) / (test + '.exe' if windows else test)
            run('gcc', *flags, 'tests/' + test + '.c', '-o', output)
            if test == 'roundtrip':
                run('node', 'tests/roundtrip.cjs', output)
            else:
                run(output)
            print('Native test passed:', test)
    if args.vision:
        run('node', 'tests/vision.cjs')
    print('All selected checks passed.')


if __name__ == '__main__':
    main()
