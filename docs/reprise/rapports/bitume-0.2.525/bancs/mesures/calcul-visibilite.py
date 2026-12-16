from pathlib import Path
import json
def calcul(tag):
 d=json.loads(Path(tag,'mesure.json').read_text())
 assert d['grille']==12 and d['info']['erreurs']==0 and d['stats']['renderScale']==1 and d['stats']['msaa']==4
 assert d['info']['width']==3420 and d['info']['height']==2146 and d['info']['pluie']==1
 assert all(l['dev']==0 and l['depasse']==0 for l in d['lines'])
 def bilan(nom, filtre=''):
  lignes=[l for l in d['lines'] if l['passe']==nom]
  return dict(n=len(lignes),**{k:sum(g[k] for l in lignes for n,g in l['groupes'].items() if filtre in n) for k in ('appels','nuls','triangles','trianglesNuls','indirects')})
 m={'monde':bilan('FERRO scene'),'arbres':bilan('FERRO scene',':tree'),'ombres':bilan('FERRO shadow atlas'),'vehicule':bilan('FERRO vehicle shadow detail')}
 assert all(x['n']>0 for x in m.values())
 for k,v in m.items():
  print(k,v,'par relevé',*[round(v[j]/v['n']) for j in ('appels','nuls','triangles','trianglesNuls')], round(100*v['trianglesNuls']/v['triangles'],1))
 print('part', round(100*m['arbres']['trianglesNuls']/m['monde']['trianglesNuls'],1))
 return m
if __name__=='__main__':
 import sys
 for t in sys.argv[1:]:calcul(t)
