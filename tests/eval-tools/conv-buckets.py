import json,collections,sys
B={
 'Дублювання й повторні визначення':['BE-CQ-15','BE-CQ-16','FE-CQ-16','FE-CQ-17','QA-CQ-10','QA-CQ-13','QA-CQ-14'],
 'Мертвий код (невикористані експорти)':['BE-CQ-14','FE-CQ-15'],
 'Іменування (дієслово, однолітерні)':['BE-CQ-10','FE-CQ-11','QA-CQ-06','FE-CQ-09'],
 'Складність і розмір компонентів':['FE-CQ-03','FE-COMP-08','FE-COMP-10','FE-CQ-12','FE-TW-08'],
 'Типи й інкапсуляція (enum, readonly, Record, чисті функції)':['BE-CQ-01','FE-CQ-01','QA-CQ-02','FE-CQ-13','BE-CQ-02','BE-CQ-09'],
 'Обробка помилок, логування, безпека':['BE-ERR-03','BE-CODE-04','BE-CODE-05','BE-SEC-01','BE-SEC-03','BE-SEC-05','FE-DATA-04'],
 'Тестованість і якість тестів':['FE-TEST-02','BE-DATA-05','QA-DATA-03','QA-API-01','QA-API-04','QA-UI-01','QA-DATA-01','QA-DATA-06','QA-BOX-03'],
 'База даних (іменовані обмеження, down-міграції)':['BE-MIG-04','BE-MIG-02'],
 'Дизайн-токени й зображення':['FE-TW-03','FE-TW-07','FE-PERF-05'],
}
EXCL=['FE-COMP-02','FE-ROUTE-02','BE-CQ-19','FE-NAME-01','FE-NAME-04','FE-PRIME-06','FE-STRUCT-11','FE-TW-01','FE-TEXT-06','FE-AUTH-01','QA-TRACE-01']
lines={'A1':13471,'AD1':17390,'A3':9356,'AD3':18160}
runs=['A1','AD1','A3','AD3']
cnt={r:collections.Counter() for r in runs}
for r in runs:
  for p in ['be','fe','qa']:
    for f in json.load(open(f'{r}-{p}.json')): cnt[r][f['rule']]+=1
known=set(sum(B.values(),[]))|set(EXCL)
for r in runs:
  unk=[k for k in cnt[r] if k not in known]
  if unk: print('UNCLASSIFIED',r,unk)
print('group | '+' | '.join(runs))
tot={r:0 for r in runs}
for g,ids in B.items():
  v=[sum(cnt[r][i] for i in ids) for r in runs]
  for r,x in zip(runs,v): tot[r]+=x
  print(g,'|',' | '.join(map(str,v)))
print('ПОРТАТИВНІ разом |',' | '.join(str(tot[r]) for r in runs))
print('на 1000 рядків |',' | '.join(f"{1000*tot[r]/lines[r]:.1f}" for r in runs))
print('структурні фабрики (виключено) |',' | '.join(str(sum(cnt[r][i] for i in EXCL)) for r in runs))
print('усього |',' | '.join(str(sum(cnt[r].values())) for r in runs))
