import json,sys,collections
for n in sys.argv[1:]:
    try: d=json.load(open(f'{n}.json'))
    except Exception as e: print(n,'missing'); continue
    c=collections.Counter(m['status'] for f in d['files'].values() for m in f['mutants'])
    killed=c['Killed']+c['Timeout']; survived=c['Survived']; nocov=c['NoCoverage']; detected=killed; undetected=survived+nocov
    valid=detected+undetected; score=100*detected/valid if valid else 0; covered=100*detected/(detected+survived) if detected+survived else 0
    print(f"{n}\tmutants {valid}\tscore {score:.1f}%\tscore-on-covered {covered:.1f}%\tsurvived {survived}\tno-coverage {nocov}\terrors {c['RuntimeError']+c['CompileError']}")
