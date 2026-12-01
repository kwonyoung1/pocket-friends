import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cpSync,mkdtempSync,mkdirSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {dependencies} from './policy.mjs'
import {reconcile} from './github.mjs'

const root=fileURLToPath(new URL('../../',import.meta.url))
const workflow=readFileSync(path.join(root,'.github/workflows/release-reconcile.yml'),'utf8')
const checkout=workflow.match(/^          sparse-checkout: \|\n((?:            [^\n]+\n)+)/m)
assert(checkout,'Reconciliation must explicitly check out its runtime dependencies')
const directories=checkout[1].trim().split('\n').map(s=>s.trim())

test('the actual reconciliation sparse checkout can import its full runtime graph without npm or network',()=>{
 const files=dependencies('scripts/automation/github.mjs',p=>readFileSync(path.join(root,p),'utf8'))
 for(const file of files)assert(directories.some(dir=>file.startsWith(dir+'/')),'Missing runtime dependency: '+file)
 const dir=mkdtempSync(path.join(tmpdir(),'pocket-reconcile-'))
 try{
  for(const entry of directories){const target=path.join(dir,entry);mkdirSync(path.dirname(target),{recursive:true});cpSync(path.join(root,entry),target,{recursive:true})}
  execFileSync(process.execPath,['--input-type=module','-e',"const m=await import('./scripts/automation/github.mjs');if(typeof m.reconcile!=='function')throw Error('Missing reconciler')"],{cwd:dir,stdio:'pipe'})
 }finally{rmSync(dir,{recursive:true,force:true})}
 assert.match(workflow,/ref: main/)
 assert.match(workflow,/persist-credentials: false/)
 assert.match(workflow,/actions: write/)
})

test('reconciliation recovers an absent internal main run, but never loops a failed deployment or dispatches a fork',async()=>{
 const previous=process.env.AUTO_MERGE_ENABLED;process.env.AUTO_MERGE_ENABLED='true'
 try{
  for(const scenario of ['missing','failed','fork']){
   const dispatches=[],repo={owner:'owner',repo:'pocket'},sha='a'.repeat(40)
   const github={rest:{repos:{getCommit:async()=>({data:{sha}}),listPullRequestsAssociatedWithCommit:async()=>({data:[{merged_at:'2026-12-01',base:{ref:'main',repo:{id:1}},head:{ref:'codex/fix',repo:{id:scenario==='fork'?2:1}}}]})},actions:{listWorkflowRuns:async()=>({data:{workflow_runs:scenario==='failed'?[{head_sha:sha,head_branch:'main',event:'push',head_repository:{full_name:'owner/pocket'},conclusion:'failure'}]:[]}}),createWorkflowDispatch:async args=>dispatches.push(args)}}}
   await reconcile({github,context:{repo}})
   assert.deepEqual(dispatches,scenario==='missing'?[{...repo,workflow_id:'deploy.yml',ref:'main'}]:[])
  }
 }finally{if(previous===undefined)delete process.env.AUTO_MERGE_ENABLED;else process.env.AUTO_MERGE_ENABLED=previous}
})
