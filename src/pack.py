from pathlib import Path
p=Path(__file__).parent
files=['data','engine','features','vision','icons','bridge','sync','update','ui']
code='\n'.join((p/(n+'.js')).read_text(encoding='utf-8') for n in files)
assert '</script' not in code
page=(p/'index.html').read_text(encoding='utf-8').replace('/* STYLES */',(p/'style.css').read_text(encoding='utf-8')).replace('/* CODE */',code)
payload=page.encode('utf-8')
(p.parent/'Prism.html').write_bytes(payload)
print('Prism.html',len(payload))
