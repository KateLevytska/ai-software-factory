#!/usr/bin/env python3
"""Every agent failure of one factory run and the money it cost.
Usage: analyze_run.py <run-N.db> <out-dir>
Writes events.jsonl (one rejection or technical failure each, with lostUsd) and causes.json.
Lost money: the first run of each purpose (task, review, qa, qa-review, design-review, merge) of a task is the work itself;
every later run of that purpose is a repeat and its cost is lost to the latest rejection before it started.
A technical failure (restart, runtime error, stop) loses its own cost; its retry is then the work itself.
A rejection with several causes splits its loss evenly between them.
A person's decision that ends a run (accepted, corrected by a human) is no failure and loses nothing.
Run it from the repository: python3 tools/analyze_run.py apps/orchestrator/run-12.db /tmp/run-12-analysis"""
import json, os, shutil, sqlite3, sys, tempfile, collections

TECH = {'interrupted by a restart': 'tech:restart', 'Reached maximum number of turns': 'tech:max-turns',
        '529 Overloaded': 'tech:api-529', 'stopped by a human': 'tech:stopped-by-owner'}
# A person's decision ends the run: not a failure of the agent nor of the Factory (run-11: four
# "accepted by a human" counted as tech:other).
HUMAN_ENDINGS = ('accepted by a human', 'corrected by a human')

def connect(db):
    tmp = tempfile.mkdtemp()
    for s in ('', '-wal'):
        if os.path.exists(db + s): shutil.copy(db + s, os.path.join(tmp, 'r.db' + s))
    return sqlite3.connect(os.path.join(tmp, 'r.db'))

def blocking_rules(findings):
    major = [f for f in findings if f.get('severity') in ('major', 'blocking')]
    return sorted({f.get('rule') or 'no-rule' for f in (major or findings)}), (major or findings)

