# Median of every Lighthouse run per product and page (lighthouse-prod-03.command, RUNS=3 by default).
import json,glob,os,re,statistics as st,sys,collections
d=sys.argv[1]; rows=collections.defaultdict(list)
for f in sorted(glob.glob(os.path.join(d,'*.json'))):
  m=re.match(r'(.+)-(home|hotels|hotel|login)-(\d+)\.json$',os.path.basename(f))
  if m:
    try: rows[(m.group(1),m.group(2))].append(json.load(open(f)))
    except Exception: pass
M=[('performance',None,'Perf',100,0),('accessibility',None,'A11y',100,0),('first-contentful-paint',1,'FCP s',1000,1),('largest-contentful-paint',1,'LCP s',1000,1),
   ('total-blocking-time',1,'TBT ms',1,0),('cumulative-layout-shift',1,'CLS',1,3),('speed-index',1,'SI s',1000,1),('total-byte-weight',1,'KB',1024,0)]
print('| Product | Page | runs | '+' | '.join(m[2] for m in M)+' | Perf range |'); print('|'+'---|'*(len(M)+4))
for (n,p),js in sorted(rows.items(),key=lambda k:(k[0][0],['home','hotels','hotel','login'].index(k[0][1]))):
  vals=[]
  for key,aud,lab,div,r in M:
    xs=[(j['categories'][key]['score'] or 0)*100 if aud is None else j['audits'][key]['numericValue']/div for j in js]
    v=st.median(xs); vals.append(f'{v:.{r}f}')
  perf=[round((j['categories']['performance']['score'] or 0)*100) for j in js]
  print(f'| {n} | {p} | {len(js)} | '+' | '.join(vals)+f' | {min(perf)}–{max(perf)} |')
