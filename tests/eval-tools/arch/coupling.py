import json,sys,statistics as st,collections,re,os
def pct(v,p):
    v=sorted(v); k=(len(v)-1)*p; f=int(k); c=min(f+1,len(v)-1); return v[f]+(v[c]-v[f])*(k-f)
print('p\tside\tfiles\tedges\tce_med\tce_p90\tce_gt7\tca_p90\tca_gt10\tI_med\tunstable_hubs\text_pkgs\tmods\tmodI_abs_hub')
for n in sys.argv[1:]:
  for side in ('backend','frontend'):
    d=json.load(open(f'arch/dc-{n}-{side}.json'))
    mods=[m for m in d['modules'] if m['source'].startswith('src/') and m['source'].endswith('.ts') and not re.search(r'product\.config\.ts|rule-id\.ts|environments/|main\.ts$',m['source'])]
    names={m['source'] for m in mods}
    ce=collections.Counter(); ca=collections.Counter(); ext=set()
    for m in mods:
        for dep in m['dependencies']:
            r=dep.get('resolved','')
            if r in names: ce[m['source']]+=1; ca[r]+=1
            elif 'node_modules' in r or dep.get('coreModule'): ext.add(dep['module'].split('/')[0] if not dep['module'].startswith('@') else '/'.join(dep['module'].split('/')[:2]))
    fs=list(names); CE=[ce[f] for f in fs]; CA=[ca[f] for f in fs]
    I=[ce[f]/(ce[f]+ca[f]) if ce[f]+ca[f] else 0 for f in fs]
    hubs=sum(1 for f in fs if ca[f]>=5 and ce[f]>=5)   # files that are both widely used and widely depending
    # module level: group by top dir under src (depth 2 for app/feature/x), compute instability per module
    def mod(f):
        p=f.split('/')[1:]; return '/'.join(p[:2]) if len(p)>2 else (p[0] if len(p)>1 else '(root)')
    mce=collections.Counter(); mca=collections.Counter()
    for m in mods:
        for dep in m['dependencies']:
            r=dep.get('resolved','')
            if r in names and mod(r)!=mod(m['source']): mce[mod(m['source'])]+=1; mca[r and mod(r)]+=1
    ms=sorted(set(map(mod,fs)))
    print(f"{n}\t{side}\t{len(fs)}\t{sum(CE)}\t{st.median(CE):.0f}\t{pct(CE,.9):.0f}\t{100*sum(c>7 for c in CE)/len(fs):.1f}\t{pct(CA,.9):.0f}\t{100*sum(c>10 for c in CA)/len(fs):.1f}\t{st.median(I):.2f}\t{hubs}\t{len(ext)}\t{len(ms)}\t-")