def main(db, out):
    c = connect(db); os.makedirs(out, exist_ok=True)
    runs = {}
    for rid, doc in c.execute("select id, doc from runs"):
        d = json.loads(doc); runs[rid] = d
    results = {rid: json.loads(doc) for rid, doc in c.execute("select run_id, doc from results")}
    finished = {rid: json.loads(data) for rid, data in c.execute("select run_id, data from events where type='run.finished'")}
    events = []
    # gate failures, one event per run
    gates = collections.defaultdict(list)
    for rid, ts, task, data in c.execute("select run_id, ts, task_id, data from events where type='quality.check' and status='fail' order by seq"):
        d = json.loads(data); gates[(rid, task)].append((ts, d))
    for (rid, task), items in gates.items():
        r = runs.get(rid, {})
        events.append({'kind': 'gate', 'ts': items[0][0], 'task': task, 'run': rid, 'role': r.get('role'), 'purpose': r.get('purpose'),
                       'causes': sorted({'gate:' + d.get('gate') for _, d in items}),
                       'details': [m for _, d in items for m in ([f.get('message') for f in d.get('findings') or []] or [d.get('detail')])][:30]})
    for rid, r in runs.items():
        res = results.get(rid, {}); fin = finished.get(rid, {})
        end = r.get('endedAt') or r.get('startedAt')
        verdict = (res.get('review') or {}).get('verdict')
        if verdict == 'request_changes':
            rules, fs = blocking_rules(res['review'].get('findings', []))
            events.append({'kind': r.get('purpose'), 'ts': end, 'task': r.get('taskId'), 'run': rid, 'role': r.get('role'), 'purpose': r.get('purpose'),
                           'causes': [f"{r.get('purpose')}:{x}" for x in rules],
                           'details': [f"[{f.get('severity')}] {f.get('rule')}: {f.get('message')}" for f in fs][:30]})
        if r.get('purpose') == 'qa' and (res.get('defects') or res.get('status') == 'needs_rework'):
            events.append({'kind': 'qa-defects', 'ts': end, 'task': r.get('taskId'), 'run': rid, 'role': r.get('role'), 'purpose': 'qa',
                           'causes': ['qa:product-defect'], 'details': [f"{d.get('acId')}: {d.get('title')}" for d in res.get('defects') or []] or [res.get('summary')]})
        if r.get('status') == 'succeeded' and not res and r.get('purpose') not in ('merge',) and rid in finished:
            events.append({'kind': 'technical', 'ts': end, 'task': r.get('taskId'), 'run': rid, 'role': r.get('role'), 'purpose': r.get('purpose'),
                           'causes': ['tech:result-not-saved'], 'details': ['the run succeeded but its result is not in the database'], 'technical': True})
        if r.get('status') in ('failed', 'stopped') and res.get('status') not in ('needs_input', 'needs_rework'):
            text = (fin.get('summary') or fin.get('error') or res.get('summary') or '')
            if any(ending in text for ending in HUMAN_ENDINGS): continue
            cause = next((v for k, v in TECH.items() if k in text), None)
            if r.get('purpose') == 'design-review' and res.get('status') == 'failed': cause = 'tech:design-capture'
            events.append({'kind': 'technical', 'ts': end, 'task': r.get('taskId'), 'run': rid, 'role': r.get('role'), 'purpose': r.get('purpose'),
                           'causes': [cause or 'tech:other'], 'details': [text[:400]], 'technical': True})
    for ts, task, data in c.execute("select ts, task_id, data from events where type='task.state_changed' order by seq"):
        d = json.loads(data)
        if d.get('cause') == 'environment' and d.get('to') == 'BLOCKED':
            events.append({'kind': 'environment', 'ts': ts, 'task': task, 'run': None, 'causes': ['env:blocked'], 'details': [d.get('reason')]})
        if d.get('cause') == 'human' and d.get('to') == 'REWORK' and d.get('from') in ('WAITING', 'DONE'):
            decided = (d.get('reason') or '').startswith(('Answers of the product owner', 'The product owner chose', 'The product owner renamed', "The owner's corrections", 'The product owner changed'))
            # Her decision (answers, a rename, a scheme): the rework it needs is no loss, it only stops attribution.
            events.append({'kind': 'owner', 'ts': ts, 'task': task, 'run': None, 'causes': ['owner:decision' if decided else 'owner:returned'],
                           'details': [(d.get('reason') or '')[:400]], 'noLoss': decided})
    events.sort(key=lambda e: e['ts'])
    for e in events: e['lostUsd'] = 0.0; e['lostRuns'] = []
    # attribute repeats
    by_task = collections.defaultdict(list)
    for rid, r in runs.items(): by_task[r.get('taskId')].append((r.get('startedAt'), rid, r))
    tech_runs = {e['run'] for e in events if e.get('technical')}
    for e in events:
        if e.get('technical'): e['lostUsd'] += runs[e['run']].get('costUsd') or 0; e['lostRuns'].append(e['run'])
    unattributed = []
    for task, lst in by_task.items():
        lst.sort(); seen = set()
        task_events = [e for e in events if e['task'] == task and not e.get('technical')]
        for start, rid, r in lst:
            if rid in tech_runs: continue
            p = r.get('purpose')
            if p == 'brand-variants': continue  # the owner asks for each drawing on the card: not a repeat
            if p not in seen: seen.add(p); continue
            prior = [e for e in task_events if e['ts'] <= start]
            if prior: prior[-1]['lostUsd'] += r.get('costUsd') or 0; prior[-1]['lostRuns'].append(rid)
            else: unattributed.append((rid, r.get('costUsd')))
    for e in [e for e in events if e.get('noLoss')]:
        unattributed += [(rid, runs[rid].get('costUsd')) for rid in e['lostRuns']]
    events = [e for e in events if not e.get('noLoss')]
    causes = collections.defaultdict(lambda: {'events': 0, 'lostUsd': 0.0, 'tasks': set(), 'roles': set(), 'examples': []})
    for e in events:
        share = e['lostUsd'] / len(e['causes'])
        for cause in e['causes']:
            a = causes[cause]; a['events'] += 1; a['lostUsd'] += share; a['tasks'].add(e['task']); a['roles'].add(e.get('role') or '-')
            if len(a['examples']) < 6: a['examples'].append({'task': e['task'], 'run': e['run'], 'detail': (e['details'] or [''])[0]})
    total = sum(r.get('costUsd') or 0 for r in runs.values())
    with open(os.path.join(out, 'events.jsonl'), 'w') as f:
        for e in events: f.write(json.dumps(e, ensure_ascii=False) + '\n')
    agg = sorted(({'cause': k, 'events': v['events'], 'lostUsd': round(v['lostUsd'], 2), 'tasks': sorted(v['tasks']), 'roles': sorted(v['roles']), 'examples': v['examples']} for k, v in causes.items()), key=lambda x: -x['lostUsd'])
    summary = {'totalUsd': round(total, 2), 'lostUsd': round(sum(e['lostUsd'] for e in events), 2), 'events': len(events),
               'unattributedUsd': round(sum(x[1] or 0 for x in unattributed), 2), 'unattributed': unattributed}
    json.dump({'summary': summary, 'causes': agg}, open(os.path.join(out, 'causes.json'), 'w'), ensure_ascii=False, indent=1)
    print(json.dumps(summary))
    for a in agg: print(f"{a['lostUsd']:8.2f}  {a['events']:3d}  {a['cause']}  {','.join(a['roles'])}")

main(sys.argv[1], sys.argv[2])
