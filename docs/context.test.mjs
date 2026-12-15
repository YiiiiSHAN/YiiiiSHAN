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
