import os,re,sys
exec(open('prod.py').read()) if os.path.exists('prod.py') else None
P={'A3':'experiment-runs-03/a-2/product','CA3':'codex-experiment-runs-13/codex-a-run13-20261202-1554/product','AD3':'experiment-runs-03/ad-1/product','CAD3':'codex-experiment-runs-13/codex-ad-run13-20261202-1552/product','C3':'thesis/ai-software-factory/workspace/hotel-booking-app'}
skip=re.compile(r'(\.spec\.ts$|\.test\.ts$|/tests?/|/testing/|/test-support/|/__tests__/|product\.config\.ts|rule-id\.ts|/environments/|main\.ts$|/node_modules/)')
def files(root):
    for dp,dn,fn in os.walk(root):
        for f in fn:
            p=os.path.join(dp,f)
            if f.endswith('.ts') and not skip.search(p): yield p
HTTP=re.compile(r"\b(app|api|fastify|server|router|instance)\.(get|post|put|patch|delete|route)\s*(<[^;]*?>)?\s*\(", re.S)
DB=re.compile(r"\b(selectFrom|insertInto|updateTable|deleteFrom|sql`|\.query\s*\()")
MAIL=re.compile(r"nodemailer|sendMail|mailer|Mailer")
COMP=re.compile(r"@Component\(")
HTTPFE=re.compile(r"\bHttpClient\b|\bfetch\s*\(")
STATE=re.compile(r"\bsignal\s*\(|\bcomputed\s*\(|BehaviorSubject")
print('p\tbe_files\tbe_http\tbe_http_db%\tbe_concerns_mean\tfe_comp\tcomp_http%\tcomp_med_lines\tcomp_p90_lines')
for n,rel in P.items():
    root=os.path.expanduser('~/mnt/'+rel)
    be=list(files(root+'/backend/src')); http=0; httpdb=0; conc=[]
    for p in be:
        s=open(p,errors='ignore').read(); h=bool(HTTP.search(s)); d=bool(DB.search(s)); m=bool(MAIL.search(s))
        conc.append(h+d+m); http+=h; httpdb+=(h and d)
    fe=list(files(root+'/frontend/src')); comps=[]; comphttp=0
    for p in fe:
        s=open(p,errors='ignore').read()
        if COMP.search(s):
            comps.append(sum(1 for l in s.splitlines() if l.strip())); comphttp+=bool(HTTPFE.search(s))
    comps.sort(); 
    print(f"{n}\t{len(be)}\t{http}\t{100*httpdb/max(1,http):.0f}\t{sum(conc)/len(conc):.2f}\t{len(comps)}\t{100*comphttp/len(comps):.0f}\t{comps[len(comps)//2]}\t{comps[int(len(comps)*.9)]}")
