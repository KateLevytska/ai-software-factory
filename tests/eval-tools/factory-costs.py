import sqlite3,json,collections,datetime as dt,sys
def p(s): return dt.datetime.fromisoformat(s.replace('Z','+00:00'))
for r in sys.argv[1:]:
  c=sqlite3.connect(f'run-{r}.db'); runs=[json.loads(d) for (d,) in c.execute('select doc from runs')]
  tok=collections.Counter(); cost=0; role=collections.Counter(); st=collections.Counter(); bad=0; agent=0; t0=None; t1=None; models=collections.Counter()
  for x in runs:
    u=x.get('usage') or {}; 
    for k in ('input','output','cacheRead','cacheWrite'): tok[k]+=u.get(k,0)
    cu=x.get('costUsd') or 0; cost+=cu; role[x.get('role')]+=cu; st[x.get('status')]+=1; models[x.get('model')]+=cu
    if x.get('status')!='succeeded': bad+=cu
    if x.get('startedAt') and x.get('endedAt'):
      a,b=p(x['startedAt']),p(x['endedAt']); agent+=(b-a).total_seconds(); t0=min(t0 or a,a); t1=max(t1 or b,b)
  T=sum(tok.values())
  print(f"run-{r}: agent runs {len(runs)} {dict(st)} | tokens {T/1e6:.1f}M cacheRead {100*tok['cacheRead']/T:.1f}% | cost ${cost:.1f} | failed/interrupted runs ${bad:.1f} ({100*bad/cost:.0f}%) | wall {t0:%d.%m %H:%M}→{t1:%d.%m %H:%M} = {(t1-t0).total_seconds()/3600:.1f}h | agent-hours {agent/3600:.1f}")
  print('   by role:',{k:f"{100*v/cost:.0f}%" for k,v in role.most_common()})
  print('   by model:',{k:f"${v:.0f}" for k,v in models.most_common()})
