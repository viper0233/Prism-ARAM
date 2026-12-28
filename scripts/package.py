"""Create the Windows distribution from the v0.2.0 source tree."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import subprocess as sp
import sys

root = Path(__file__).resolve().parents[1]
sp.run([sys.executable, 'src/build.py'], check=True, cwd=root)
target = root / 'dist'
target.mkdir(exist_ok=True)
archive = target / 'Prism-Windows-x64-0.2.zip'
files = [root / name for name in ('Prism.exe', 'Prism.html', 'Enable-Daily.cmd',
                                  'Disable-Daily.cmd', 'docs/使用说明.txt', 'docs/开发说明.md')]
for parent in ['src', 'tests']:
    files.extend(f for f in (root / parent).rglob('*')
                 if f.is_file() and f.suffix in {'.py', '.js', '.cjs', '.css', '.html', '.c', '.h'})


def archive_path(file):
    return file.name if file.parent == root / 'docs' else file.relative_to(root).as_posix()


with ZipFile(archive, 'w') as z:
    for file in sorted(files, key=archive_path):
        if file.is_symlink() or not file.resolve().is_relative_to(root):
            raise RuntimeError('Missing or unexpected file: ' + str(file))
        relative = archive_path(file)
        entry = ZipInfo('Prism-0.2/' + relative, (2026, 12, 28, 16, 0, 0))
        entry.create_system = 0
        entry.external_attr = 32
        z.writestr(entry, file.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
with ZipFile(archive) as z:
    if z.testzip():
        raise RuntimeError('CRC check failed')
checksum = sha256(archive.read_bytes()).hexdigest() + '  ' + archive.name + '\n'
(target / 'SHA256SUMS').write_text(checksum, encoding='ascii')
print(checksum, end='')
