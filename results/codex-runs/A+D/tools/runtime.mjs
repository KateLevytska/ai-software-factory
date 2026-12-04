#!/usr/bin/env node
// Provider adapter: isolated Codex configuration, bounded sessions, audit and usage.
import { spawn, spawnSync } from 'node:child_process';
import { recoverThread, pause } from './control.mjs';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync, statSync, openSync, closeSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';
import { homedir } from 'node:os';

const [action, ...args] = process.argv.slice(2);
const read = p => readFileSync(p, 'utf8');
const json = p => JSON.parse(read(p));
const save = (p, v) => writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
const hash = p => createHash('sha256').update(readFileSync(p)).digest('hex');
const files = p => !existsSync(p) ? [] : statSync(p).isDirectory()
  ? readdirSync(p).flatMap(n => files(join(p, n))) : [p];
const events = p => existsSync(p) ? read(p).split('\n').flatMap(line => {
  try { return [JSON.parse(line)]; } catch { return []; }
}) : [];
const logPaths = out => existsSync(join(out, 'logs')) ? readdirSync(join(out, 'logs'))
  .filter(n => /^session-\d+\.jsonl$/.test(n)).sort((a,b) => Number(a.match(/\d+/)[0])-Number(b.match(/\d+/)[0]))
  .map(n => join(out, 'logs', n)) : [];
