const {chromium}=require('playwright'),axe=require('axe-core'),fs=require('node:fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
process.chdir(__dirname+'/..');
fs.mkdirSync('evidence',{recursive:true});
const url=pathToFileURL(process.cwd()+'/app/index.html').href,notes=[],errors=[],requests=[],issues=[];
const log=x=>{console.log(x);notes.push(x)};
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
log('Chrome '+browser.version()+' · file:// · offline · axe-core '+axe.version);
for(const width of [1440,390,320,768,820,1024,1280]){
 const height=width===1440?900:width===390?844:900;
 const ctx=await browser.newContext({viewport:{width,height},offline:true,hasTouch:width<800,isMobile:width<800,deviceScaleFactor:1});
 const p=await ctx.newPage();p.setDefaultTimeout(4500);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(!/^(data:|file:)/.test(r.url()))requests.push(r.url())});
 await p.goto(url);await p.evaluate(()=>document.fonts.ready);
 const click=s=>p.locator(s).first().click(),text=s=>p.locator(s).innerText(),count=s=>p.locator(s).count();
 const main=width===1440||width===390;
 async function shot(name,full=false){
   const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   assert(over<=0,[name,width,over].join(' '));
   if(!main)return;
   await p.evaluate(()=>scrollTo(0,0));
   await p.mouse.move(1,1);await p.waitForTimeout(220);
   await p.screenshot({path:'evidence/'+name+'-'+width+'.png',fullPage:width===390||full});
   if(width===1440 && process.env.NC_AUDIT_DIR)fs.writeFileSync(process.env.NC_AUDIT_DIR+'/'+name+'.html',await p.evaluate(()=>document.body.innerHTML.split('<script>')[0]));
   if(name==='map17'||name==='map18'||name==='entry')return;
   await p.evaluate(axe.source);
   const v=await p.evaluate(async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(x=>[x.id,x.nodes.map(n=>n.target),x.nodes[0].failureSummary]));
   if(v.length){console.log(v);issues.push({width,name,v})}
 }
 await shot('overview');
 assert.equal(await count('#plot,.barLine,#example'),0);
 assert.match(await text('.stats'),/224 complete/);
 assert.match(await text('.stats'),/64%/);
 assert.match(await text('#q-incomplete'),/126/);
 assert.match(await text('#q-uneaten'),/52/);
 assert.match(await text('.decision'),/On hold/);
 if(width===390)await p.locator('[data-day="2026-11-05"]').tap();
 else await click('[data-day="2026-11-05"]');
 assert.equal(await p.locator('#day').inputValue(),'2026-11-05');
 assert.match(await text('#q-incomplete'),/14/);
 await p.selectOption('#dish','1');
 assert.equal(await count('.reviewTable tr:has-text("Grilled chicken")'),0);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
 await click('[data-tray]');await click('#report');
 assert.equal(await p.locator('#day').inputValue(),'2026-11-05');assert.equal(await p.locator('#dish').inputValue(),'1');
 await click('#clear');await click('#q-uneaten');
 assert.equal(await count('.reviewTable tbody tr:has-text("Not recorded")'),0);
 assert.match(await text('.reviewTable'),/0%/);
 await click('#q-all');assert.equal(await count('.reviewTable tbody tr'),8);
 await click('#q-incomplete');
 if(main){
  await shot('coverage',true);
  await click('#q-uneaten');
  await p.locator('#inbox').scrollIntoViewIfNeeded();
  await p.locator('#inbox').screenshot({path:'evidence/review-'+width+'.png',animations:'disabled'});
  await click('#q-incomplete');
  await click('#go-coverage');assert.equal(await count('#plot,.barLine'),0);
  assert(!/21\.688|19\.175|Current comparison|Tray calculations/.test(await text('#main')));
  await click('#return');assert.equal(await p.evaluate(()=>document.activeElement.id),'go-coverage');
  log('PASS whole home default, daily filter, dish, missing vs zero, coverage gate and focus return');
 }
 await click('#nav-method');await shot('comparison');
 assert.equal(await count('#plot'),1);
 await click('#home');assert.equal(await count('#plot'),0);await click('[data-example]');
 if(main){
  await p.locator('#bound').focus();await p.keyboard.press('Home');assert.match(await text('#result'),/No reversal/);
  await click('[data-error="17"]');assert.match(await text('#result'),/No reversal/);
  if(width===1440)await shot('map17');
  await p.locator('#bound').focus();await p.keyboard.press('ArrowRight');assert.match(await text('#result'),/Reversal possible.*|Reversal possible/);
  assert((await text('#result')).includes('20.463'));assert.match(await text('.assessment'),/Fragile/);
  assert.equal(await count('#lens'),1);await click('[data-error="18"]');await shot('map18');
  if(width===390){
    await p.locator('[data-error="25"]').tap();assert.equal(await p.locator('#bound').inputValue(),'25');await p.locator('#bound').tap({position:{x:8,y:20}});
    assert.equal(await p.locator('#bound').inputValue(),'0');
  }
  assert.match(await text('#scenarioText'),width===390?/±0 points/:/±18 points/);
  await click('[data-jump="boundary"]');assert.equal(await p.evaluate(()=>document.activeElement.id),'boundary');
  await click('[data-jump="protein"]');assert.match(await text('#main'),/24.765/);await click('#endBack');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'nav-method');
  log('PASS map only in methods, keyboard slider, 17/18, 0, 25, fixed assessment, live calculation'+(width===390?', emulated touch taps':''));
  await click('[data-step="8"]');await click('[data-step="-8"]');
  await click('[data-tray]');assert.match(await text('article'),/R02/);
  await shot('entry',true);
  const before=await text('article');await click('.fill');assert.match(await text('article'),/Complete/);
  assert.match(await text('.save'),/Saved for this session/);
  await click('#undo');assert.equal(before,await text('article'));
  await click('[data-field="0"][data-v="0.5"]');await shot('saved',true);await click('#report');assert.match(await text('.stats'),/225 complete/);
  assert.match(await text('#q-incomplete'),/125/);await shot('updated');
  await p.reload();await p.waitForSelector('.stats');assert.match(await text('.stats'),/225 complete/);
  await click('#reset');await p.keyboard.press('Escape');assert.match(await text('.stats'),/225 complete/);
  await click('#reset');await click('dialog .primary');await p.waitForSelector('.stats:has-text("224 complete")');
  log('PASS hidden weekly outputs, gap paging and R02 deep link, mark remaining, exact undo, session reload, reset and cancel');
 }
 if(!main)await click('#nav-week');await click('#add');await shot('logging');
 if(main){
   await click('[data-step="6"]');await click('[data-step="-6"]');
   await click('#go-record');await click('#return');
   assert.equal(await p.evaluate(()=>document.activeElement.id),'go-record');
   await p.selectOption('#resident','R01');await p.selectOption('#date','2026-11-01');
   await click('.sides');for(const idx of [0,1,2])await click('.unknown[data-field="'+idx+'"]');
   assert.equal(await text('.fill'),'All eaten');await click('.fill');
   assert.equal(await count('article [data-v="1"][aria-pressed="true"]'),3);
   await click('#undo');assert.equal(await count('.unknown[aria-pressed="true"]'),3);
   await click('#reset');await click('dialog .primary');await p.waitForSelector('#add');await click('#nav-log');
   log('PASS blank tray All eaten and exact undo, guide return, logging pagination');
 }
 if(main){
   await click('.sides');await click('article .item:nth-of-type(2) [data-v="0"]');
   assert.equal(await p.locator('article').first().getAttribute('data-key'),'1');
   await click('.fill');assert.equal(await p.locator('[data-key="1"] [data-field="0"][data-v="0"]').getAttribute('aria-pressed'),'true');
   await click('#undo');
   await p.selectOption('#resident','R03');await p.selectOption('#date','2026-11-01');
   assert.equal(await p.locator('[data-field="0"][data-v="0"]').getAttribute('aria-pressed'),'true');
   await p.selectOption('#resident','R01');await click('.unknown');await click('#nav-method');assert.equal(await count('#plot'),0);
   await click('[data-tray]');await click('[data-field="0"][data-v="1"]');await p.selectOption('#date','2026-11-02');
   await click('[data-field="0"][data-v="0"]');await click('#report');assert.match(await text('.assessment'),/Robust/);
   await click('#reset');await click('dialog .primary');await p.waitForSelector('.daily');
   log('PASS position, zero preservation, filters, R03, R01 missing and edited Robust state');
 }
 await click('#nav-method');await shot('method',true);
 if(main){
   await click('#return');await click('#nav-week');
   // Use only test session edits to meet each threshold through the UI.
   for(const [dish,n] of [['Chicken',12],['Cod',10]]){
     await p.selectOption('#dish',dish==='Chicken'?'0':'1');
     for(let i=0;i<n;i++){
       await click('[data-tray]');await click('.fill');await click('#report')
     }
     if(dish==='Chicken')assert.equal(await count('.barLine'),0)
   }
   assert.equal(await count('#plot'),0);assert.equal(await count('.barLine'),4);
   await click('#nav-weekly');
   assert.match(await text('.weekPlan'),/Protein comparison · (Fragile|Robust)/);
   assert.match(await text('.weekPlan'),/Estimated protein eaten per complete lunch/);
   assert.equal(await count('#plot'),0);
   assert(await p.evaluate(()=>csvRows().some(row=>row.includes('Mean estimated eaten (g)'))));
   await click('#nav-week');
   await click('#go-protein');assert.match(await text('#main'),/123 complete trays/);
   await click('#return');await click('#go-analysis');assert.equal(await count('#plot'),1);
   assert.equal(await p.locator('#home').getAttribute('aria-pressed'),'true');
   await click('#return');assert.equal(await p.evaluate(()=>document.activeElement.id),'go-analysis');
   await click('#nav-log');await click('#undo');await click('#report');assert.equal(await count('.barLine'),0);
   await click('#nav-weekly');assert.match(await text('.weekPlan'),/On hold/);
   assert(!await p.evaluate(()=>csvRows().some(row=>row.includes('Mean estimated eaten (g)'))));
   log('PASS weekly comparison enabled only after both groups reach 123/175 (disposable test edits)');
 }
 log('PASS '+width+' px · all views within viewport width');await ctx.close()
}
log('External page requests '+requests.length+' · JS errors '+errors.length+' · axe violations '+issues.reduce((n,i)=>n+i.v.length,0));
if(issues.length)console.log(JSON.stringify(issues).slice(0,1600));
assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);assert.equal(issues.length,0);
fs.writeFileSync('evidence/browser.txt',notes.join('\n')+'\n')
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
