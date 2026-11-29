import argparse
import ast
import hashlib
import json
import shutil
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

parser=argparse.ArgumentParser()
parser.add_argument('--interior-sha',required=True)
args=parser.parse_args()
repo=Path('/workspace/scratch/5139a50b5123/bitume-205-r6')
source=repo/'modeles/peugeot-205-gti'
dest=Path('/workspace/scratch/5139a50b5123/205-r6-final-sources')
expected={'carrosserie.py':'404ebe1220748e148f92989e6c7ae841cc1b0ac811ce7923983fc7bfc6af0cba',
          'facades.py':'0d3d351fa5930289eb48b0a66d1b0945c676a3718cbd6e16d3bf8e64fb30021d',
          'interieur.py':args.interior_sha}
sha=lambda data:hashlib.sha256(data).hexdigest()
for name,value in expected.items():
    assert sha((source/name).read_bytes())==value,name
assert not dest.exists(),'Final source snapshot already exists; inspect it before replacing anything'
dest.mkdir()
files={}
for p in sorted(source.glob('*.py')):
    data=p.read_bytes();ast.parse(data,filename=p.name)
    (dest/p.name).write_bytes(data)
    files[p.name]=sha(data)
report={'status':'frozen','at':datetime.now(ZoneInfo('Europe/Paris')).isoformat(timespec='seconds'),
        'source_worktree':str(repo),'source_snapshot':str(dest),'files_sha256':files,
        'exterior_received':True,'interior_received':True,
        'integration_sources_received':True,'outputs_not_yet_generated':True}
Path(__file__).with_name('sources-final.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({'sources':len(files),'path':str(dest),'interior_sha256':files['interieur.py']}))