const q = s => JSON.stringify(s); // TOML basic strings accept these escaped paths.
const shellQuote = s => `'${String(s).replaceAll("'", "'\\''")}'`;
const constraints = `\n# Experiment execution constraints\n\nWork as one agent without delegation or other model calls. Do not use web search, MCP, plugins, external repositories or previous runs. Network access is limited to the local product API, frontend and database. Do not install packages, change dependency sets or lockfiles, or push to remote repositories. Owner inputs, this file, skills and knowledge inputs are read-only. Do not add .codex configuration or change experiment controls. Keep implementation and tests inside this repository. The environment has already installed dependencies and started PostgreSQL.\n`;
function protectedPaths(product, mode) {
  const result = ['AGENTS.md', '.agents', '.factory', 'docs/owner', '.codex', '.claude'];
  for (const root of ['frontend','backend','qa']) {
    result.push(`${root}/package-lock.json`);
    if (mode === 'ad') result.push(...['package.json','tsconfig.json','eslint.config.js'].map(n => `${root}/${n}`));
  }
  if (mode === 'ad') result.push('qa/playwright.config.ts');
  return result;
}
function configure(product, out, kit, factory, model, effort) {
  const mode = json(join(kit,'SOURCE.json')).mode;
  // Never inherit provider controls from the skeleton.
  for (const p of ['.claude','.codex','CLAUDE.md']) rmSync(join(product,p),{recursive:true,force:true});
  const agents = join(product,'AGENTS.md');
  writeFileSync(agents, (mode === 'ad' ? read(join(kit,'AGENTS.md')) : '# Experiment workspace\n') + constraints);
  for (const p of files(join(product,'.agents'))) {
    if (/\.(md|mjs|js|json|yaml|yml|sh|ts)$/.test(p)) {
      const before = read(p);
      const after = before.replaceAll('.claude/skills', '.agents/skills').replaceAll('CLAUDE.md', 'AGENTS.md');
      if (after !== before) writeFileSync(p, after);
    }
  }
  const home = join(out,'codex-home'); mkdirSync(home,{recursive:true,mode:0o700});
  const protectedInputs = protectedPaths(product,mode);
  const config = [
    `model = ${q(model)}`, `model_reasoning_effort = ${q(effort)}`,
    'approval_policy = "never"', 'default_permissions = "experiment"',
    'web_search = "disabled"', 'cli_auth_credentials_store = "file"',
    '[features]', ...['multi_agent','multi_agent_v2','apps','plugins','memories','hooks','browser_use','computer_use','image_generation','in_app_browser','shell_snapshot'].map(n => `${n} = false`),
    'network_proxy = true',
    '[skills.bundled]', 'enabled = false',
    '[shell_environment_policy]', 'inherit = "core"', 'ignore_default_excludes = false',
    '[shell_environment_policy.set]', `COMPOSE_PROJECT_NAME = ${q(process.env.COMPOSE_PROJECT_NAME || 'codex-experiment')}`,
    `API_URL = ${q(process.env.API_URL || 'http://localhost:3311')}`, `BASE_URL = ${q(process.env.BASE_URL || 'http://localhost:4411')}`,
    'GIT_CONFIG_COUNT = "2"', 'GIT_CONFIG_KEY_0 = "user.name"', 'GIT_CONFIG_VALUE_0 = "experiment-agent"',
    'GIT_CONFIG_KEY_1 = "user.email"', 'GIT_CONFIG_VALUE_1 = "agent@localhost"',
    '[permissions.experiment]', 'extends = ":workspace"',
    '[permissions.experiment.filesystem]',
    ...[factory,kit,dirname(kit),resolve(kit,'../../..'),join(homedir(),'Local Sites/thesis'),join(homedir(),'experiment-runs'),join(homedir(),'codex-experiment-runs'),join(homedir(),'codex-experiment-runs-02'),join(homedir(),'.codex'),join(homedir(),'.agents'),join(homedir(),'.claude'),'/etc/codex/skills'].map(p => `${q(resolve(p))} = "deny"`),
    // Deny sibling runs but grant this run's product explicitly.
    `${q(dirname(dirname(product)))} = "deny"`, `${q(product)} = "write"`, `${q(join(product,".git"))} = "write"`,
    ...protectedInputs.map(p => `${q(join(product,p))} = "read"`),
    '[permissions.experiment.network]', 'enabled = true', 'mode = "limited"', 'allow_local_binding = true',
    '[permissions.experiment.network.domains]', '"localhost" = "allow"', '"127.0.0.1" = "allow"', '"::1" = "allow"',
    `[projects.${q(product)}]`, 'trust_level = "trusted"',
  ];
  // Disable discovery of personal/admin skills even before sandboxed commands run.
  for (const dir of [join(homedir(),'.agents/skills'),join(homedir(),'.codex/skills'),'/etc/codex/skills']) {
    for (const p of files(dir).filter(p => p.endsWith('/SKILL.md'))) config.push('[[skills.config]]',`path = ${q(p)}`,'enabled = false');
  }
  writeFileSync(join(home,'config.toml'),config.join('\n')+'\n',{mode:0o600});
  const protectedFiles = protectedInputs.flatMap(p => files(join(product,p))).map(p => ({path:relative(product,p),sha256:hash(p)}));
  const revisionFile = join(factory,'FACTORY-REVISION');
  const revision = existsSync(revisionFile) ? read(revisionFile).trim() : spawnSync('git',['-C',factory,'rev-parse','HEAD'],{encoding:'utf8'}).stdout.trim();
  const meta = {mode,model,effort,product,out,kit,factory,revision,ports:{api:process.env.API_URL??null,frontend:process.env.BASE_URL??null,compose:process.env.COMPOSE_PROJECT_NAME??null},protectedInputs,protectedFiles,
    configSha256:hash(join(home,'config.toml')),promptSha256:hash(join(kit,'PROMPT.md')),
    inputRates: Object.fromEntries(['INPUT_USD_PER_MILLION','CACHED_INPUT_USD_PER_MILLION','OUTPUT_USD_PER_MILLION'].map(k=>[k,process.env[k] ?? null]))};
  save(join(out,'experiment.json'),meta);
  save(join(out,'harness-manifest.json'),{files:files(product).filter(p=>!p.includes('/.git/')).map(p=>({path:relative(product,p),sha256:hash(p)}))});
  console.log(`Codex ${mode}: isolated config, ${protectedFiles.length} protected files; model ${model}, effort ${effort}`);
}
function audit(product,out) {
  const meta=json(join(out,'experiment.json')); const violations=[];
  for(const item of meta.protectedFiles) if(!existsSync(join(product,item.path)) || hash(join(product,item.path))!==item.sha256) violations.push(item.path);
  const expected=new Set(meta.protectedFiles.map(x=>x.path));
  for(const p of meta.protectedInputs.flatMap(p=>files(join(product,p)))) if(!expected.has(relative(product,p))) violations.push(relative(product,p));
  for(const root of ['frontend','backend','qa']) {
    // A is allowed to change scripts, but never its dependency set. Compare against harness snapshot below.
    const initial=json(join(out,'initial-dependencies.json'))[root];
    const current=json(join(product,root,'package.json'));
    if(JSON.stringify([current.dependencies??{},current.devDependencies??{}])!==JSON.stringify(initial)) violations.push(`${root}/package.json dependencies`);
  }
  const result={checkedAt:new Date().toISOString(),violations}; save(join(out,'input-audit.json'),result);
  if(violations.length) {console.error(`Protected inputs changed: ${violations.join(', ')}`);process.exitCode=2;}
}
function summarize(out) {
 const meta=json(join(out,'experiment.json')); const usage={input_tokens:0,cached_input_tokens:0,output_tokens:0}; let turns=0;
 const sessions=logPaths(out).map(p=>{const es=events(p);const completed=es.filter(e=>e.type==='turn.completed'&&e.usage); for(const e of completed){turns++; for(const k of Object.keys(usage)) usage[k]+=Number(e.usage[k]??0);}return {log:relative(out,p),completedTurns:completed.length,thread:es.find(e=>e.type==='thread.started')?.thread_id??null};});
 const rates=Object.values(meta.inputRates); const priced=rates.every(r=>r!==null && r!=='' && Number.isFinite(Number(r)) && Number(r)>=0);
 const costUsd=priced ? ((usage.input_tokens-usage.cached_input_tokens)*Number(rates[0])+usage.cached_input_tokens*Number(rates[1])+usage.output_tokens*Number(rates[2]))/1e6:null;
 const metrics={model:meta.model,effort:meta.effort,usage,sessions,completedTurns:turns,costUsd,costKind:priced?'API-equivalent estimate':'not configured',usageComplete:sessions.every(s=>s.completedTurns>0),note:'Interrupted/failed turns can have unreported usage; subscription charge is not API-equivalent cost. Input tokens include cached input tokens.'};
 save(join(out,'metrics.json'),metrics); console.log(JSON.stringify(metrics));
}
async function session(product,out,bin,model,effort,index,thread,deadline,message) {
 const log=join(out,'logs',`session-${index}.jsonl`), err=join(out,'logs',`session-${index}.stderr`);
 const argv=['--no-daemon','-C',product,'-a','never','exec'];
 if(thread) argv.push('resume',thread);
 argv.push('--strict-config','--json','--model',model,'-c',`model_reasoning_effort=${q(effort)}`,message);
 const stdout=openSync(log,'w'),stderr=openSync(err,'w');
 const env={...process.env,CODEX_HOME:join(out,'codex-home')};
 for(const key of Object.keys(env)) if(key.startsWith('CODEX_') && key!=='CODEX_HOME' && key!=='CODEX_API_KEY') delete env[key];
 const child=spawn(bin,argv,{cwd:product,env,stdio:['ignore',stdout,stderr],detached:true});
 let timedOut=false;let stopped=false;
 const stop=()=>{stopped=true;try{process.kill(-child.pid,'SIGTERM');}catch{}};
 process.on('SIGTERM',stop);process.on('SIGINT',stop);process.on('SIGHUP',stop);
 const timer=setInterval(()=>{recoverThread(out);if(Date.now()/1000>=Number(deadline)){timedOut=true;stop();}},250);
 let killTimer;
 child.once('spawn',()=>{killTimer=setInterval(()=>{if(stopped)try{process.kill(-child.pid,'SIGKILL');}catch{}},2000);});
 const status=await new Promise(resolve=>{child.once('error',e=>resolve({code:1,error:e.message}));child.once('exit',(code,signal)=>resolve({code,signal}));});
 clearInterval(timer);clearInterval(killTimer);closeSync(stdout);closeSync(stderr);
 const es=events(log); const id=es.find(e=>e.type==='thread.started')?.thread_id || thread;
 if(id)writeFileSync(join(out,'thread-id'),id+'\n');
 const terminal=es.filter(e=>['error','turn.failed'].includes(e.type));
 const text=JSON.stringify(terminal)+' '+read(err);
 const rateLimited=(status.code!==0||terminal.length>0)&& /usage limit|rate.?limit|limit reached|quota|overloaded|429/i.test(text);
 const outcome=timedOut?4:rateLimited?3:status.code===0 && es.some(e=>e.type==='turn.completed') && !terminal.length?0:2;
 save(join(out,'logs',`session-${index}.status.json`),{...status,outcome,thread:id||null,model,effort});
 process.exitCode=outcome;
}
function resumeState(out){
 const meta=json(join(out,'experiment.json'));const entries=read(join(out,'timeline.tsv')).split('\n').filter(Boolean).map(line=>{const [date,...rest]=line.split('\t');return {time:Date.parse(date.replace(/([+-]\d{2})(\d{2})$/,'$1:$2')),text:rest.join('\t')};});
 const logs=logPaths(out);if(!logs.length)throw Error('No session started: choose a new RUN_ID.');
 let used=0;for(const p of logs){const index=Number(p.match(/session-(\d+)\.jsonl$/)[1]);const start=entries.find(e=>e.text===`session ${index} start`);const end=entries.find(e=>e.text.startsWith(`session ${index} end`)) || (start && entries.find(e=>e.time>=start.time && e.text==='paused by hand'));if(start)used+=Math.max(0,(end?.time??statSync(p).mtimeMs)-start.time);}
 const thread=recoverThread(out);
 const start=entries.map(e=>/^start commit ([a-f0-9]+)$/.exec(e.text)?.[1]).find(Boolean);if(!start||!thread)throw Error('No start commit or resumable thread.');
 const values={PRODUCT:meta.product,START_COMMIT:start,SESSION_ID:thread,NEXT_INDEX:Number(logs.at(-1).match(/session-(\d+)\.jsonl$/)[1])+1,USED_SECONDS:Math.round(used/1000),RESUMES_USED:entries.filter(e=>e.text.startsWith('resume for failing checks')).length};
 console.log(Object.entries(values).map(([k,v])=>`${k}=${shellQuote(v)}`).join('\n'));
}
try {
 if(action==='configure') {configure(...args);const [product,out]=args; save(join(out,'initial-dependencies.json'),Object.fromEntries(['frontend','backend','qa'].map(root=>{const p=json(join(product,root,'package.json'));return [root,[p.dependencies??{},p.devDependencies??{}]];})));}
 else if(action==='verify') {const [product,out,kit,factory,model,effort]=args;const meta=json(join(out,'experiment.json'));if(meta.model!==model||meta.effort!==effort||meta.product!==product||meta.configSha256!==hash(join(out,'codex-home/config.toml'))||meta.ports.api!==(process.env.API_URL??null)||meta.ports.frontend!==(process.env.BASE_URL??null)||meta.ports.compose!==(process.env.COMPOSE_PROJECT_NAME??null))throw Error('Run configuration changed: resume must keep model, effort, product and permissions.');audit(product,out);}
 else if(action==='audit')audit(...args);
 else if(action==='summarize')summarize(...args);
 else if(action==='pause')await pause(resolve(args[0]));
 else if(action==='thread')console.log(recoverThread(args[0]));
 else if(action==='resume-state')resumeState(...args);
 else if(action==='session')await session(...args);
 else throw Error(`Unknown action ${action}`);
} catch(error){console.error(error.message);process.exitCode=2;}
