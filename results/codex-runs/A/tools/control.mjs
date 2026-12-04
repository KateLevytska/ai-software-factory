#!/usr/bin/env node
// Pause/resume the environment without changing the product or starting a new thread.
import { spawnSync } from 'node:child_process';
import { appendFileSync, realpathSync, existsSync, openSync, readSync, closeSync, readFileSync, readdirSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { resolve, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
const read = path => readFileSync(path,'utf8');
const json = path => JSON.parse(read(path));
const delay = ms => new Promise(done=>setTimeout(done,ms));
const quote = value => `'${String(value).replaceAll("'", "'\\''")}'`;
export function recoverThread(out, persist=true) {
  const dir=join(out,'logs');
  const logs=existsSync(dir)?readdirSync(dir).filter(n=>/^session-\d+\.jsonl$/.test(n)).sort((a,b)=>Number(b.match(/\d+/)[0])-Number(a.match(/\d+/)[0])):[];
  for(const name of logs){
    // thread.started is the first event. Read only a bounded prefix of large live logs.
    const fd=openSync(join(dir,name),'r');const buffer=Buffer.alloc(65536);let text;
    try{text=buffer.subarray(0,readSync(fd,buffer,0,buffer.length,0)).toString('utf8');}finally{closeSync(fd);}
    for(const line of text.split('\n')){try{const event=JSON.parse(line);if(event.type==='thread.started'&&typeof event.thread_id==='string'&&event.thread_id){if(persist&&(!existsSync(join(out,'thread-id'))||read(join(out,'thread-id')).trim()!==event.thread_id))writeFileSync(join(out,'thread-id'),event.thread_id+'\n');return event.thread_id;}}catch{}}
  }
  const p=join(out,'thread-id');return existsSync(p)?read(p).trim():'';
}
function processes(){
  const result=spawnSync('ps',['-axo','pid=,ppid=,stat=,command='],{encoding:'utf8'});
  if(result.status!==0||result.error)throw Error('Cannot inspect processes safely. Run pause.command from Terminal.');
  return result.stdout.split('\n').flatMap(line=>{const m=/^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.+)$/.exec(line);return m?[{pid:Number(m[1]),ppid:Number(m[2]),state:m[3],command:m[4]}]:[];});
}
function activeRunner(out, table){
  const file=join(out,'run.pid');if(!existsSync(file))return null;
  const pid=Number(read(file).trim());if(!Number.isInteger(pid)||pid<2)throw Error('Invalid runner PID; no process stopped.');
  const p=table.find(p=>p.pid===pid&&!p.state.startsWith('Z'));
  if(!p)return null;
  const meta=json(join(out,'experiment.json'));
  const cwd=spawnSync('lsof',['-a','-p',String(pid),'-d','cwd','-Fn'],{encoding:'utf8'});
  if(!p.command.includes('run.sh')||cwd.status!==0||!cwd.stdout.split('\n').includes('n'+realpathSync(meta.kit)))throw Error('Runner PID does not belong to this kit; no process stopped.');
  return p;
}
export async function pause(out){
  out=resolve(out);const table=processes();const runner=activeRunner(out,table);
  if(!runner){console.log('Цей запуск уже зупинений. Для продовження відкрийте resume.command.');return;}
  const thread=recoverThread(out);
  if(!thread)throw Error('Сесія Codex ще не створена. Дочекайтеся завершення підготовки; пауза з продовженням стане доступною після старту сесії.');
  const tree=[];const walk=pid=>{for(const child of table.filter(p=>p.ppid===pid)){walk(child.pid);tree.push(child);}};walk(runner.pid);
  const at=new Date().toISOString();
  writeFileSync(join(out,'pause.json'),JSON.stringify({state:'pausing',at,thread,runner:runner.pid},null,2)+'\n');
  appendFileSync(join(out,'timeline.tsv'),at+'\tpaused by hand\n');
  // Stop the orchestrating shell before its children so it cannot start another check or turn.
  try{process.kill(runner.pid,'SIGTERM');}catch(e){if(e.code!=='ESRCH')throw e;}
  for(const child of tree)try{process.kill(child.pid,'SIGTERM');}catch(e){if(e.code!=='ESRCH')throw e;}
  const captured=[runner,...tree];
  const remaining=()=>{const now=processes();return captured.filter(p=>now.some(n=>n.pid===p.pid&&n.command===p.command&&!n.state.startsWith('Z')));};
  let live=remaining();const deadline=Date.now()+6000;
  while(live.length&&Date.now()<deadline){await delay(200);live=remaining();}
  for(const p of live)try{process.kill(p.pid,'SIGKILL');}catch(e){if(e.code!=='ESRCH')throw e;}
  if(live.length){await delay(200);if(remaining().length)throw Error('Some processes are still stopping. Do not resume until they exit.');}
  recoverThread(out);rmSync(join(out,'run.pid'),{force:true});
  writeFileSync(join(out,'pause.json'),JSON.stringify({state:'paused',at,thread,stoppedAt:new Date().toISOString()},null,2)+'\n');
  console.log('Поставлено на паузу: '+basename(out)+'. Файли, незакомічені зміни, база та сесія збережені. Для продовження відкрийте resume.command.');
}
export function selectRun(kit, purpose, requested=process.env.RUN_ID){
  kit=resolve(kit);const root=join(kit,'runs');
  if(requested&&!/^[a-zA-Z0-9_-]+$/.test(requested))throw Error('Invalid RUN_ID.');
  const dirs=requested?[join(root,requested)]:existsSync(root)?readdirSync(root).map(n=>join(root,n)).filter(p=>statSync(p).isDirectory()).sort((a,b)=>statSync(b).mtimeMs-statSync(a).mtimeMs):[];
  const table=processes();
  for(const out of dirs){
    if(!existsSync(join(out,'experiment.json')))continue;
    if(purpose==='pause') {if(activeRunner(out,table))return out;continue;}
    if(!recoverThread(out,false))continue;
    if(existsSync(join(out,'result.json'))&&json(join(out,'result.json')).checksPassed===true)continue;
    if(activeRunner(out,table))throw Error('Цей запуск ще працює. Спочатку відкрийте pause.command; другий процес не запущено.');
    return out;
  }
  throw Error(purpose==='pause'?'Немає активного запуску для паузи.':'Немає незавершеного запуску з сесією для продовження.');
}
export function resumeEnvironment(out){
  const meta=json(join(out,'experiment.json'));
  if(!recoverThread(out))throw Error('No saved Codex session.');
  const lines=read(join(out,'timeline.tsv'));
  const ports=/\tproduct .+?, ports backend (\d+), frontend (\d+), db (\d+)/.exec(lines);
  if(!ports)throw Error('Run ports are missing from timeline.');
  const settings={RESUME_RUN:basename(out),MODEL:meta.model,EFFORT:meta.effort,FACTORY:meta.factory,BACKEND_PORT:ports[1],FRONTEND_PORT:ports[2],DB_PORT:ports[3]};
  const budget=/budget (\d+)h, resumes (\d+)/.exec(lines);if(budget){settings.BUDGET_HOURS=budget[1];settings.MAX_RESUMES=budget[2];}
  return Object.entries(settings).map(([key,value])=>`export ${key}=${quote(value)}`).join('\n');
}
if(process.argv[1]&&realpathSync(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const [action,kit,purpose]=process.argv.slice(2);
    if(action==='pause')await pause(selectRun(kit,'pause'));
    else if(action==='resume-env')console.log(resumeEnvironment(selectRun(kit,'resume')));
    else if(action==='select')console.log(selectRun(kit,purpose));
    else throw Error('Unknown control action.');
  }catch(error){console.error(error.message);process.exitCode=2;}
}
