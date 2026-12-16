from pathlib import Path
import json,statistics,sys
def lire(s):return json.loads(Path(s,'mesure.json').read_text())
for k in (sys.argv[1:] or 'averse521d averse520d averse520e averse521e bois521c bois520c ecran520c ecran521c'.split()):
 if not Path(k,'mesure.json').exists():continue
 a=lire(k);f=a['info'];g=a['stats']
 assert f['msaa']==4 and f['width']==3420 and f['height']==2146 and not f['erreurs'] and g['bloom'] and (k.startswith(('ecran','sec')) or g['reflections'])
 print(f"{k:11}  {f['ipm']:6.2f}  {f['p50']:6.2f}  {f['p95']:6.2f}  {f['nb']:3}  {statistics.median(a['cpu']):5.2f}  {f['vMax']:3.0f}")
