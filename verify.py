"""Independent reference outputs for the supplied synthetic snapshot. Python 3, no dependencies."""
import csv, pathlib, statistics as stats, json
root=pathlib.Path(__file__).parent
def read(n):
 with (root/'data'/n).open() as f:return list(csv.DictReader(f))
foods={r['code']:float(r['protein_g_100g']) for r in read('foods.csv')}
trays={}
for r in read('synthetic.csv'):
 if r['meal']=='lunch' and r['date']<='2026-11-07':
  trays.setdefault((r['resident'],r['date']),{})[r['code']]=None if r['eaten_fraction']=='' else float(r['eaten_fraction'])
def compare(group):
 out=[]
 for code in ['18-323','16-373']:
  allrows=[row for row in group if code in row]
  rows=[r for r in allrows if len(r)==3 and None not in r.values()]
  f=[r[code] for r in rows]
  s=stats.mean(1.5*foods['11-858']*r['11-858']+.8*foods['13-503']*r['13-503'] for r in rows)
  q=[stats.mean(max(0,min(1,x+e)) for x in f) for e in [-.25,0,.25]]
  out.append(dict(complete=len(rows),total=len(allrows),side=s,fractions=q,protein=[s+foods[code]*x for x in q]))
 return out
w=compare(trays.values())
r=compare([trays['R01','2026-11-0'+i] for i in '12'])
assert len(trays)==350 and abs(r[0]['protein'][1]-14.84)<1e-9
assert abs(r[1]['protein'][1]-24.765)<1e-9
assert 17 < 100*9.925/55.9 < 18
assert trays['R02','2026-11-01']['16-373']==None and trays['R03','2026-11-01']['18-323']==0
print(json.dumps(dict(week=w,R01=r),indent=2))
