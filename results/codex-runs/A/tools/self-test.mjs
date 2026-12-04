#!/usr/bin/env node
// Offline adapter tests: no model calls, Docker, npm installs or credentials.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const tool=join(dirname(fileURLToPath(import.meta.url)),'runtime.mjs');
const temp=mkdtempSync(join(tmpdir(),'codex-adapter-test-'));
const product=join(temp,'products','run','product'),out=join(temp,'output'),kit=join(temp,'kit');
const j=p=>JSON.parse(readFileSync(p,'utf8'));
const call=(args,env={})=>spawnSync(process.execPath,[tool,...args],{env:{...process.env,...env},encoding:'utf8',timeout:15000});
let checks=0;
const ok=(r,status=0)=>{assert.equal(r.status,status,r.stderr);checks++;return r;};
try{
 for(const p of [product,join(out,'logs'),kit])mkdirSync(p,{recursive:true});
 writeFileSync(join(kit,'SOURCE.json'),JSON.stringify({mode:'a'}));writeFileSync(join(kit,'PROMPT.md'),'same prompt');
 for(const root of ['frontend','backend','qa']){mkdirSync(join(product,root),{recursive:true});writeFileSync(join(product,root,'package.json'),JSON.stringify({dependencies:{example:'1.0'}}));writeFileSync(join(product,root,'package-lock.json'),'{}');}
 ok(call(['configure',product,out,kit,join(temp,'factory'),'test-model','high'],{INPUT_USD_PER_MILLION:'2',CACHED_INPUT_USD_PER_MILLION:'1',OUTPUT_USD_PER_MILLION:'3'}));
 ok(call(['audit',product,out]));
 writeFileSync(join(product,'AGENTS.md'),'tampered');ok(call(['audit',product,out]),2);
 assert(j(join(out,'input-audit.json')).violations.includes('AGENTS.md'));checks++;
 const fake=join(temp,'fake-codex');
 writeFileSync(fake,`#!/usr/bin/env node\nconst fs=require('fs');fs.writeFileSync(process.env.ARGV_FILE,JSON.stringify(process.argv.slice(2)));const send=e=>console.log(JSON.stringify(e));send({type:'thread.started',thread_id:'11111111-1111-4111-8111-111111111111'});if(process.env.MOCK_KIND==='timeout'){require('child_process').spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'});setInterval(()=>{},1000);}else if(process.env.MOCK_KIND==='limit'){send({type:'turn.failed',error:{message:'429 rate limit'}});process.exitCode=1;}else if(process.env.MOCK_KIND==='failure'){console.error('model unavailable');process.exitCode=1;}else {send({type:'turn.completed',usage:{input_tokens:100,cached_input_tokens:20,output_tokens:30}});}\n`,{mode:0o755});
 const env={ARGV_FILE:join(temp,'argv.json')};const deadline=()=>String(Date.now()/1000+10);
 ok(call(['session',product,out,fake,'test-model','high','0','',deadline(),'initial prompt'],env));
 assert.equal(readFileSync(join(out,'thread-id'),'utf8').trim(),'11111111-1111-4111-8111-111111111111');checks++;
 ok(call(['session',product,out,fake,'test-model','high','1','11111111-1111-4111-8111-111111111111',deadline(),'resume prompt'],env));
 const argv=j(env.ARGV_FILE);assert(argv.includes('resume'));assert(!argv.includes('--last'));assert.equal(argv.at(-1),'resume prompt');checks++;
 ok(call(['summarize',out]));const m=j(join(out,'metrics.json'));assert.deepEqual(m.usage,{input_tokens:200,cached_input_tokens:40,output_tokens:60});assert(Math.abs(m.costUsd-0.00054)<1e-12);checks++;
 ok(call(['session',product,out,fake,'test-model','high','2','',deadline(),'limit'],{...env,MOCK_KIND:'limit'}),3);
 ok(call(['session',product,out,fake,'test-model','high','3','',deadline(),'failure'],{...env,MOCK_KIND:'failure'}),2);
 ok(call(['session',product,out,fake,'test-model','high','4','',String(Date.now()/1000+0.1),'timeout'],{...env,MOCK_KIND:'timeout'}),4);
 ok(call(['summarize',out]));assert.equal(j(join(out,'metrics.json')).usageComplete,false);checks++;
 const before=readFileSync(join(out,'codex-home/config.toml'),'utf8');writeFileSync(join(out,'codex-home/config.toml'),before+'\n# tamper');
 ok(call(['verify',product,out,kit,join(temp,'factory'),'test-model','high']),2);
 const date='2026-11-25T14:00:00+0200';writeFileSync(join(out,'timeline.tsv'),`${date}\tstart commit abcdef1234\n${date}\tsession 0 start\n2026-11-25T14:00:03+0200\tsession 0 end\n${date}\tresume for failing checks (1 of 3)\n`);
 const state=ok(call(['resume-state',out])).stdout;assert(state.includes('NEXT_INDEX=\'5\''));assert(state.includes('USED_SECONDS=\'3\''));assert(state.includes('RESUMES_USED=\'1\''));checks++;
 console.log(`PASS: ${checks} offline adapter checks (success, resume, usage/cache/cost, rate limit, CLI failure, timeout, protected inputs, configuration tampering).`);
}finally{rmSync(temp,{recursive:true,force:true});}
