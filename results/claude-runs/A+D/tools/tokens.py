#!/usr/bin/env python3
"""Tokens of every experiment run: A (experiment-a-03/runs), A+D (experiment-a-plus-d-03/runs), C (factory run-N.db).

Each model call is counted once: assistant messages are de-duplicated by message id across all
session logs of a run (a resumed session repeats nothing, a message split into blocks repeats its
usage). Works on finished and running runs. Price: A and A+D run Opus, priced as factory pricing.ts (Opus $4 in, $20 out,
$0.2 cache read, cache write x1.25 of input); C takes the factory's own costUsd of each agent run
(pricing.ts per model: its agents run Opus or Sonnet).
Usage: python3 tokens.py [thesis-folder]   (default: the folder two levels up)
"""
import json, os, sqlite3, sys, glob, shutil, tempfile

ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PRICE = {'input': 4.0, 'output': 20.0, 'cacheRead': 0.2, 'cacheWrite': 5.0}  # USD per million
KEYS = ('input', 'output', 'cacheRead', 'cacheWrite')

def cost(u): return sum(u[k] * PRICE[k] for k in KEYS) / 1e6
def total(u): return sum(u[k] for k in KEYS)
def zero(): return dict.fromkeys(KEYS, 0)

def from_logs(run_dir):
    """Per conversation (session_id): the latest result's modelUsage (cumulative over resumes) when the
    conversation has ended; otherwise the de-duplicated assistant messages. The stream carries the
    output tokens of a message only partially, so a conversation without a result has a lower bound
    of output tokens (marked partial)."""
    messages, results = {}, {}
    for log in sorted(glob.glob(os.path.join(run_dir, 'logs', 'session-*.jsonl'))):
        for line in open(log, errors='replace'):
            try: e = json.loads(line)
            except Exception: continue
            t, sid = e.get('type'), e.get('session_id')
            if t == 'assistant':
                m = e.get('message', {}); u = m.get('usage')
                if m.get('id') and u:
                    messages.setdefault(sid, {})[m['id']] = {
                        'input': u.get('input_tokens', 0), 'output': u.get('output_tokens', 0),
                        'cacheRead': u.get('cache_read_input_tokens', 0),
                        'cacheWrite': u.get('cache_creation_input_tokens', 0)}
            elif t == 'result' and e.get('modelUsage'):
                results[sid] = e['modelUsage']
    u, calls, partial = zero(), 0, False
    for sid in set(messages) | set(results):
        calls += len(messages.get(sid, {}))
        if sid in results:
            for mu in results[sid].values():
                u['input'] += mu.get('inputTokens', 0); u['output'] += mu.get('outputTokens', 0)
                u['cacheRead'] += mu.get('cacheReadInputTokens', 0)
                u['cacheWrite'] += mu.get('cacheCreationInputTokens', 0)
        else:
            partial = True
            for v in messages[sid].values():
                for k in KEYS: u[k] += v[k]
    return u, calls, partial

def status(run_dir):
    tl = os.path.join(run_dir, 'timeline.tsv')
    last = open(tl, errors='replace').read().strip().splitlines()[-1] if os.path.exists(tl) else ''
    return last.split('\t')[-1][:70]

def fmt(n): return f'{n:,}'.replace(',', ' ')

rows = []
for mode, folder in (('A', 'experiment-a-03'), ('A+D', 'experiment-a-plus-d-03')):
    for d in sorted(glob.glob(os.path.join(ROOT, folder, 'runs', '*'))):
        if d.endswith('-dry') or not os.path.isdir(os.path.join(d, 'logs')): continue
        u, n, partial = from_logs(d)
        rows.append((mode, os.path.basename(d) + (' (іде; output — нижня межа)' if partial else ''), 'одиночний агент', n, u, cost(u)))

orch = os.path.join(ROOT, 'ai-software-factory', 'apps', 'orchestrator')
per_role = {}
for db in sorted(glob.glob(os.path.join(orch, 'run-*.db')), key=lambda p: int(p.split('run-')[-1][:-3])):
    name = os.path.basename(db)[:-3]
    tmp = tempfile.mkdtemp()
    for f in glob.glob(db + '*'): shutil.copy(f, tmp)
    c = sqlite3.connect(os.path.join(tmp, os.path.basename(db)))
    roles = {}
    for (doc,) in c.execute('select doc from runs'):
        r = json.loads(doc); u = r.get('usage') or {}
        acc = roles.setdefault(r.get('role', '?'), [zero(), 0, 0.0, set()])
        for k in KEYS: acc[0][k] += u.get(k, 0) or 0
        acc[1] += 1
        acc[2] += r.get('costUsd') or 0   # the factory's own price of the run (pricing.ts, per model)
        acc[3].add(r.get('model', '?'))
    per_role[name] = roles
    u = zero(); n = 0; usd = 0.0
    for acc, cnt, c_usd, _ in roles.values():
        for k in KEYS: u[k] += acc[k]
        n += cnt; usd += c_usd
    rows.append(('C', name, f'{len(roles)} ролей', n, u, usd))
    shutil.rmtree(tmp)

print('| Режим | Ран | Агенти | Викликів | Input | Output | Cache read | Cache write | Усього | ≈ $ |')
print('|---|---|---|---:|---:|---:|---:|---:|---:|---:|')
for mode, run, agents, n, u, usd in rows:
    print(f'| {mode} | {run} | {agents} | {n} | {fmt(u["input"])} | {fmt(u["output"])} | {fmt(u["cacheRead"])} | {fmt(u["cacheWrite"])} | {fmt(total(u))} | {usd:.2f} |')
for name in [n for n in per_role if n in sys.argv[2:]] or list(per_role)[-1:]:
    print(f'\n**C {name} — по агентах (ролях)**\n')
    print('| Агент | Модель | Запусків | Input | Output | Cache read | Cache write | Усього | $ |')
    print('|---|---|---:|---:|---:|---:|---:|---:|---:|')
    for role, (u, cnt, usd, models) in sorted(per_role[name].items(), key=lambda x: -x[1][2]):
        print(f'| {role} | {", ".join(sorted(models))} | {cnt} | {fmt(u["input"])} | {fmt(u["output"])} | {fmt(u["cacheRead"])} | {fmt(u["cacheWrite"])} | {fmt(total(u))} | {usd:.2f} |')
