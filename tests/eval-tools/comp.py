import os,re,sys,statistics as st
for r,root in [('A1','experiment-runs/a-3'),('AD1','experiment-runs/ad-1'),('A3','experiment-runs-03/a-2'),('AD3','experiment-runs-03/ad-1'),('C1','thesis/ai-software-factory/workspace/run-11-hotel-booking-app'),('C3','thesis/ai-software-factory/workspace/hotel-booking-app')]:
  base=os.path.join(os.environ['HOME'],'mnt',root,'' if 'workspace' in root else 'product','frontend/src/app'); comps=[]
  for dp,dn,fn in os.walk(base):
    for f in fn:
      if not f.endswith('.ts') or f.endswith('.spec.ts'): continue
      t=open(os.path.join(dp,f),errors='ignore').read()
      if '@Component' not in t: continue
      m=re.search(r'template:\s*`(.*?)`',t,re.S); tl=m.group(1).count('\n') if m else 0
      html=os.path.join(dp,f[:-3]+'.html'); 
      if not m and os.path.exists(html): tl=open(html).read().count('\n')
      comps.append((t.count('\n'),tl,os.path.relpath(os.path.join(dp,f),base)))
  L=[c[0] for c in comps]; T=[c[1] for c in comps]
  print(f"{r}: components {len(comps)} | ts lines median {int(st.median(L))} max {max(L)} >250: {sum(x>250 for x in L)} | template lines median {int(st.median(T))} max {max(T)} >150: {sum(x>150 for x in T)} | inline templates {sum(1 for c in comps if c[1] and True)}")
  print('    biggest:',sorted(comps,reverse=True)[:3])
