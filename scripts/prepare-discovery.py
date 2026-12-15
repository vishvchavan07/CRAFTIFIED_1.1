"""Validate both supplied files before staging the private shortlist. Prints counts only."""
import csv, json, os, subprocess, sys, tempfile
from pathlib import Path
from urllib.parse import urlsplit

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
data = json.loads((source/'CRAFTIFIED_India_Creator_Candidates.json').read_text(encoding='utf-8-sig'))
with (source/'CRAFTIFIED_India_Creator_Index.csv').open(encoding='utf-8-sig', newline='') as f:
    rows = list(csv.DictReader(f))
domains = json.loads(subprocess.check_output(['node','-p',"JSON.stringify(require('./assets/js/skills'))"], cwd=root))
expected = {(d['name'],r) for d in domains for r in d['roles']}
records = data['candidates']
def check(ok, reason):
    if not ok:
        raise SystemExit('Validation failed — '+reason)
check(len(records)==len(rows)==data['candidate_count']==len(expected)==64,'count')
check(data['domain_counts']=={d['name']:len(d['roles']) for d in domains},'domain totals')
check({(r['domain'],r['profession']) for r in records}==expected,'profession mapping')
for key in ['candidate_id','public_source_url']:
    check(len({r[key].strip() for r in records})==64,'duplicate '+key)
index = {r['candidate_id']:r for r in rows}
check(len(index)==64,'CSV duplicates')
fields=set('candidate_id display_name profession domain reported_location expertise public_source_url match_note onboarding_status consent_status publication_status'.split())
for r in records:
    row=index.get(r['candidate_id'])
    check(row and set(row)==fields and all(row[k]==('; '.join(r[k]) if k=='expertise' else r[k]) for k in fields),'CSV mismatch')
    url=urlsplit(r['public_source_url'])
    check(url.scheme=='https' and url.hostname and not url.username,'source URL')
payload=json.dumps(records,ensure_ascii=False).encode()
subprocess.run(['node','-e',"require('./backend/discovery').validate(JSON.parse(require('fs').readFileSync(0)))"],cwd=root,input=payload,check=True)
dest=root/'backend/data/discovery'
dest.mkdir(parents=True,exist_ok=True,mode=0o700)
with tempfile.NamedTemporaryFile(dir=dest,delete=False) as f:
    f.write(payload)
os.replace(f.name,dest/'shortlist.json')
print('64 candidates reconciled across 8 domains. Review decisions retained.')
