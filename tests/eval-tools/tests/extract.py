# Inventory of every test case of a product: level, title (with its describe path), assertions.
import os,re,json,sys
name,root=sys.argv[1],sys.argv[2]
SKIPD={'node_modules','dist','coverage','.angular','test-results','playwright-report'}
STR=r"""(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`)"""
TEST=re.compile(r'(?<![\w.])(it|test)(\.(?:skip|only|fixme|todo|fail))?\s*\(\s*'+STR)
DESC=re.compile(r'(?<![\w.])(?:describe|test\.describe)(?:\.(?:serial|parallel|skip|only))?\s*\(\s*'+STR)
def files(sub,pat):
  out=[]
  for dp,dn,fn in os.walk(os.path.join(root,sub)):
    dn[:]=[d for d in dn if d not in SKIPD]
    for f in fn:
      if re.search(pat,f): out.append(os.path.join(dp,f))
  return out
def level(path,text):
  rel=os.path.relpath(path,root)
  if rel.startswith('frontend'): return 'FE unit/component'
  if rel.startswith('qa'):
    return 'QA e2e (browser)' if ('/e2e/' in rel or 'page.' in text and 'request.' not in text) else 'QA API (black box)'
  if re.search(r'\.inject\(|buildApp|createApp|supertest|request\(app|\bdb\b|kysely|Kysely|TEST_DATABASE_URL|testDatabase|withDb',text): return 'BE integration (API/DB)'
  return 'BE unit'
cases=[]
for path in files('backend',r'\.(test|spec)\.ts$')+files('frontend/src',r'\.spec\.ts$')+files('qa',r'\.spec\.ts$'):
  text=open(path,errors='ignore').read(); lv=level(path,text)
  descs=[(m.start(),next(g for g in m.groups() if g is not None)) for m in DESC.finditer(text)]
  tests=list(TEST.finditer(text))
  for i,m in enumerate(tests):
    if text[max(0,m.start()-9):m.start()].endswith('describe.'): continue
    title=next(g for g in m.groups()[2:] if g is not None)
    end=tests[i+1].start() if i+1<len(tests) else len(text)
    body=text[m.end():end]
    exp=len(re.findall(r'\bexpect(?:\.soft|\.poll)?\s*\(|\bassert[A-Z]\w*\(|\bexpect[A-Z]\w*\(|\bcheck[A-Z]\w*\(',body))
    trivial=bool(re.fullmatch(r'\s*(?:expect\([^)]*\)\.(?:toBeTruthy|toBeDefined)\(\)\s*;?\s*)',re.sub(r'(?s)^.*?=>\s*\{|\}\s*\)\s*;?\s*$','',body.strip())[:200])) or (exp==1 and re.search(r'toBeTruthy\(\)|toBeDefined\(\)',body) and len(body)<400)
    d=' > '.join(t for s,t in descs if s<m.start())
    cases.append({'level':lv,'file':os.path.relpath(path,root),'title':title,'describe':d,'expects':exp,'trivial':bool(trivial),'skipped':bool(m.group(2))})
json.dump(cases,open(os.path.expanduser(f'~/eval/tests/{name}.json'),'w'),ensure_ascii=False,indent=0)
import collections
c=collections.Counter(x['level'] for x in cases)
print(name,len(cases),dict(c))
