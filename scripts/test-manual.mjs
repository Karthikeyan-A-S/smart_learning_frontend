import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {preview} from 'vite';

const server=await preview({preview:{port:0,host:'127.0.0.1'}});
let browser;
try{
  browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage();
  page.setDefaultTimeout(4500);
  page.on('pageerror',console.error);
  const review={size:[500,300],mapping:{},paths:[],crossings:[],
    components:[100,300].map((x,i)=>({id:'r'+i,class:'resistor',polygon:[[x,100],[x+80,100],[x+80,140],[x,140]]})),
    pins:[100,180,300,380].map((x,i)=>({component:'r'+Math.floor(i/2),id:'p'+i,point:[x,120],group:i}))};
  const data={job_id:'test',experiments:[1,2].map(i=>({title:'Sample',text:'',figures:[{
    id:'f'+i,caption:'Circuit '+i,page:1,kind:'circuit',image_url:'/figure',netlist:{status:'needs_review'},review}]}))};
  let uploaded=false;
  await page.route('**/api/**',route=>{
    const req=route.request(),url=new URL(req.url());
    const send=json=>route.fulfill({json});
    if(url.pathname==='/api/auth/me')return send({user:{id:1,role:'teacher',name:'Teacher'}});
    if(url.pathname==='/api/school')return send({courses:[],rooms:[],grants:[],users:[],manuals:uploaded?[{id:'test',name:'Lab',status:'pending'}]:[]});
    if(url.pathname==='/api/circuits/saved')return send([]);
    if(url.pathname==='/api/jobs'){
      uploaded=true;assert.equal(url.searchParams.get('provider'),'none');
      return send({job_id:'test'});
    }
    if(url.pathname==='/api/jobs/test')return send({status:'succeeded'});
    if(url.pathname.endsWith('/result'))return send(data);
    if(req.method()==='PUT'){
      Object.assign(data.experiments.at(-1),{lesson_provider:'manual',lesson:req.postDataJSON()});
      return send(data);
    }
    if(req.method()==='DELETE'){
      assert.equal(url.pathname,'/api/jobs/test/experiments/0');
      data.experiments.shift();
      data.lesson_revision=(data.lesson_revision||0)+1;
      return send(data);
    }
    return route.fulfill({status:404,json:{}});
  });
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/#pdf');
  await page.getByLabel('Import lessons').selectOption('none');
  await page.locator('input[type=file]').setInputFiles({name:'Lab.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1')});
  await page.locator('.child').last().click();
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  await click('Write lesson');
  await page.getByLabel('Lesson content').fill('First draft');
  await click('Save lesson');
  await click('Edit lesson');
  await page.getByLabel('Lesson content').fill('Updated lesson');
  await click('Save lesson');
  await page.getByText('Updated lesson').waitFor();
  await page.reload();
  await page.getByText('Updated lesson').waitFor();
  await click('Review circuit');
  await click('Connect from R1.a');
  await page.getByLabel('Connect R2.a',{exact:true}).hover();
  await page.locator('.wire-hint').getByText(/R2.a/).waitFor();
  await click('Connect R2.a');
  await page.getByText(/R1.a .*joined to R2.a/).waitFor();
  await page.keyboard.press('Escape');
  const trash=page.locator('.diagram-entry button').first();
  page.once('dialog',d=>d.dismiss());
  await trash.click();
  assert.equal(data.experiments.length,2);
  page.on('dialog',d=>d.accept());
  await trash.click();
  await page.waitForURL('**/#pdf/test/0');
  await page.getByText('Updated lesson').waitFor();
  await trash.click();
  await page.getByText('No diagrams remain in this manual.').waitFor();
  await page.reload();
  await page.getByText('No diagrams remain in this manual.').waitFor();
  console.log('Manual import, writing, wiring and sidebar deletion passed');
}finally{
  await browser?.close();
  server.httpServer.close();
}
