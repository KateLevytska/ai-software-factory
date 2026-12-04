import json,re,collections,os,sys
sys.path.insert(0,os.path.dirname(__file__)); from caps import CAPS
LV=['BE unit','BE integration (API/DB)','FE unit/component','QA API (black box)','QA e2e (browser)']
pat={k:re.compile(v,re.I) for k,v in CAPS.items()}
TAG=re.compile(r'\b[A-Z]{1,2}-\d{2}\s+AC-\d|@(BKG|DEF)-[A-Z]+-\d+')
for n in sys.argv[1:]:
  d=json.load(open(os.path.expanduser(f'~/eval/tests/{n}.json')))
  print('#####',n,'tests',len(d))
  cov={lv:set() for lv in LV}; mapped=0; tagged=0; noexp=0; triv=0; skip=0
  for x in d:
    s=' '.join([x['file'],x['describe'],x['title']])
    hits=[k for k,p in pat.items() if p.search(s)]
    if hits: mapped+=1
    for h in hits: cov[x['level']].add(h)
    tagged+=bool(TAG.search(x['title']+' '+x['describe']))
    noexp+=x['expects']==0; triv+=x['trivial']; skip+=x['skipped']
  allc=set().union(*cov.values())
  print(f"  maps to a brief capability: {100*mapped/len(d):.0f}% | traced to a task AC or domain rule: {100*tagged/len(d):.0f}% | no assertion in the body: {100*noexp/len(d):.0f}% | trivial: {triv} | skipped: {skip}")
  for lv in LV: print(f"  {lv:26s} tests {sum(x['level']==lv for x in d):5d} | capabilities {len(cov[lv]):2d}/38")
  sys_lv=cov['QA API (black box)']|cov['QA e2e (browser)']; print(f"  ANY level: {len(allc)}/38 | black-box (QA API or e2e): {len(sys_lv)}/38 | e2e: {len(cov['QA e2e (browser)'])}/38")
  print('  missing at any level:',sorted(set(CAPS)-allc))
  print('  missing in black-box:',sorted(set(CAPS)-sys_lv))
