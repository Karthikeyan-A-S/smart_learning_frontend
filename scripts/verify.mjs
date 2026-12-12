import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {preview} from 'vite';
import {pdfValues} from '../src/pdfValues.js';

const job=process.argv[2];
const baseNet={version:1,name:'RC response',parts:[
  {id:'V1',k:'V',x:190,y:150,value:5,rotation:0},{id:'R1',k:'R',x:330,y:80,value:1000,rotation:0},
  {id:'C1',k:'C',x:470,y:150,value:1e-6,rotation:0},{id:'G1',k:'G',x:330,y:230,value:0,rotation:0}],
  wires:[['V1.a','R1.a'],['R1.b','C1.a'],['C1.b','G1.a'],['V1.b','G1.a']],probe:'C1.a',duration:.005};
assert.equal(pdfValues(baseNet,'R1 = 4.7 kΩ').parts[1].value,4700);
const server=await preview({preview:{port:0,strictPort:false,host:'127.0.0.1'}});
const origin='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-proxy-server']});
try{
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);
  await page.getByRole('heading',{name:'Experiment workspace'}).waitFor();
  const fetched=await page.request.get(origin+'/api/jobs/'+job+'/result');
  assert.equal(fetched.status(),200,await fetched.text());
  const real=await fetched.json(), exp=real.experiments[0], lesson=exp.lesson;
  await page.route('**/api/jobs',route=>route.fulfill({status:202,json:{job_id:job}}));
  await page.locator('input[type=file]').setInputFiles({name:'Expt_1.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7')});
  await page.getByRole('heading',{name:lesson.title,exact:true}).waitFor();
  await page.getByRole('button',{name:'PDF graph',exact:true}).waitFor();
  await page.waitForFunction(()=>[...document.querySelectorAll('figure img')].every(i=>i.complete && i.naturalWidth));
  await page.reload();
  await page.locator('.child.selected').waitFor();
  console.log('Saved PDF lesson, source figures, review fallback and sidebar reload passed.');
  const fixture=structuredClone(real);
  fixture.job_id='rc-test';
  fixture.experiments=[{...exp,text:'R1 = 4.7 kΩ',figures:[{...exp.figures[0],netlist:baseNet,review_status:'ready',component_labels:{},assumptions:[]},{...exp.figures.at(-1),caption:'Output voltage versus time'}]}];
  await page.route('**/api/jobs/rc-test',r=>r.fulfill({json:{status:'succeeded'}}));
  await page.route('**/api/jobs/rc-test/result',r=>r.fulfill({json:fixture}));
  await page.goto(origin+'/#pdf/rc-test/0');
  await page.locator('svg.plot').waitFor();
  await page.getByRole('button',{name:'PDF graph',exact:true}).click();
  await page.getByRole('button',{name:'Interact',exact:true}).click();
  const iframe=page.frameLocator('iframe');
  await iframe.locator('svg.schematic').waitFor();
  const hash=await iframe.locator('body').evaluate(()=>location.hash);
  assert.equal(JSON.parse(new URLSearchParams(hash.slice(1)).get('lesson')).parts.find(p=>p.id==='R1').value,4700);
  await page.getByRole('button',{name:'Return to experiment'}).click();
  assert.equal(await page.getByRole('button',{name:'PDF graph',exact:true}).getAttribute('aria-pressed'),'true');
  console.log('Actual ngspice plot, PDF value, simulator handoff and graph-tab return passed.');
  await page.getByRole('link',{name:'Circuit Image'}).click();
  await page.locator('input[type=file]').setInputFiles('../backend/smart_pipeline/examples/vd/vd.png');
  await page.locator('.tablewrap tbody tr').first().waitFor({timeout:180000});
  console.log('Image upload returned '+await page.locator('tbody tr').count()+' component rows.');
  await page.setViewportSize({width:375,height:780});
  await page.getByRole('button',{name:'Toggle experiment sidebar'}).click();
  await page.locator('aside.open').waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
  assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close();}
