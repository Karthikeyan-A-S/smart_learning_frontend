import {chromium} from 'playwright-core'
import {preview} from 'vite'
import assert from 'node:assert/strict'

const server=await preview({preview:{host:'127.0.0.1',port:5198}})
let browser
try {
  browser=await chromium.launch({channel:'chrome'})
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1280,height:800}})
  page.setDefaultTimeout(5500)
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message); console.log(e.message)})
  let user=null
  await page.route('**/api/**',route=>route.fulfill({json:route.request().url().endsWith('/auth/me')?{user,setup:false}:{courses:[],rooms:[],manuals:[],grants:[],models:{}}}))
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  const open=()=>page.getByRole('button',{name:/How it works/}).click()
  const shot=async name=>{if(process.env.TOUR_SHOTS)await page.screenshot({path:'../tmp/'+name+'.png'})}
  await page.goto('http://127.0.0.1:5198/#about')
  const email=page.locator('input[type=email]').first()
  await email.fill('test@example.org')
  await open()
  await click('Advanced')
  await click('Full screen')
  await page.getByLabel('Exit full screen').waitFor()
  await shot('intro')
  await click('Exit full screen')
  await click('Play')
  await page.waitForTimeout(250)
  await click('Pause')
  assert.ok(+await page.getByLabel('Scene timeline').inputValue()>0)
  for(let i=1;i<=12;i++){
    await click('Next scene')
    await page.getByText('Scene '+(i+1)+' of 13',{exact:true}).waitFor()
    if(i===3||i===9)await shot('step'+i)
  }
  const reading=page.locator('.tour-readout strong')
  await reading.waitFor()
  assert.equal(await reading.textContent(),'4.356 mA')
  await shot('live')
  await page.getByLabel('Supply voltage').press('Home')
  assert.equal(await reading.textContent(),'0.000 mA')
  await page.getByLabel('Supply voltage').press('End')
  await page.getByLabel('Resistance').press('End')
  assert.match(await reading.textContent(),/^1\.46/)
  await click('Reset values')
  assert.equal(await reading.textContent(),'4.356 mA')
  await page.setViewportSize({width:375,height:740})
  await shot('phone')
  assert.ok(await page.locator('.tour-frame').evaluate(n=>n.scrollWidth<=n.clientWidth))
  await click('Close walkthrough')
  assert.equal(await email.inputValue(),'test@example.org')
  await page.route('**/simulation.worker-*.js',route=>route.abort(),{times:1})
  await open()
  await click('Try circuit ↗')
  await click('Solver unavailable · Retry')
  assert.equal(await reading.textContent(),'4.356 mA')
  await click('Close walkthrough')
  await page.emulateMedia({reducedMotion:'no-preference'})
  for(const [i,palette] of ['violet','ocean','jade','iris','lagoon','forest','plum','ruby','copper','slate'].entries()){
    user={id:1,name:'Sample',email:'test@example.org',role:['student','teacher','admin'][i%3],palette}
    await page.evaluate(theme=>localStorage.setItem('sl.theme',theme),i%2?'dark':'light')
    await page.reload()
    await open()
    await click('Pause')
    await click('Wiring')
    await click('Show processed result')
    await click('Show original')
    await click('Advanced')
    if(i===1)await shot('wiring')
    assert.ok(await page.locator('.tour-main').evaluate(n=>n.scrollWidth<=n.clientWidth))
    await click('Close walkthrough')
  }
  assert.deepEqual(errors,[])
  console.log('Tour checks passed')
}finally{await browser?.close();server.httpServer.close()}
