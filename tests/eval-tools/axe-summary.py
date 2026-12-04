# Summary of the axe runs (lighthouse-results/axe/): per product, rules and elements by impact.
import json,glob,os,sys,collections
d=sys.argv[1]; rows=collections.defaultdict(lambda: collections.defaultdict(set)); nodes=collections.defaultdict(collections.Counter); rules=collections.defaultdict(collections.Counter)
for f in glob.glob(os.path.join(d,'*.json')):
  j=json.load(open(f)); prod=os.path.basename(f).split('-')[0]
  for v in j['violations']:
    rows[prod][v['impact']].add(v['id']); nodes[prod][v['impact']]+=len(v['nodes']); rules[prod][v['id']]+=len(v['nodes'])
order=['critical','serious','moderate','minor']
print('| Product | '+' | '.join(f'{i}: rules / elements' for i in order)+' | most frequent |'); print('|'+'---|'*(len(order)+2))
for p in sorted(rows):
  print(f'| {p} | '+' | '.join(f'{len(rows[p][i])} / {nodes[p][i]}' for i in order)+' | '+', '.join(f'{r} ({n})' for r,n in rules[p].most_common(4))+' |')
