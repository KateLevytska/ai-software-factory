import json,re,statistics as st,sys
def q(v,p): v=sorted(v); return v[min(len(v)-1,int(p*len(v)))] if v else 0
for r in ['A1','AD1','C1','A3','AD3','C3']:
  d=json.load(open(f'read-{r}.json'))
  L=[];C=[];D=[];P=[];anyc=0;nn=0
  for f in d:
    for m in f['messages']:
      rid=m.get('ruleId'); msg=m['message']
      n=re.search(r'\((\d+)\)|has too many lines \((\d+)\)|complexity from (\d+)|too deeply \((\d+)\)|too many parameters \((\d+)\)',msg)
      nums=[int(x) for x in (re.findall(r'\((\d+)\)',msg) or re.findall(r'from (\d+)',msg) or re.findall(r'\d+',msg))]
      if rid=='max-lines-per-function': L.append(nums[0])
      elif rid=='sonarjs/cognitive-complexity': C.append(nums[0])
      elif rid=='max-depth': D.append(nums[0])
      elif rid=='max-params': P.append(nums[0])
      elif rid=='@typescript-eslint/no-explicit-any': anyc+=1
      elif rid=='@typescript-eslint/no-non-null-assertion': nn+=1
  nf=len(L)
  print(f"{r}: functions {nf} | lines p50 {q(L,.5)} p90 {q(L,.9)} max {max(L)} >40: {sum(x>40 for x in L)} >80: {sum(x>80 for x in L)} | cognitive (functions with >0: {len(C)}) p90 {q(C,.9) if C else 0} max {max(C) if C else 0} >15: {sum(x>15 for x in C)} >25: {sum(x>25 for x in C)} | depth>=4: {sum(x>=4 for x in D)} | params>=5: {sum(x>=5 for x in P)} | any {anyc} | non-null ! {nn}")
