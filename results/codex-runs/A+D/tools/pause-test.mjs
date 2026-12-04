import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,copyFileSync,writeFileSync,readFileSync,existsSync,unlinkSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const source=dirname(fileURLToPath(import.meta.url));
const temp=mkdtempSync(join(tmpdir(),'codex-pause-proof-'));
const kit=join(temp,'kit'),out=join(kit,'runs','test-1'),product=join(temp,'product');
const wait=ms=>new Promise(done=>setTimeout(done,ms));
let runner;
let checks=0;
try{
 for(const p of [join(kit,'tools'),join(out,'logs'),product])mkdirSync(p,{recursive:true});
 for(const name of ['control.mjs','runtime.mjs'])copyFileSync(join(source,name),join(kit,'tools',name));
 const control=join(kit,'tools/control.mjs'),runtime=join(kit,'tools/runtime.mjs');
 const thread='11111111-1111-4111-8111-111111111111';
 writeFileSync(join(out,'experiment.json'),JSON.stringify({kit,product,model:'fixture-model',effort:'high',factory:join(temp,'factory')}));
 const stamp=new Date().toISOString();
 writeFileSync(join(out,'timeline.tsv'),`${stamp}\trun test-1 (mode A), model fixture-model, budget 12h, resumes 3\n${stamp}\tproduct ${product}, ports backend 3311, frontend 4411, db 5511\n${stamp}\tstart commit abcdef1234\n${stamp}\tsession 0 start\n`);
 const fake=join(temp,'fake-codex');
 writeFileSync(fake,`#!/usr/bin/env node\nconst fs=require('fs');console.log(JSON.stringify({type:'thread.started',thread_id:'${thread}'}));fs.writeFileSync(process.env.PROGRESS,'uncommitted work');setInterval(()=>fs.appendFileSync(process.env.TICKS,'.'),80);\n`,{mode:0o755});
 writeFileSync(join(kit,'run.sh'),`#!/usr/bin/env bash\nset -eu\necho $$ > "$OUT/run.pid"\ntrap 'rm -f "$OUT/run.pid"' EXIT\nexec_node="${process.execPath}"\n"$exec_node" "$RUNTIME" session "$PRODUCT" "$OUT" "$FAKE" fixture-model high 0 '' "$DEADLINE" go\n`,{mode:0o755});
 const env={...process.env,OUT:out,RUNTIME:runtime,PRODUCT:product,FAKE:fake,DEADLINE:String(Date.now()/1000+3600),PROGRESS:join(product,'work.txt'),TICKS:join(product,'ticks.txt')};
 runner=spawn('bash',[join(kit,'run.sh')],{cwd:kit,env,stdio:'ignore'});
 for(let i=0;i<100&&!existsSync(join(out,'thread-id'));i++)await wait(50);
 assert.equal(readFileSync(join(out,'thread-id'),'utf8').trim(),thread);checks++;
 // The old runner saved the ID only on exit: simulate its missing sidecar.
 unlinkSync(join(out,'thread-id'));
 let state=spawnSync(process.execPath,[runtime,'resume-state',out],{encoding:'utf8'});assert.equal(state.status,0,state.stderr);assert(state.stdout.includes(thread));checks++;
 assert.equal(readFileSync(join(out,'thread-id'),'utf8').trim(),thread);checks++;
 // An active run cannot be resumed a second time.
 const blocked=spawnSync(process.execPath,[control,'resume-env',kit],{encoding:'utf8'});assert.equal(blocked.status,2,blocked.stdout);checks++;
 const paused=spawnSync(process.execPath,[control,'pause',kit],{encoding:'utf8',timeout:15000});assert.equal(paused.status,0,paused.stderr);checks++;
 assert.equal(JSON.parse(readFileSync(join(out,'pause.json'))).state,'paused');checks++;
 assert(!existsSync(join(out,'run.pid')));checks++;
 assert.equal(readFileSync(join(product,'work.txt'),'utf8'),'uncommitted work');checks++;
 const ticks=readFileSync(join(product,'ticks.txt'),'utf8');await wait(300);assert.equal(readFileSync(join(product,'ticks.txt'),'utf8'),ticks);checks++;
 const resume=spawnSync(process.execPath,[control,'resume-env',kit],{encoding:'utf8'});assert.equal(resume.status,0,resume.stderr);assert(resume.stdout.includes("export RESUME_RUN='test-1'"));assert(resume.stdout.includes("export MODEL='fixture-model'"));assert(resume.stdout.includes("export DB_PORT='5511'"));checks++;
 state=spawnSync(process.execPath,[runtime,'resume-state',out],{encoding:'utf8'});assert.equal(state.status,0,state.stderr);assert(state.stdout.includes("NEXT_INDEX='1'"));assert(state.stdout.includes("RESUMES_USED='0'"));checks++;
 // Stale PID must never kill an unrelated process.
 const unrelated=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'});
 try{writeFileSync(join(out,'run.pid'),String(unrelated.pid));const wrong=spawnSync(process.execPath,[control,'pause',kit],{encoding:'utf8'});assert.equal(wrong.status,2);process.kill(unrelated.pid,0);checks++;}finally{unrelated.kill();}
 console.log(`PASS: ${checks} pause/resume regression checks; no model or real experiment was started or stopped.`);
}finally{if(runner)try{runner.kill();}catch{}rmSync(temp,{recursive:true,force:true});}
