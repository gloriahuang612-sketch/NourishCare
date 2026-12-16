'use strict';
const {chromium}=require('playwright');
const axe=require('axe-core'),assert=require('node:assert/strict');
const fs=require('node:fs'),{pathToFileURL}=require('node:url');
process.chdir(__dirname+'/..');
fs.mkdirSync('evidence',{recursive:true});
const notes=[],errors=[],traffic=[],findings=[];
const log=s=>{notes.push(s);console.log(s)};
const url=pathToFileURL(process.cwd()+'/app/index.html').href;
async function check(browser,width){
 const mobile=width<741,full=width===390||width===1440;
 const ctx=await browser.newContext({offline:true,viewport:{width,height:mobile?844:950},hasTouch:mobile,isMobile:mobile});
 const p=await ctx.newPage();
 p.setDefaultTimeout(4200);
 p.on('pageerror',err=>errors.push(err.message));
 p.on('request',r=>{if(!/^(data:|file:|blob:)/.test(r.url()))traffic.push(r.url())});
 const l=s=>p.locator(s).first(),get=s=>l(s).innerText();
 const click=async s=>mobile?l(s).tap():l(s).click();
 const match=async(s,re)=>assert.match(await get(s),re);
 const pick=(s,v)=>l(s).selectOption(v);
 const undo=()=>click('#undo');
 async function capture(name){
  const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  assert(over<=0,[name,width,over].join(' '));
  if(!full)return;
  await p.evaluate(()=>scrollTo(0,0));await p.mouse.move(1,1);await p.waitForTimeout(230);
  await p.screenshot({path:'evidence/'+name+'-'+width+'.png',fullPage:true,animations:'disabled'});
  await p.evaluate(axe.source);
  const v=await p.evaluate(async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(x=>[x.id,x.nodes.map(n=>n.target).slice(0,3),x.nodes[0].failureSummary]));
  if(v.length){console.log(JSON.stringify({width,name,v}).slice(0,500));findings.push(...v)}
 }
 async function file(name){
  const wait=p.waitForEvent('download');await click('#csv');const f=await wait;
  assert.match(f.suggestedFilename(),/NourishCare-.*\.csv/);
  const csv=fs.readFileSync(await f.path(),'utf8');
  fs.writeFileSync('evidence/'+name+'-'+width+'.csv',csv);
  if(!mobile)await p.pdf({path:'evidence/'+name+'.pdf',preferCSSPageSize:true,printBackground:true});
  assert(!/NaN|undefined|Infinity/.test(csv));
  return csv;
 }
 try{
  await p.goto(url);await p.evaluate(()=>document.fonts.ready);
  await click('#tryExample');await match('.walkthrough',/50% eaten/);await match('.mealResult',/Waiting for portions/);
  assert.equal(await p.locator('.mealTotal').count(),0);
  await click('#pick1-0-50');
  await match('.mealResult',/18\.79 g/);await match('.mealResult',/30\.74 g/);await match('.mealResult',/61\.1%/);
  await match('.mealResult',/Both sides were finished/);
  await match('.walkthrough',/Read the meal summary/);
  if(full)await capture('sample-tray');
  await click('#action-meal-1');await match('#openCount',/1/);
  if(full){
    await click('#nav-weekly');await match('.weekPlan',/1 open follow-up(?!s)/);
    await click('#nav-tasks');await click('[data-done="meal-1"]');
    await match('.completionNote',/Completed/);await click('#recordOutcome');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'outcome-meal-1');
    await pick('#outcome-meal-1','2');await click('[data-done="meal-1"]');await click('#view-open');
    await click('#source-meal-1');
  }
  await click('[data-person="R02"]');await match('h1',/Resident R02/);
  await match('.portion',/100%/);await match('.portions',/50%/);await match('.context',/6 of 7/);
  await match('.brief',/cod/);await match('.records',/Pending/);
  await capture('resident');
  if(full){
    const csv=await file('resident');
    assert.match(csv,/18\.79/);assert.match(csv,/30\.74/);assert.doesNotMatch(csv,/R03/);
    await click('#go-insights');await click('#return');await match('h1',/Resident R02/);
    await click('#day-1');await click('#pick1-0-0');await click('#report');
    await match('.finding',/left 2 mains/);await click('#day-1');await undo();await click('#report');
    await match('.finding',/50% of the cod/);
  }
  await click('#action-person-R02');await match('#openCount',/2/);
  await click('#nav-weekly');await match('.finding',/16 residents/);
  assert.equal(await p.locator('.personTag').count(),16);
  await match('.weekPlan',/225 of 350/);await match('.weekPlan',/On hold/);
  assert.equal(await p.locator('#plot,.barLine').count(),0);
  await capture('weekly');
  if(full){
   const csv=await file('weekly');
   assert.match(csv,/On hold/);assert.doesNotMatch(csv,/Mean estimated eaten \(g\)"/);
   assert.match(csv,/R02/);
   await click('#tag-R03');await match('h1',/R03/);await click('#peopleReturn');await match('h1',/Weekly report/);
   await click('#go-coverage');await click('#return');await match('h1',/Weekly report/);
  }
  await click('#action-team-repeat');await click('#action-team-repeat');await match('h1',/Follow-ups/);
  assert.equal(await p.locator('.taskRow').count(),3);
  await pick('#when-meal-1','0');
  await click('[data-done="person-R02"]');await match('#openCount',/2/);
  await capture('follow-ups');
  if(full){
    await p.reload();await click('#nav-tasks');await match('#openCount',/2/);
    assert.equal(await l('#when-meal-1').inputValue(),'0');
    await click('#view-done');await match('.taskRow',/Completed/);
    await pick('#outcome-person-R02','2');await click('#nav-weekly');
    assert.match(await file('actions'),/Asked resident/);
    await p.reload();await click('#nav-tasks');await click('#view-done');
    assert.equal(await l('#outcome-person-R02').inputValue(),'2');
    await click('[data-done="person-R02"]');
    await click('#view-open');assert.equal(await p.locator('.taskRow').count(),3);
    await click('#source-meal-1');await match('.mealTotal',/18.79/);
    await click('#pick1-0-100');await click('#report');
    await match('#task-meal-1',/source has changed/);
    await click('[data-refresh="meal-1"]');await match('#task-meal-1',/whole lunch/);
    await click('[data-remove="meal-1"]');await match('#openCount',/2/);
    await click('#source-person-R02');await match('h1',/R02/);
    await click('#nav-weekly');await click('#reviewGaps');await match('#q-incomplete',/125/);
    await click('#nav-log');await click('article .fill');await match('article .mealResult',/Meal summary/);
    await click('#reset');await click('dialog .primary');await l('.daily').waitFor();
    await match('#openCount',/0/);await click('#nav-tasks');await match('#main',/list is empty/);
    await click('.suggestions .addAction');await match('#openCount',/1/);
    await click('#nav-people');await pick('#personId','R50');await match('h1',/R50/);
    await click('#move-1');await match('h1',/R49/);
    if(width===1440){
      const ids=await p.locator('#personId option').allTextContents();assert.equal(ids.length,50);
      for(const id of ids){
        await pick('#personId',id);assert.equal(await get('h1'),'Resident '+id);
        assert.equal(await p.locator('.records tbody tr').count(),7);
        assert.doesNotMatch(await get('#main'),/NaN|Infinity|undefined/);
      }
      log('PASS all 50 resident reports, seven lunches each')
    }
    await click('#reset');await click('dialog .primary');await l('.daily').waitFor();
    await p.goto(url+'#sample');await p.reload();await match('.walkthrough',/50% eaten/);
    await match('.mealResult',/Waiting for portions/);await click('#dismissTip');
    assert.equal(await p.locator('.walkthrough').count(),0);
    await click('#pick1-0-50');await click('#report');await match('.stats',/225 complete/);
    log('PASS '+width+' px · sample link, meal, missing values, undo, cross-links, CSV, task reschedule / complete / outcome / reopen / change / remove / reload / reset');
  }
  log('PASS '+width+' px · resident, weekly and follow-ups fit viewport')
 }finally{await ctx.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const w of [1440,390,320,768,820,1024,1280])await check(browser,w);
  log('Network requests '+traffic.length+' · JS errors '+errors.length+' · axe violations '+findings.length);
  assert.deepEqual(errors,[]);assert.deepEqual(traffic,[]);assert.deepEqual(findings,[]);
  fs.writeFileSync('evidence/reports.txt',notes.join('\n')+'\n')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
