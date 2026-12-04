import json,sys,glob,os
for run in sys.argv[1:]:
    mu=None; tot={'in':0,'out':0,'cr':0,'cc':0}; cost=0; dur=0; turns=0; calls=0; res=None
    for f in sorted(glob.glob(os.path.join(run,'logs','session-*.jsonl'))):
        last=None
        for line in open(f,errors='ignore'):
            try: m=json.loads(line)
            except: continue
            if m.get('type')=='assistant': calls+=1
            if m.get('type')=='result': last=m
        if last:
            u=last.get('usage',{})
            tot['in']+=u.get('input_tokens',0); tot['out']+=u.get('output_tokens',0)
            tot['cr']+=u.get('cache_read_input_tokens',0); tot['cc']+=u.get('cache_creation_input_tokens',0)
            cost+=last.get('total_cost_usd',0); dur+=last.get('duration_ms',0); turns+=last.get('num_turns',0)
            mu=last.get('modelUsage')
    T=sum(tot.values())
    print(os.path.basename(run.rstrip('/')), {k:round(v/1e6,2) for k,v in tot.items()}, 'total M',round(T/1e6,1),'cacheread %',round(100*tot['cr']/T,1) if T else None,'cost',round(cost,2),'dur min',round(dur/60000,1),'turns',turns,'assistant msgs',calls)
    if mu: print('   models', {k:round(v.get('costUSD',0),2) for k,v in mu.items()})
