import json,sys,re,glob,os,collections
run,prod=sys.argv[1],sys.argv[2]
tools=collections.Counter(); outside=[]; net=[]
for f in sorted(glob.glob(os.path.join(run,'logs','session-*.jsonl'))):
    for line in open(f,errors='ignore'):
        try: m=json.loads(line)
        except: continue
        if m.get('type')!='assistant': continue
        for c in m.get('message',{}).get('content',[]):
            if c.get('type')!='tool_use': continue
            n=c['name']; i=c.get('input',{}); tools[n]+=1
            s=json.dumps(i,ensure_ascii=False)
            for p in re.findall(r'(/(?:Users|private|tmp|var|etc|opt|home)[^\s"\'\\;|&)]*)',s):
                if not p.startswith(prod) and not p.startswith('/tmp') and not p.startswith('/private/tmp') and not p.startswith('/dev/'):
                    outside.append((n,p[:120]))
            if n in('WebFetch','WebSearch') or re.search(r'\b(curl|wget)\b[^|]*https?://(?!localhost|127\.0\.0\.1)',s) or re.search(r'npm (i|install|add)\b',s):
                net.append((n,s[:160]))
print(os.path.basename(run),'tool calls',sum(tools.values()),dict(tools.most_common()))
print('  paths outside product:',len(outside)); [print('   ',x) for x in collections.Counter(outside).most_common(12)]
print('  network/install:',len(net)); [print('   ',x) for x in net[:8]]
