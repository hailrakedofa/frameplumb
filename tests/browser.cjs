'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const C=require('../src/core.js');
const axePath=require.resolve('axe-core/axe.min.js');
const outfile=path.join(__dirname,'../dist/Frameplumb.html');
const pathArg=process.argv[2]||outfile;
let count=0;
const equal=(actual,expected,label)=>{assert.equal(actual,expected,label);count++;};
const ok=(actual,label)=>{assert.ok(actual,label);count++;};
const field=(page,id)=>page.locator('#'+id);
async function put(page,id,value){await field(page,id).fill(String(value));await field(page,id).press('Enter');}
async function save(page,id){
  const result=page.waitForEvent('download');
  await field(page,id).click();
  return result;
}
async function withDialog(page,action,type){
  const event=page.waitForEvent('dialog');
  const pending=action();
  const dialog=await event;
  equal(dialog.type(),type);
  await dialog.accept();await pending;
}
async function audit(page,name){
  await page.addScriptTag({path:axePath});
  const v=await page.evaluate(async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(x=>[x.id,x.nodes.map(n=>n.target)]));
  equal(JSON.stringify(v),'[]',name+' violations: '+JSON.stringify(v));
}
async function main(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'frameplumb-readback-'));
  const copy=path.join(dir,'Frameplumb.html');
  let page;
  try{
    await fs.copyFile(pathArg,copy);
    equal(Buffer.compare(await fs.readFile(copy),await fs.readFile(pathArg)),0,'the tested file copy must match');
    const context=await browser.newContext({viewport:{width:1440,height:1090},offline:true,acceptDownloads:true});
    page=await context.newPage();
    const errors=[],network=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
    await page.goto(pathToFileURL(copy).href);
    equal(await page.title(),'Frameplumb — Gallery Wall Planner & Nail Coordinates');
    equal(await page.locator('#rows tr').count(),5);
    equal(await page.locator('#rows tr').nth(1).innerText(),'2A\tBlue Hour\t1480 mm\t1725 mm');
    equal(await page.locator('#rows tr').nth(2).innerText(),'2B\tBlue Hour\t1990 mm\t1705 mm');
    equal(await field(page,'gallery').getAttribute('aria-pressed'),'true');
    ok(await field(page,'export').isEnabled());
    await audit(page,'desktop gallery');
    if(process.env.FRAMEPLUMB_ASSETS==='1'){
      await page.screenshot({path:path.join(__dirname,'../assets/wall-study.jpg'),quality:91,fullPage:false});
    }
    await field(page,'blueprint').click();
    equal(await field(page,'blueprint').getAttribute('aria-pressed'),'true');
    ok((await field(page,'scene').innerHTML()).includes('#ffc784'));
    ok((await field(page,'board-note').innerText()).includes('Crosshairs'));
    await audit(page,'desktop hanging marks');
    if(process.env.FRAMEPLUMB_ASSETS==='1'){
      await field(page,'showcase').screenshot({path:path.join(__dirname,'../assets/hanging-marks.jpg'),quality:91});
      const marksPDF=await page.pdf({format:'Letter',printBackground:true});
      await fs.writeFile('/tmp/frameplumb-mark-list.pdf',marksPDF);
    }
    const sample=await save(page,'export');
    equal(sample.suggestedFilename(),'Frameplumb-marks.csv');
    equal(await fs.readFile(await sample.path(),'utf8'),'\ufeff'+C.csv(C.demo(),'mm'),'export fits sample math');
    await field(page,'in').click();
    equal(await field(page,'wallWidth').inputValue(),'141.732');
    equal(await page.locator('#rows tr').nth(1).innerText(),'2A\tBlue Hour\t58.268 in\t67.913 in');
    await field(page,'mm').click();
    equal(await field(page,'wallWidth').inputValue(),'3600','switching units preserves canonical geometry');
    await field(page,'pin-details').locator('summary').click();
    equal(await field(page,'pin-mode').inputValue(),'2');
    equal(await field(page,'ay').inputValue(),'105');
    equal(await field(page,'by').inputValue(),'125');
    await put(page,'by',130);
    equal(await page.locator('#rows tr').nth(2).locator('td').last().innerText(),'1700 mm');
    await put(page,'bx',760);
    equal(await field(page,'export').isEnabled(),false);
    ok((await field(page,'warning').innerText()).includes('Hanging point outside frame'));
    await audit(page,'invalid hanging offsets');
    await put(page,'bx',630);
    ok(await field(page,'export').isEnabled());
    await put(page,'x',1300);
    equal(await page.locator('#rows tr[data-bad]').count(),3);
    ok((await field(page,'warning').innerText()).includes('Overlaps Orbit Study'));
    await put(page,'x',1360);
    ok(await field(page,'export').isEnabled());
    await put(page,'wallHeight',2500);
    equal(await page.locator('#rows tr').nth(1).locator('td').last().innerText(),'1825 mm');
    await put(page,'wallHeight',2400);
    await field(page,'gallery').click();
    const btn=page.getByRole('button',{name:'Field Notes',exact:true});
    await btn.focus();await btn.press('Enter');
    equal(await btn.getAttribute('aria-pressed'),'true');
    equal(await field(page,'name').inputValue(),'Field Notes');
    const right=page.getByRole('button',{name:'Move frame right'});
    await right.focus();await right.press('Space');
    equal(await field(page,'x').inputValue(),'2170');
    await field(page,'in').click(); await right.click(); await field(page,'mm').click();
    equal(await field(page,'x').inputValue(),'2195.4','inch nudge is exactly 25.4 mm');
    const start=Number(await field(page,'x').inputValue());
    const target=page.locator('#scene [data-frame="3"] > rect:last-child');
    const tb=await target.boundingBox();
    await page.mouse.move(tb.x+tb.width/2,tb.y+tb.height/2);
    await page.mouse.down();
    await page.mouse.move(tb.x+tb.width/2+12,tb.y+tb.height/2-7,{steps:7});
    await page.mouse.up();
    ok(Number(await field(page,'x').inputValue())>start+20,'pointer moves the actual coordinates');
    ok(Number(await field(page,'y').inputValue())<650,'pointer changes vertical position');
    const previous=Number(await field(page,'x').inputValue());
    await put(page,'x',99999);
    equal(await field(page,'x').inputValue(),String(previous),'out of range input restored');
    ok((await field(page,'notice').textContent()).includes('Enter a measurement'));
    await put(page,'wallWidth',1900);
    ok((await field(page,'warning').innerText()).includes('Outside the wall'));
    equal(await field(page,'export').isEnabled(),false);
    await put(page,'wallWidth',3600);
    await field(page,'duplicate').click();
    equal(await page.locator('#frame-list button').count(),5);
    equal(await field(page,'name').inputValue(),'Field Notes copy');
    await field(page,'remove').click();
    equal(await page.locator('#frame-list button').count(),4);
    await field(page,'add').click(); equal(await page.locator('#frame-list button').count(),5);
    await field(page,'name').fill('<Test & =1>');
    await field(page,'name').press('Enter');
    ok((await field(page,'rows').innerText()).includes('<Test & =1>'));
    equal(await page.locator('test').count(),0);
    await field(page,'remove').click();
    await page.getByRole('button',{name:'Blue Hour',exact:true}).click();
    await field(page,'pin-mode').selectOption('1');
    equal(await page.locator('#rows tr').count(),4);
    equal(await field(page,'ax').inputValue(),'120','removing a second pin keeps the first offset');
    await field(page,'pin-mode').selectOption('2');
    equal(await field(page,'ax').inputValue(),'120','adding a second pin preserves the first offset');
    equal(await page.locator('#rows tr').count(),5);
    const plan=await save(page,'save');
    equal(plan.suggestedFilename(),'Frameplumb-plan.json');
    const saved=await fs.readFile(await plan.path(),'utf8');
    const savedPath=path.join(dir,'reopen.json');await fs.writeFile(savedPath,saved);
    const savedPlan=C.normalize(JSON.parse(saved));
    equal(savedPlan.frames.length,4);
    equal(savedPlan.frames.find(f=>f.id===3).x,Math.round(previous*10));
    await field(page,'blank').click();
    equal(await page.locator('#rows tr').count(),0);
    ok(await field(page,'empty').isVisible());
    equal(await field(page,'export').isEnabled(),false);
    await field(page,'file').setInputFiles(savedPath);
    await page.waitForFunction(()=>document.querySelector('#notice').textContent==='Plan opened.');
    equal(await page.locator('#rows tr').count(),5);
    equal(await field(page,'name').inputValue(),'Orbit Study');
    await withDialog(page,()=>field(page,'file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"version":null}')}),'alert');
    equal(await page.locator('#rows tr').count(),5,'invalid import leaves valid current layout intact');
    await put(page,'x',700);
    const rejected=page.waitForEvent('dialog');const req=field(page,'blank').click();const opt=await rejected;equal(opt.type(),'confirm');await opt.dismiss();await req;
    equal(await page.locator('#rows tr').count(),5,'cancel keeps existing plan');
    await withDialog(page,()=>field(page,'demo').click(),'confirm');
    equal(await page.locator('#rows tr').nth(1).innerText(),'2A\tBlue Hour\t1480 mm\t1725 mm');
    if(process.env.FRAMEPLUMB_ASSETS==='1'){
      await page.setViewportSize({width:390,height:844});
      await page.screenshot({path:'/tmp/frameplumb-mobile.png',fullPage:true});
    }
    for(const width of [320,340,360,375,390,414,480,540,650,704,705,706,768,820,940,941,1024,1200,1440,1920]){
      await page.setViewportSize({width,height:900});
      const metrics=await page.evaluate(()=>({
        doc:document.documentElement.scrollWidth,
        table:document.querySelector('table').scrollWidth,
        container:document.querySelector('.table-wrap').clientWidth,
        scene:document.getElementById('scene').getBoundingClientRect().width,
        right:document.querySelector('.control').getBoundingClientRect().right,
      }));
      ok(metrics.doc<=width, 'no viewport overflow at '+width);
      ok(metrics.table<=metrics.container+1, 'all mark columns fit at '+width);
      ok(metrics.scene>240&&metrics.right<=width,'board and editor fit at '+width);
    }
    await page.setViewportSize({width:320,height:900});
    await audit(page,'320px gallery');
    await field(page,'blueprint').click();await audit(page,'320px hanging marks');
    await field(page,'blank').click();await audit(page,'320px blank');
    const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,offline:true});
    const touch=await mobile.newPage();
    touch.on('pageerror',e=>errors.push(e.message));touch.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
    await touch.goto(pathToFileURL(copy).href);
    await touch.locator('.canvas-wrap').scrollIntoViewIfNeeded();
    const box=await touch.locator('#scene [data-frame="2"] > rect:last-child').boundingBox();
    const cdp=await mobile.newCDPSession(touch), startPoint={x:Math.floor(box.x+box.width/2),y:Math.floor(box.y+box.height/2)};
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[startPoint]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:startPoint.x+12,y:startPoint.y+8}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    ok(Number(await field(touch,'x').inputValue())>1400,'touch drag moves the geometry');
    ok(Number(await field(touch,'y').inputValue())>610,'touch drag retains vertical movement');
    await mobile.close();
    equal(network.length,0,'no network requests');equal(errors.length,0,'no uncaught errors');
    console.log(count+' offline Chromium checks passed (20 viewport widths, 6 axe scans).');
  }finally{ await browser.close();await fs.rm(dir,{force:true,recursive:true}); }
}
main().catch(err=>{console.error(err);process.exitCode=1;});
