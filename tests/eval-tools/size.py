import os,sys,re
root=sys.argv[2]; big=[]; total=0; n=0
skip=re.compile(r'(node_modules|/dist/|\.angular|/coverage/|\.spec\.ts$|\.test\.ts$|/tests?/|/__tests__/|/testing/)')
for sub in ('backend/src','frontend/src'):
    for dp,dn,fn in os.walk(os.path.join(root,sub)):
        for f in fn:
            p=os.path.join(dp,f)
            if not re.search(r'\.(ts|html|css|scss)$',f) or skip.search(p): continue
            L=sum(1 for _ in open(p,errors='ignore')); total+=L; n+=1
            if L>300: big.append((L,os.path.relpath(p,root)))
print(sys.argv[1],'files',n,'lines',total,'over300',len(big),sorted(big,reverse=True)[:12])
