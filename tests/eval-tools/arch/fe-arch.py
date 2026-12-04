import os,re,statistics as st
P={'A3':'experiment-runs-03/a-2/product','CA3':'codex-experiment-runs-13/codex-a-run13-20261202-1554/product','AD3':'experiment-runs-03/ad-1/product','CAD3':'codex-experiment-runs-13/codex-ad-run13-20261202-1552/product','C3':'thesis/ai-software-factory/workspace/hotel-booking-app'}
skip=re.compile(r'(\.spec\.ts$|/testing/|/node_modules/|/environments/)')
print('p\tcomps\tonpush%\tsignals%\tinject_http%\tsubscribe_no_cleanup%\ttpl_med_lines\ttpl_p90\ttpl_logic_per100\tservices\tsvc_med_lines\tsvc_p90')
for n,rel in P.items():
    root=os.path.expanduser('~/mnt/'+rel+'/frontend/src')
    comps=[];svcs=[]
    for dp,dn,fn in os.walk(root):
        for f in fn:
            p=os.path.join(dp,f)
            if not f.endswith('.ts') or skip.search(p): continue
            s=open(p,errors='ignore').read()
            if '@Component(' in s:
                m=re.search(r"templateUrl\s*:\s*['\"]([^'\"]+)",s); tpl=None
                if m:
                    tp=os.path.join(dp,m.group(1)); tpl=open(tp,errors='ignore').read() if os.path.exists(tp) else ''
                else:
                    m=re.search(r"template\s*:\s*`([\s\S]*?)`",s); tpl=m.group(1) if m else ''
                tl=[l for l in tpl.splitlines() if l.strip()]
                logic=len(re.findall(r'@if|@for|@switch|\*ngIf|\*ngFor|\?\s*[^:]+:|\|\|\s|&&\s|\(\s*\$event|\.length\s*[><=]',tpl))
                comps.append(dict(onpush='OnPush' in s, sig=bool(re.search(r'\b(signal|computed|input|output|model)\s*[<(]',s)), http=bool(re.search(r'\bHttpClient\b|\bfetch\s*\(',s)),
                    sub=('.subscribe(' in s) and not re.search(r'takeUntilDestroyed|DestroyRef|ngOnDestroy|unsubscribe',s), tl=len(tl), logic=100*logic/max(1,len(tl))))
            elif '@Injectable(' in s or '@Service(' in s:
                svcs.append(sum(1 for l in s.splitlines() if l.strip()))
    tls=sorted(c['tl'] for c in comps); svcs.sort()
    pc=lambda k:100*sum(c[k] for c in comps)/len(comps)
    print(f"{n}\t{len(comps)}\t{pc('onpush'):.0f}\t{pc('sig'):.0f}\t{pc('http'):.0f}\t{pc('sub'):.0f}\t{tls[len(tls)//2]}\t{tls[int(len(tls)*.9)]}\t{st.mean(c['logic'] for c in comps):.1f}\t{len(svcs)}\t{svcs[len(svcs)//2] if svcs else 0}\t{svcs[int(len(svcs)*.9)] if svcs else 0}")
