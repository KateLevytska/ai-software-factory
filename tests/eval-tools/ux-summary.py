import json,sys,os
d=sys.argv[1]
print('product\tpages\tfocus stops\tno visible focus %\tlogin: email/password/submit by Tab\tskip link\tmain/nav\tmobile hscroll pages\tmobile overflowing els\ttargets <24px % (mobile)\ttext <12px (mobile)')
for n in ['A3','CA3','AD3','CAD3','C3']:
    p=os.path.join(d,n+'.json')
    if not os.path.exists(p): print(n,'missing'); continue
    r=json.load(open(p))['pages']; ks=[x['keyboard'] for x in r.values() if x['keyboard'] and 'stops' in x['keyboard']]
    stops=sum(k['stops'] for k in ks); nov=sum(k['withoutVisibleFocus'] for k in ks)
    lg=r.get('login',{}).get('keyboard',{}); 
    ms=[x['layout'].get('mobile',{}) for x in r.values()]; ms=[m for m in ms if 'interactive' in m]
    tg=sum(m['interactive'] for m in ms); st=sum(m['targetsBelow24px'] for m in ms)
    print(f"{n}\t{len(r)}\t{stops}\t{100*nov/max(1,stops):.0f}\t{lg.get('reachesEmail')}/{lg.get('reachesPassword')}/{lg.get('reachesSubmit')}\t{sum(k['skipLink'] for k in ks)}/{len(ks)}\t{sum(k['main'] for k in ks)}/{sum(k['nav'] for k in ks)}\t{sum(m['horizontalScroll'] for m in ms)}\t{sum(m['overflowingElements'] for m in ms)}\t{100*st/max(1,tg):.0f}\t{sum(m['textBelow12px'] for m in ms)}")
