// Run from repository root with Playwright installed. No live API calls.
const {chromium, firefox, webkit}=require('playwright')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const path=require('node:path')
async function check(engine){
 const browser=await ({chromium,firefox,webkit})[engine].launch()
 try{
  for(const width of [360,768,1280]){
   const page=await browser.newPage({viewport:{width,height:800}})
   page.setDefaultTimeout(7000)
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.route('**/*',r=>{
    const url=r.request().url()
    if(url.startsWith('https://demo.test/'))return r.fulfill({contentType:'text/html; charset=utf-8',body:readFileSync(path.join('docs',path.basename(url)))})
    if(!url.startsWith('https://api.github.com/'))return r.abort()
    const json=url.includes('/commits?')?[{sha:'abc',commit:{tree:{sha:'def'}}}]:
     {truncated:false,tree:['README.md','lib/中文 文件.py','dist/app.js','img.png'].map(path=>({type:'blob',path,size:30}))}
    return r.fulfill({json,headers:{'Access-Control-Allow-Origin':'*'}})
   })
   const open=name=>page.goto('https://demo.test/'+name)
   const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow at '+width)
   await open('index.html')
   await fits()
   assert.match(await page.innerText('#result'),/保留原文/)
   await page.press('#cost','ArrowRight')
   assert.match(await page.innerText('#result'),/全部进入摘要/)
   await page.click('a[href="./context.html"]')
   await page.click('#example')
   assert.match(await page.innerText('#msg'),/快照/)
   await fits()
   await page.fill('#repo','Aider-AI/aider')
   await page.click('#run')
   await page.waitForSelector('#report')
   await fits()
   assert.equal(await page.locator('article').count(),2)
   await page.fill('#q','中文')
   await page.click('#fit')
   await page.fill('#budget','9')
   assert.ok(await page.isDisabled('#save'))
   await page.fill('#budget','10')
   const [download]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
   const data=JSON.parse(readFileSync(await download.path(),'utf8'))
   assert.deepEqual(data.files,[{path:'lib/中文 文件.py',bytes:30,estimatedTokens:10}])
   assert.equal(data.sha,'abc');assert.equal(data.sample,false)
   await page.click('#clear')
   assert.ok(await page.isDisabled('#save'))
   assert.deepEqual(errors,[])
   console.log(engine,width,'passed')
   await page.close()
  }
 }finally{await browser.close()}
}
check(process.argv[2]||'chromium').catch(e=>{console.error(e);process.exitCode=1})
