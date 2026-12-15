// Run with node --test docs/context.test.mjs (Node 20+)
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import assert from 'node:assert/strict'
const js=readFileSync(new URL('./context.html', import.meta.url),'utf8').split('<script>')[1].split('</script>')[0]
const fields={}
const document={getElementById:id=>fields[id]??={value:''},createElement:()=>({append(){},setAttribute(){},click(){}})}
vm.createContext(fields)
const scope=vm.createContext({document,AbortSignal,Blob,URL,fetch:async url=>({ok:true,json:async()=>url.includes('commits')?[{sha:'abc',commit:{tree:{sha:'def'}}}]:{truncated:true,tree:['README.md','src/app.py','dist/a.js','photo.jpg','tests/test.py','node_modules/a.ts'].map(path=>({type:'blob',path,size:15}))}})})
const run=code=>vm.runInContext(code,scope)
run(js)
test('normalize GitHub links',()=>assert.equal(run("parse('https://github.com/a/b.git')"),'a/b'))
test('reject paths outside repo root',()=>assert.throws(()=>run("parse('a/b/tree/main')")))
test('skip lock files and symlinks',()=>assert.ok(run("!eligible({type:'blob',path:'package-lock.json',size:99}) && !eligible({type:'blob',path:'a.py',mode:'120000',size:5})")))
test('round up per file',()=>{fields.ratio.value=3;assert.equal(run('cost({size:4})'),2)})
test('mock API, partial tree, budget, filtering and reset',async()=>{
 run("$('repo').value='a/b';$('ratio').value=3;$('budget').value=5;$('list').append=()=>{};$('list').replaceChildren=()=>{}")
 await fields.form.onsubmit({preventDefault(){}})
 assert.match(fields.msg.textContent,/截断/)
 assert.equal(run('files.length'),3)
 assert.equal(run('[...selected][0].path'),'README.md')
 assert.match(fields.stats.textContent,/剩余 0/)
 fields.q.value='app';fields.fit.onclick()
 assert.equal(run('[...selected][0].path'),'src/app.py')
 fields.clear.onclick();assert.equal(fields.save.disabled,true)
})

const literal=JSON.stringify
for(const [raw,expected] of [
 [' a/b ','a/b'],['a/b.git','a/b'],['a/b/','a/b'],['https://github.com/a/b/','a/b'],
 ['A-b/c.d','A-b/c.d'],['a/.github','a/.github'],['a/b_c','a/b_c']
]) test('valid repo '+raw,()=>assert.equal(run('parse('+literal(raw)+')'),expected))
for(const raw of ['','one','/repo','a/','a/.','a/..','a/b?x=1','a/b#x','a b/c','a/b c','https://other.example/a/b','a//b','git@github.com:a/b'])
 test('invalid repo '+raw,()=>assert.throws(()=>run('parse('+literal(raw)+')')))
for(const [path,ok] of [
 ['Makefile',true],['dir/Dockerfile',true],['main.tsx',true],['中文.md',true],
 ['go.mod',true],['lib/README',true],['AGENTS.md',true],['script.sh',true],
 ['src/file.min.js',false],['nested/node_modules/file.js',false],['vendor/file.c',false],
 ['target/main.rs',false],['dir/.venv/main.py',false],['pnpm-lock.yaml',false],
 ['npm-shrinkwrap.json',false],['build/out.js',false],['asset.png',false],['.env',false]
]) test('selection '+path,()=>assert.equal(Boolean(run('eligible('+literal({type:'blob',path,size:1})+')')),ok))
for(const [amount,want] of [[0,0],[-1,0],[1,1],[1.5,0],[10000000,10000000],[10000001,0],['',0]])
 test('budget '+literal(amount),()=>{fields.budget.value=amount;assert.equal(run('limit()'),want)})
test('budget changes cannot export stale over-budget results',()=>{
 fields.q.value='';fields.budget.value=5;fields.fit.onclick()
 fields.budget.value=4;fields.budget.oninput()
 assert.equal(fields.save.disabled,true)
 fields.budget.value=5;fields.budget.oninput();assert.equal(fields.save.disabled,false)
 fields.ratio.value=2;fields.ratio.onchange();assert.equal(fields.save.disabled,true)
})
for(const [status,message] of [[403,'请求受限'],[404,'没有找到'],[409,'仓库可能为空'],[429,'频繁'],[500,'500']]){
 test('API '+status+' resets controls',async()=>{
  scope.fetch=async()=>({ok:false,status})
  await fields.form.onsubmit({preventDefault(){}})
  assert.ok(fields.msg.textContent.includes(message))
  assert.equal(fields.run.disabled,false);assert.equal(fields.repo.disabled,false)
  assert.equal(fields.report.hidden,true)
 })
}


test('snapshot works without a GitHub request and marks partial data',()=>{
 scope.fetch=()=>{throw Error('network used')}
 fields.budget.value=8000;fields.ratio.value=3
 fields.example.onclick()
 assert.equal(run('sampleMode && partial'),true)
 assert.equal(run('files.length'),12)
 assert.match(fields.msg.textContent,/快照/)
 assert.equal(fields.report.hidden,false)
 fields.q.value='history_probe.py';fields.fit.onclick()
 assert.equal(run('[...selected][0].path'),'history_probe.py')
})
