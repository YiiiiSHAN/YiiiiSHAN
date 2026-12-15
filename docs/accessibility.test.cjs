// npm install --no-save playwright axe-core
const {chromium}=require('playwright')
const {readFileSync}=require('node:fs')
const assert=require('node:assert/strict')
async function main(){
 const browser=await chromium.launch()
 try{
  for(const width of [360,1280]){
   const p=await browser.newPage({viewport:{width,height:800}})
   p.setDefaultTimeout(7000)
   await p.route('**/*',r=>{
    const url=r.request().url()
    if(url.startsWith('https://demo.test/'))return r.fulfill({contentType:'text/html; charset=utf-8',body:readFileSync('docs/'+url.split('/').pop())})
    if(!url.startsWith('https://api.github.com/'))return r.abort()
    const json=url.includes('/commits?')?[{sha:'abc',commit:{tree:{sha:'def'}}}]:{truncated:false,tree:Array.from({length:25},(_,i)=>({type:'blob',size:30,path:'lib/example'+i+'.py'}))}
    return r.fulfill({json,headers:{'Access-Control-Allow-Origin':'*'}})
   })
   async function audit(label){
    const report=await p.evaluate(()=>axe.run())
    console.log(label,width,report.passes.length,'rules passed,',report.incomplete.length,'need review')
    for(const v of report.incomplete)console.log('Review',v.id,v.nodes[0].target,v.nodes[0].failureSummary)
    for(const v of report.violations)console.log(v.id,v.nodes[0].failureSummary,v.nodes[0].target)
    if(report.violations.length)process.exitCode=1
   }
   for(const name of ['index','context']){
    await p.goto('https://demo.test/'+name+'.html')
    await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')})
    await p.keyboard.press('Tab')
    assert.equal(await p.evaluate(()=>document.activeElement.className),'skip')
    await p.keyboard.press('Enter')
    assert.equal(await p.evaluate(()=>document.activeElement.id),'main')
    await audit(name)
   }
   await p.click('#run')
   await p.waitForSelector('#report')
   await audit('results')
   // axe cannot measure a link clipped at the edge of the scroll port.
   // Bring each row into view and check contrast against its opaque ancestor.
   const minimum=await p.locator('article a').evaluateAll(links=>{
    function luminance(rgb){
     const [r,g,b]=rgb.match(/[0-9.]+/g).slice(0,3).map(n=>Number(n)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4)
     return .2126*r+.7152*g+.0722*b
    }
    return Math.min(...links.map(a=>{
     a.scrollIntoView({block:'center'})
     let e=a
     while(e && getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)')e=e.parentElement
     if(!e)throw Error('Missing background')
     const x=luminance(getComputedStyle(a).color), y=luminance(getComputedStyle(e).backgroundColor)
     return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
    }))
   })
   console.log(width,'minimum result link contrast',minimum)
   assert.ok(Number.isFinite(minimum)&&minimum>=4.5)
   await p.close()
  }
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})

