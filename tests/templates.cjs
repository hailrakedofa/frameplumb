'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const {spawnSync}=require('node:child_process');
const {chromium}=require('playwright');
const C=require('../src/core.js');
const axePath=require.resolve('axe-core/axe.min.js');
let checked=0;
function equal(a,b,why){assert.equal(a,b,why);checked++;}
function ok(a,why){assert.ok(a,why);checked++;}
async function audit(page,label){
  await page.addScriptTag({path:axePath});
  const failures=await page.evaluate(async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
  equal(JSON.stringify(failures),'[]',label+' accessibility: '+JSON.stringify(failures));
}
async function main(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'frameplumb-templates-'));
  const release=path.resolve(process.argv[2]||path.join(__dirname,'../dist/Frameplumb.html'));
  const copy=path.join(dir,'Frameplumb.html');
  const route=pathToFileURL(copy).href;
  const errors=[],requests=[];
  const observe=page=>{page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});};
  const file=(p,id)=>p.locator('#'+id);
  const tests=[];
  try {
    await fs.copyFile(release,copy);
    equal(Buffer.compare(await fs.readFile(release),await fs.readFile(copy)),0);
    const context=await browser.newContext({viewport:{width:1350,height:1050},offline:true,acceptDownloads:true});
    const page=await context.newPage();observe(page);
    await page.addInitScript(()=>{ window.print=()=>{window.__printCalls=(window.__printCalls||0)+1;}; });
    await page.goto(route);
    const open=file(page,'hook-open'), print=file(page,'hook-print'), modal=file(page,'hook-dialog'), paper=file(page,'hook-paper'), frame=file(page,'hook-frame');
    const row=file(page,'hook-result');
    const clickOpen=async()=>{await open.click();ok(await modal.isVisible());};
    const enter=async(id,value)=>{const n=file(page,id);await n.fill(String(value));await n.press('Enter');};
    equal(await open.isEnabled(),true);
    await open.focus();
    await open.press('Enter');
    ok(await modal.isVisible());
    equal(await page.evaluate(()=>document.activeElement.id),'hook-frame','keyboard focus enters the modal');
    equal(await frame.inputValue(),'2','active Blue Hour is selected by default');
    equal(await paper.inputValue(),'a4');
    ok((await row.innerText()).includes('2 sheets · A4 landscape'));
    ok((await row.innerText()).includes('510 mm horizontal × 20 mm vertical'));
    ok((await row.innerText()).includes('1480 mm from wall left · 1725 mm above floor'));
    await audit(page,'desktop hook template');
    for(const width of [320,340,360,375,390,414,480,520,650,705,706,800,940,1024,1200,1440,1920]){
      await page.setViewportSize({width,height:780});
      const v=await page.evaluate(()=>{const d=document.querySelector('#hook-dialog'),r=d.getBoundingClientRect();return {dw:document.documentElement.scrollWidth,left:r.left,right:r.right,dialog:d.scrollWidth,client:d.clientWidth};});
      ok(v.dw<=width,'planner fits at '+width);
      ok(v.left>=0&&v.right<=width&&v.dialog<=v.client+1,'modal fits at '+width);
    }
    await page.setViewportSize({width:320,height:720});
    await audit(page,'mobile-size hook template');
    ok(await print.evaluate(el=>{const r=el.getBoundingClientRect(),d=el.closest('dialog').getBoundingClientRect();return r.top>=d.top&&r.bottom<=d.bottom;}),'print remains in view without scrolling at 320 px');
    if(process.env.FRAMEPLUMB_PROOF){await page.screenshot({path:path.join(process.env.FRAMEPLUMB_PROOF,'dialog-mobile.png')});}
    await page.keyboard.press('Escape');
    ok(!(await modal.isVisible()));
    equal(await page.evaluate(()=>document.activeElement.id),'hook-open','Escape restores focus');
    await page.setViewportSize({width:1350,height:1050});
    await page.pdf({path:path.join(dir,'legacy-coordinate-list.pdf'),format:'A4'});
    await clickOpen();
    if(process.env.FRAMEPLUMB_PROOF){await page.screenshot({path:path.join(process.env.FRAMEPLUMB_PROOF,'dialog-desktop.png')});}
    // Trigger exactly the visible Print / Save PDF button, then use Chromium's PDF backend on that DOM.
    async function proof(name,plan,id,format){
      await frame.selectOption(String(id)); await paper.selectOption(format);
      const before=await page.evaluate(()=>window.__printCalls||0);
      const t=C.template(plan,id,format);equal(t.state,'ready');
      await print.click();
      equal(await page.evaluate(()=>window.__printCalls),before+1);
      const drawn=await page.locator('#hook-sheets > .hook-sheet').count();equal(drawn,t.count);
      equal(await page.locator('#hook-sheets .hook-sheet svg').first().getAttribute('width'),t.w/10+'mm');
      equal(await page.locator('#hook-sheets .hook-sheet svg').first().getAttribute('height'),t.h/10+'mm');
      equal(await page.locator('#hook-sheets .hook-sheet text').nth(2).textContent(),t.name,'the printed frame name stays literal text');
      const pdf=path.join(dir,name+'.pdf');
      await page.pdf({path:pdf,preferCSSPageSize:true,printBackground:true});
      if(process.env.FRAMEPLUMB_PROOF)await fs.copyFile(pdf,path.join(process.env.FRAMEPLUMB_PROOF,name+'.pdf'));
      tests.push({pdf,t});
      await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
      equal(await page.locator('#hook-sheets > .hook-sheet').count(),0);
      equal(await page.locator('body').getAttribute('data-hook-print'),null);
      ok(await modal.isVisible(),'print restores the existing modal');
    }
    await proof('blue-hour-a4',C.demo(),2,'a4');
    await proof('blue-hour-letter',C.demo(),2,'letter');
    await proof('single-letter',C.demo(),1,'letter');
    const span={version:1,wall:{width:18000,height:16000},frames:[
      {id:7,name:'Reversed <two-axis> & "check"',art:'orbit',x:1500,y:1200,
        width:10000,height:9000,pins:[{x:4500,y:3600},{x:180,y:180}]}
    ]};
    await page.keyboard.press('Escape');
    await file(page,'file').setInputFiles({name:'template.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(span))});
    await page.waitForFunction(()=>document.querySelector('#notice').textContent==='Plan opened.');
    await clickOpen();
    ok((await row.innerText()).includes('432 mm horizontal × 342 mm vertical'));
    const diagonal=C.template(span,7,'a4');
    ok(diagonal.cols>1&&diagonal.rows>1);
    await proof('reversed-two-axis-a4',span,7,'a4');
    await page.keyboard.press('Escape');
    await file(page,'in').click();
    await clickOpen();
    ok((await row.innerText()).includes('17.008 in horizontal × 13.465 in vertical'));
    await proof('reversed-inches-a4',span,7,'a4');
    await page.keyboard.press('Escape');
    await file(page,'mm').click();
    await file(page,'pin-details').locator('summary').click();
    await enter('ax',1100);
    equal(await open.isEnabled(),false,'bad offsets block template just like the coordinate CSV');
    equal(await file(page,'export').isEnabled(),false);
    await enter('ax',450);
    equal(await open.isEnabled(),true);
    await file(page,'file').setInputFiles({name:'too-large.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({version:1,wall:{width:120000,height:120000},frames:[
        {id:9,name:'Giant',art:'orbit',x:0,y:0,width:120000,height:120000,pins:[{x:0,y:0},{x:120000,y:120000}]}
      ]}))});
    await page.waitForFunction(()=>document.querySelector('#name').value==='Giant');
    await clickOpen();
    equal(await print.isEnabled(),false);
    ok((await row.innerText()).includes('12-sheet limit'));
    equal(await file(page,'hook-map').isVisible(),false);
    await audit(page,'too-large template');
    await page.keyboard.press('Escape');
    await file(page,'blank').click();
    equal(await open.isEnabled(),false);
    await page.goto(route);
    equal(await page.locator('#rows tr').nth(1).innerText(),'2A\tBlue Hour\t1480 mm\t1725 mm');
    const touchContext=await browser.newContext({viewport:{width:390,height:844},offline:true,isMobile:true,hasTouch:true});
    const touch=await touchContext.newPage();observe(touch);
    await touch.goto(route);
    await file(touch,'hook-open').tap();
    ok(await file(touch,'hook-dialog').isVisible());
    await file(touch,'hook-frame').selectOption('1');
    ok((await file(touch,'hook-result').innerText()).includes('1 sheet'));
    await touch.getByRole('button',{name:'Close',exact:true}).tap();
    equal(await file(touch,'hook-dialog').isVisible(),false);
    await touchContext.close();
    equal(errors.length,0);
    equal(requests.length,0);
    const spec=path.join(dir,'print-expected.json');await fs.writeFile(spec,JSON.stringify({tests,legacy:path.join(dir,'legacy-coordinate-list.pdf')}));
    const pdf=spawnSync(process.env.PYTHON||'python3',[path.join(__dirname,'templates-pdf.py'),spec],{encoding:'utf8'});
    if(pdf.error)throw pdf.error;
    assert.equal(pdf.status,0,pdf.stderr);console.log(pdf.stdout.trim());
    console.log(checked+' Chromium template checks passed (17 layout widths, 3 axe scans, pointer/touch/keyboard, no network).');
  } finally {await browser.close();await fs.rm(dir,{recursive:true,force:true});}
}
main().catch(err=>{console.error(err);process.exitCode=1;});
