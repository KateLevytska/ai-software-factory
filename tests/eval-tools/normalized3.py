# Every count of the readability / quality comparison as a share of its own base:
# files -> % of .ts files, functions -> % of functions, components -> % of components,
# findings -> per 1000 lines of .ts code (tests and generated code excluded everywhere).
import os,re,json,collections,statistics as st
H=os.environ['HOME']
R={'A1':'mnt/experiment-runs/a-3/product','AD1':'mnt/experiment-runs/ad-1/product','C1':'mnt/thesis/ai-software-factory/workspace/run-11-hotel-booking-app',
   'A3':'mnt/experiment-runs-03/a-2/product','AD3':'mnt/experiment-runs-03/ad-1/product','C8':'mnt/thesis/ai-software-factory/workspace/run-8-hotel-booking-app','C3':'mnt/thesis/ai-software-factory/workspace/hotel-booking-app'}
skip=re.compile(r'(node_modules|/dist/|\.angular|/coverage/|\.spec\.ts$|\.test\.ts$|/tests?/|/__tests__/|/testing/|/generated/|product\.config\.ts$)')
exec(open(H+'/eval/conv-buckets.py').read().split("lines=")[0])
row=collections.OrderedDict()
def put(k,name,v): row.setdefault(name,{})[k]=v
for k,r in R.items():
  files=[];
  for sub in ('backend/src','frontend/src'):
    for dp,dn,fn in os.walk(os.path.join(H,r,sub)):
      for f in fn:
        p=os.path.join(dp,f)
        if f.endswith('.ts') and not skip.search(p): files.append(sum(1 for _ in open(p,errors='ignore')))
  loc=sum(files); kl=loc/1000
  put(k,'Рядків .ts (база)',f'{loc:,}'.replace(',',' '))
  put(k,'Файлів .ts (база)',len(files))
  put(k,'Файлів понад 300 рядків, % файлів',f'{100*sum(x>300 for x in files)/len(files):.1f}%')
  # functions
  d=json.load(open(f'{H}/eval/read-{k}.json')); L=[];C=[];P=[];nn=0
  for f in d:
    for m in f['messages']:
      rid=m.get('ruleId'); n=[int(x) for x in (re.findall(r'\((\d+)\)',m['message']) or re.findall(r'from (\d+)',m['message']) or ['0'])]
      if rid=='max-lines-per-function': L.append(n[0])
      elif rid=='sonarjs/cognitive-complexity': C.append(n[0])
      elif rid=='max-params': P.append(n[0])
      elif rid=='@typescript-eslint/no-non-null-assertion': nn+=1
  put(k,'Функцій (база)',len(L))
  put(k,'Функцій понад 40 рядків, %',f'{100*sum(x>40 for x in L)/len(L):.1f}%')
  put(k,'Функцій понад 80 рядків, %',f'{100*sum(x>80 for x in L)/len(L):.2f}%')
  put(k,'Функцій з 5+ параметрами, %',f'{100*sum(x>=5 for x in P)/len(L):.2f}%')
  put(k,'Функцій з когнітивною складністю >10, %',f'{100*sum(x>10 for x in C)/len(L):.2f}%')
  put(k,'Non-null ! на 1000 рядків',f'{nn/kl:.1f}')
  # components
  base=os.path.join(H,r,'frontend/src/app'); comps=[]
  for dp,dn,fn in os.walk(base):
    for f in fn:
      if not f.endswith('.ts') or f.endswith('.spec.ts'): continue
      t=open(os.path.join(dp,f),errors='ignore').read()
      if '@Component' not in t: continue
      m=re.search(r'template:\s*`(.*?)`',t,re.S); tl=m.group(1).count('\n') if m else 0
      comps.append((t.count('\n'),tl))
  put(k,'Компонентів (база)',len(comps))
  put(k,'Компонентів понад 250 рядків, %',f'{100*sum(c[0]>250 for c in comps)/len(comps):.1f}%')
  put(k,'Шаблонів понад 150 рядків, %',f'{100*sum(c[1]>150 for c in comps)/len(comps):.1f}%')
  put(k,'Медіана рядків компонента',int(st.median(c[0] for c in comps)))
  # findings per kloc
  e=json.load(open(f'{H}/eval/eslint-{k}.json')); put(k,'Знахідки нейтрального ESLint на 1000 рядків',f'{sum(len(f["messages"]) for f in e)/kl:.2f}')
  mg=json.load(open(f'{H}/eval/magic-{k}.json')); put(k,'Магічні числа на 1000 рядків',f'{sum(len(f["messages"]) for f in mg)/kl:.1f}')
  j=json.load(open(f'{H}/eval/jscpd-{k}/jscpd-report.json'))['statistics']['total']; put(k,'Дубльовані рядки (jscpd), %',f'{j["percentage"]:.2f}%')
  c=collections.Counter()
  for p in ['be','fe','qa']:
    for fnd in json.load(open(f'{H}/eval/conv/{k}-{p}.json')): c[fnd['rule']]+=1
  port=sum(c[i] for ids in B.values() for i in ids)
  put(k,'Конвенції фабрики (портативні) на 1000 рядків',f'{port/kl:.1f}' if k!='C1' else f'{port/kl:.1f}*')
  for g,ids in B.items():
    if g.startswith(('Дублювання','Мертвий','Іменування','Складність')): put(k,'  '+g+' на 1000 рядків',f'{sum(c[i] for i in ids)/kl:.1f}')
cols=list(R)
print('| Метрика | '+' | '.join(['A р1','A+D р1','C р1','A р13','A+D р13','C р8','C р13'])+' |')
for name,v in row.items(): print(f'| {name} | '+' | '.join(str(v.get(c,'')) for c in cols)+' |')
