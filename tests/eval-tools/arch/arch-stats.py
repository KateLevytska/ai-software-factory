import json,sys,re,statistics as st,collections
def pct(v,p):
    v=sorted(v); 
    if not v: return 0
    k=(len(v)-1)*p; f=int(k); c=min(f+1,len(v)-1); return v[f]+(v[c]-v[f])*(k-f)
rows=[]
for n in sys.argv[1:]:
    d=json.load(open(f'arch/eslint-{n}.json'))
    cx,cog,fl,par,dep=[],[],[],[],[]; other=collections.Counter(); loc=0; files=0
    for f in d:
        files+=1
        try: loc+=sum(1 for l in open(f['filePath'],errors='ignore') if l.strip())
        except: pass
        for m in f['messages']:
            r=m.get('ruleId'); msg=m['message']; num=re.findall(r'\b(\d+)\b',msg)
            if r=='complexity': cx.append(int(num[0]))
            elif r=='sonarjs/cognitive-complexity': cog.append(int(num[0]))
            elif r=='max-lines-per-function': fl.append(int(num[0]))
            elif r=='max-params': par.append(int(num[0]))
            elif r=='max-depth': dep.append(int(num[0]))
            else: other[r]+=1
    k=loc/1000
    rows.append(dict(p=n,files=files,loc=loc,funcs=len(cx),
        cx_med=st.median(cx),cx_p90=pct(cx,.9),cx_gt10=100*sum(c>10 for c in cx)/len(cx),
        cog_p90=pct(cog,.9),cog_gt15=100*sum(c>15 for c in cog)/len(cog),
        fl_med=st.median(fl),fl_p90=pct(fl,.9),fl_gt40=100*sum(c>40 for c in fl)/len(fl),
        par_gt4=100*sum(c>4 for c in par)/len(par),dep_gt3=100*sum(c>3 for c in dep)/max(1,len(dep)),
        any_k=other['@typescript-eslint/no-explicit-any']/k,nn_k=other['@typescript-eslint/no-non-null-assertion']/k,
        cast_k=other['@typescript-eslint/consistent-type-assertions']/k,dup_k=other['sonarjs/no-duplicate-string']/k,
        empty=other['no-empty'],parse=other['parse']+other[None]))
hdr=list(rows[0].keys()); print('\t'.join(hdr))
for r in rows: print('\t'.join(f'{v:.1f}' if isinstance(v,float) else str(v) for v in r.values()))
