'use strict';
// Reports are regenerated from the current in-tab observations on each visit.
const tasksKey='nc-v2-follow-ups-1';
const times=['This shift','Next lunch','Weekly meeting'];
const outcomes=['Choose outcome','Record checked','Asked resident','Shared at handover','Checked next meal','No further action'];
let tasks=[], taskView='open', personId='R02', personBack=null, highlightKey=null, lastCompleted=null;
const countOpen=()=>tasks.filter(t=>!t.done).length;
const rowsFor=id=>trays.filter(t=>t.id===id);
const unknownValue='—';
const weight=v=>v===null ? unknownValue : fmt(v,2)+' g';
const fraction=v=>v===null ? unknownValue : pct(v);
const plural=(n,word)=>n+' '+word+(n===1?'':'s');
const weekText='1–7 Nov 2026';
const reportLabel=pg=>({week:'overview',log:'log trays',method:'calculations',people:'resident report',weekly:'weekly report',tasks:'follow-ups'})[pg];
const contextLine=text=>`<div class="context">${icon('date',16)}${weekText}<span>${text}</span></div>`;
function saveSession(key,data){
  try {sessionStorage.setItem(key,JSON.stringify(data));return true}
  catch {$('#sessionNote').textContent='Storage unavailable. Changes last until you reload.';return false}
}

function mealAdvice(t,m){
  const name=dishes[t.arm].toLowerCase(), [main,rice,veg]=m.portions;
  if(m.missing.length){
    const fields=m.missing.map(i=>nameOf(t,i).toLowerCase());
    return {title:'Check the missing portions', detail:'Check '+fields.join(' and ')+' against the shift record. Leave any unknown portion blank.',due:0};
  }
  if(m.kind==='untouched')return {title:'Check in about the '+name,detail:rice===0&&veg===0?
    'Check that the lunch was served as recorded. Share the untouched tray at handover and ask the resident what happened.':
    'Ask the resident about the taste and texture of the '+name+'. Mention the untouched main at handover.',due:0};
  if(m.kind==='partial')return {title:'Follow up on the '+name,detail:'Ask how the resident found the '+name+'. Check the portion left next time it is served.',due:1};
  if(m.kind==='sides'){
    const side=rice===veg?'side dishes':rice<veg?'rice':'broccoli';
    return {title:'Review the '+side,detail:'Ask about the portion size and texture of the '+side+'. Check for a similar pattern at the next lunch.',due:1};
  }
  return {title:'Check again at the next lunch',detail:'The whole lunch was eaten. Record the next tray as usual and ask which parts the resident enjoyed.',due:1};
}
function mealObservation(t,m){
  const [main,rice,veg]=m.portions;
  if(m.missing.length)return main===0?'The main was untouched. Part of this tray is still unknown.':'An estimate needs all three portions.';
  if(main===0&&rice===0&&veg===0)return 'All three items were left untouched.';
  if(m.kind==='all')return 'All three items were eaten.';
  const a=main===0?'The main was untouched':fraction(main)+' of the '+short[t.arm].toLowerCase()+' was eaten';
  if(rice===1&&veg===1)return a+'. Both sides were finished.';
  return a+'. Rice '+pct(rice)+' eaten, broccoli '+pct(veg)+' eaten.';
}
function personAdvice(id,s){
  const rules={
    repeat:['Review the untouched mains','Ask '+id+' about the meals they left. Share the dates at handover and check what happens at the next lunch.',0],
    single:['Ask about the untouched main','Look at the date with 0% eaten. Ask '+id+' how they found that dish and check the next serving.',1],
    chicken:['Ask about the chicken','Ask '+id+' how they found the chicken’s taste and texture. Compare the next serving with these observations.',1],
    cod:['Ask about the cod','Ask '+id+' how they found the cod’s taste and texture. Compare the next serving with these observations.',1],
    gaps:['Review missing portions','Check the original observations for '+id+' before the next handover. Leave uncertain entries blank.',0],
    routine:['Check preferences','Ask '+id+' which parts of lunch they enjoyed and keep recording all three portions.',1]
  };
  const [title,detail,due]=rules[s.kind];
  const observation=s.kind==='repeat'?`${id} left ${s.zeros} mains untouched across ${s.mainCount} recorded main portions.`:
    s.kind==='single'?'One main was recorded as untouched this week.':
    ['chicken','cod'].includes(s.kind)?`${id} ate ${pct(s.portions[1].average)} of the cod and ${pct(s.portions[0].average)} of the chicken on average.${s.zeros?' One main was untouched.':''}`:
    s.kind==='gaps'?`${s.missing} of ${s.total} lunches still ${s.missing===1?'needs':'need'} checking.`:'Every lunch has a complete record and no main was left untouched.';
  return {title,detail,due,observation};
}
function teamAdvice(key,w){
  if(key==='team-repeat')return {title:'Review repeated untouched mains',detail:'Check the dates with the care team. Ask each resident about the meals before discussing changes.',due:0};
  if(key==='team-gaps')return {title:'Review missing records',detail:'Check unrecorded items against shift notes. Agree who will check the remaining trays at handover.',due:0};
  if(key==='team-portion')return {title:'Check leftover estimates',detail:'Weigh a small sample of mains before and after lunch next week. Compare with the recorded fractions.',due:2};
  if(!w.comparison.allowed)return {title:'Recheck comparison coverage',detail:'Review both groups after checking available records. Keep the comparison on hold until both qualify.',due:2};
  return w.comparison.fixed.contact?
    {title:'Check the comparison by weighing',detail:'Weigh a few portions and leftovers next week to check the visual estimates.',due:2}:
    {title:'Discuss the menu with residents',detail:'Ask residents about taste and how each main was cooked before considering menu changes.',due:2};
}

// A task keeps its original purpose. Edits changing the action require explicit review.
function sourceInfo(key){
  if(/^meal-\d+$/.test(key)){
    const t=trays[Number(key.slice(5))]; if(!t)return null;
    const m=Insights.meal(t);
    return {label:label(t)+' · '+short[t.arm],page:'log',tray:t,code:m.kind,...mealAdvice(t,m)};
  }
  if(key.startsWith('person-')&&NC.ids.includes(key.slice(7))){
    const id=key.slice(7),s=Insights.resident(rowsFor(id));
    return {label:id+' · Resident report',page:'people',id,code:s.kind,...personAdvice(id,s)};
  }
  if(['team-repeat','team-gaps','team-portion','team-compare'].includes(key)){
    const w=Insights.week(trays);
    const active={'team-repeat':w.repeat.length,'team-gaps':w.missing,'team-portion':w.mainCount,'team-compare':true}[key];
    const a=teamAdvice(key,w);
    return {label:'Whole home · Weekly report',page:'weekly',code:active?a.title:'resolved',...a};
  }
  return null;
}
function readTasks(){
  try{
    const list=JSON.parse(sessionStorage.getItem(tasksKey)||'[]');
    if(!Array.isArray(list))return;
    for(const task of list){
      if(!task||typeof task.key!=='string'||!/^((meal-\d{1,3})|(person-R\d{2})|(team-(repeat|gaps|portion|compare)))$/.test(task.key))continue;
      if(!Number.isInteger(task.due)||!times[task.due]||typeof task.done!=='boolean'||typeof task.code!=='string')continue;
      if(tasks.some(t=>t.key===task.key)||!sourceInfo(task.key))continue;
      const outcome=Number.isInteger(task.outcome)&&outcomes[task.outcome]?task.outcome:0;
      tasks.push({key:task.key,code:task.code,due:task.due,done:task.done,outcome});
    }
  }catch{}
}
function taskControl(key,code){
  const old=tasks.find(t=>t.key===key);
  if(!old)return `<button class="small addAction" id="action-${key}" data-add="${key}">${icon('plus',16)}Add follow-up</button>`;
  const stale=old.code!==code;
  return `<button class="link inPlan" id="action-${key}" data-find="${key}">${icon(stale?'info':'check',16)}${stale?'Review changed task':old.done?'Completed':'Added to follow-ups'} ${icon('next',16)}</button>`;
}
function actionBlock(key,code,a){
  return `<div class="actionBlock"><h3>${a.title}</h3><p>${a.detail}</p>
  <div class="actionFoot">${taskControl(key,code)}<span>${times[tasks.find(t=>t.key===key)?.due??a.due]}</span></div></div>`;
}
const personButton=(id,text='Resident report',extra='')=>`<button class="link" data-person="${id}" ${extra}>${text} ${icon('next',16)}</button>`;
function mealSummary(t,mini=false){
  const m=Insights.meal(t),done=m.eaten!==null,a=mealAdvice(t,m),key='meal-'+t.key;
  const title=done?'Meal summary':'Waiting for portions';
  const numbers=done?`<div class="mealTotal"><strong>${weight(m.eaten)}</strong> <span>of ${weight(m.served)} served</span></div>
    <div class="amountLine"><span style="width:${m.share*100}%"></span></div>
    <div class="row metricCaption"><b>Estimated protein eaten</b><strong>${fraction(m.share)}</strong></div>`:
    `<p class="missingLine">${icon('info',18)}Missing ${m.missing.map(i=>nameOf(t,i).toLowerCase()).join(', ')}</p>`;
  return `<section class="mealResult${mini?' mini':''}" id="summary${t.key}" tabindex="-1" aria-label="Meal summary for ${label(t)}">
    <div class="row resultTitle"><h${mini?'3':'2'}>${title}</h${mini?'3':'2'}>${mini?'':'<span>'+label(t)+'</span>'}</div>
    ${numbers}<p class="fact">${mealObservation(t,m)}</p>
    ${actionBlock(key,m.kind,a)}
    <div class="resultLinks">${personButton(t.id,'View '+t.id+' report')}
    ${done&&!mini?`<details><summary>Protein breakdown</summary>${t.items.map((i,k)=>`<div class="row"><span>${nameOf(t,k)} · ${pct(i.value)}</span><b>${grams(i.protein*i.value)}</b></div>`).join('')}</details>`:''}</div>
  </section>`;
}

function reportTools(){
  return `<div class="exportTools"><button class="small" id="csv">${icon('download',16)}Download CSV</button>
    <button class="small" id="print">${icon('print',17)}Print / PDF</button></div>`;
}
function proteinPlot(days,personal){
  // Common zero baseline. The outline shows served protein for the same complete trays.
  const top=Math.max(10,Math.ceil(Math.max(...days.map(d=>d.served||0))/10)*10);
  const scale=v=>100*v/top+'%';
  return `<section class="proteinPlot"><h2>${personal?'Lunch protein by day':'Average protein per complete lunch'}</h2>
    <div class="legend"><span><i class="outline"></i>Served</span><span><i class="solid"></i>Estimated eaten</span>${days.some(d=>d.eaten===null)?'<span><i class="unseen"></i>Incomplete</span>':''}</div>
    <div class="measurePlot" aria-hidden="true">
    ${[0,.5,1].map(v=>`<div class="ruleLine" style="bottom:${100*v}%"><span>${v*top} g</span></div>`).join('')}
    ${days.map(d=>`<div class="measureCol">
      ${d.eaten===null?`<div class="unseen gapCol"><span>—</span></div>`:
       `<div class="measureBar" style="height:${scale(d.served)}"><i style="height:${100*d.eaten/d.served}%"><b class="${d.eaten/top<.24?'above':''}">${fmt(d.eaten,1)}</b></i></div>`}
      <span class="colLabel">${dayName(d.date)}<small>${personal?short[d.arm]:d.complete+'/'+d.total}</small></span></div>`).join('')}
    </div><p class="note">${personal?'Estimates require all three items. A dash means a portion is missing.':'The counts show complete lunches out of those scheduled. Different residents may contribute each day.'}</p>
    </section>`;
}
function insightHeader(title,scope){
 return `<div class="overview insightHead"><div><h1>${title}</h1>${contextLine(scope)}</div>${reportTools()}</div>`
}
function personSelect(){
 const idx=NC.ids.indexOf(personId);
 return `<div class="chooser">
 <label for="personId">Resident</label><select id="personId">${NC.ids.map(id=>`<option ${id===personId?'selected':''}>${id}</option>`).join('')}</select>
 <div class="movePair">${[-1,1].map(i=>`<button class="small" data-move="${i}" id="move${i}" aria-label="${i<0?'Previous':'Next'} resident" ${NC.ids[idx+i]?'':'disabled'}>${icon(i<0?'back':'next')}</button>`).join('')}</div>
 ${personBack?`<button class="link" id="peopleReturn">${icon('back',16)}Back to ${reportLabel(personBack.page)}</button>`:''}</div>`;
}
function personDays(rows){
 return `<section class="reportSection"><div class="row"><h2>Lunch records</h2><span class="note">Portions eaten</span></div>
 <table class="reportTable records"><caption class="sr">Recorded portions and protein estimates for ${personId}</caption>
 <thead><tr><th>Date</th><th>Main course</th><th>Main</th><th>Rice</th><th>Broccoli</th><th>Protein served</th><th>Estimated eaten</th><th class="noPrint"><span class="sr">Review</span></th></tr></thead>
 <tbody>${rows.map(t=>{
 const m=Insights.meal(t);
 return `<tr><th scope="row">${formatDay(t.date)}</th><td>${dishes[t.arm]}</td>
 ${m.portions.map((v,i)=>`<td class="${v===0||v===null?'attention':''}"><span>${['Main','Rice','Broccoli'][i]} </span>${v===null?'Missing':pct(v)}</td>`).join('')}
 <td><span>Served </span>${weight(m.served)}</td><td><span>Eaten </span><b>${m.eaten===null?'Pending':weight(m.eaten)}</b></td>
 <td class="noPrint"><button id="day-${t.key}" data-tray="${t.key}" class="link" aria-label="Review ${label(t)}">Review ${icon('next',15)}</button></td></tr>`;
 }).join('')}</tbody></table></section>`;
}
function people(){
 const rows=rowsFor(personId),s=Insights.resident(rows),a=personAdvice(personId,s);
 const days=rows.map(t=>({...Insights.meal(t),date:t.date,arm:t.arm}));
 return `${personSelect()}${insightHeader('Resident '+personId,s.complete+' of '+s.total+' lunches complete')}
 <div class="reportGrid"><div>${proteinPlot(days,true)}
 <section class="portions"><h2>Main portions eaten</h2><p class="note">Each average uses recorded mains, even when a side is missing.</p>
 ${s.portions.map((p,i)=>`<div class="portion"><div><b>${dishes[i]}</b><small>${p.seen} of ${p.scheduled} recorded</small></div>
 <div class="amountLine"><span style="width:${p.average===null?0:p.average*100}%"></span></div><strong>${fraction(p.average)}</strong></div>`).join('')}</section></div>
 <section class="brief">
 <h2>What to follow up</h2><p class="finding">${a.observation}</p>
 ${actionBlock('person-'+personId,s.kind,a)}
 <dl class="breakdown">
 <div><dt>Average protein eaten<small>Per complete lunch</small></dt><dd>${weight(s.eaten)}</dd></div>
 <div><dt>Mains untouched<small>Of ${s.mainCount} recorded</small></dt><dd>${s.zeros}</dd></div>
 <div><dt>Lunches to check</dt><dd>${s.missing}</dd></div></dl>
 <p class="note">These observations cannot establish a food preference or assess nutritional needs.</p></section></div>
 ${personDays(rows)}${reportEnd()}`;
}
function reportEnd(){
 return `<div class="endNote"><p class="note">Simulated lunch records · CoFID 2021 · Estimates for discussion only.</p>${link('insights','How to read these figures')}</div>`;
}
function weekTable(w){
 return `<table class="reportTable dayTable"><caption class="sr">Whole home by day. Protein means use complete lunches.</caption>
 <thead><tr><th>Day</th><th>Complete</th><th>Untouched mains</th><th>Served</th><th>Eaten</th></tr></thead>
 <tbody>${w.days.map(d=>`<tr><th scope="row">${dayName(d.date)} ${Number(d.date.slice(-2))}</th><td>${d.complete}/${d.total}</td><td>${d.zeros}</td><td>${weight(d.served)}</td><td>${weight(d.eaten)}</td></tr>`).join('')}</tbody></table>`;
}
function weekly(){
 const w=Insights.week(trays),r=w.comparison;
 const repeatCount=w.repeat.length;
 const a=teamAdvice('team-repeat',w),gaps=teamAdvice('team-gaps',w),portion=teamAdvice('team-portion',w),decision=teamAdvice('team-compare',w);
 return `${insightHeader('Weekly report','Whole home · '+w.residents+' residents')}
 <div class="reportGrid weekReport">
 <div>
 ${proteinPlot(w.days,false)}
 ${weekTable(w)}
 </div>
 <section class="brief"><h2>For the handover</h2>
 <p class="finding">${repeatCount?`${plural(repeatCount,'resident')} left a main untouched at least twice.`:'No resident left a main untouched more than once.'}</p>
 <p>${w.zeros} of ${w.mainCount} recorded mains were untouched. ${w.total-w.mainCount} main portions are unknown.</p>
 ${repeatCount?`<div class="roster">${w.repeat.map(p=>`<button class="personTag" data-person="${p.id}" id="tag-${p.id}" aria-label="${p.id} ×${p.zeros} untouched mains, view report">${p.id} <span>×${p.zeros}</span></button>`).join('')}</div>
 ${actionBlock('team-repeat',a.title,a)}`:''}
 <p class="note">This list prompts a conversation. It has no clinical threshold.</p></section>
 </div>
 <section class="reportSection weekPlan">
 <div class="row"><h2>Next steps</h2><button class="link" data-page="tasks">${plural(countOpen(),'open follow-up')} ${icon('next',16)}</button></div>
 <div class="weekLine"><div><h3>${w.complete} of ${w.total} lunches complete</h3>
 <p>${plural(w.missing,'tray')} to check. Missing observations can overlap on the same tray.</p>
 <div class="fieldCounts">${w.gaps.map((n,i)=>`<span>${['Main','Rice','Broccoli'][i]} <strong>${n}</strong></span>`).join('')}</div>
 ${w.missing?'<button id="reviewGaps" class="link">Review incomplete trays '+icon('next',16)+'</button>':''}</div>
 ${w.missing?actionBlock('team-gaps',gaps.title,gaps):'<p>Every scheduled lunch has three recorded portions.</p>'}</div>
 <div class="weekLine"><div><h3>${w.leftover===null?'Leftovers unknown':weight(w.leftover)+' of the main left on average'}</h3>
 <p>Based on ${w.mainCount} observed main portions. The estimate uses the serving weight and fraction left on the tray. It excludes sides and unknowns.</p></div>
 ${w.mainCount?actionBlock('team-portion',portion.title,portion):'<p>Check main portions before estimating leftovers.</p>'}</div>
 <div class="weekLine"><div><h3>Protein comparison · ${r.allowed?r.fixed.contact?'Fragile':'Robust':'On hold'}</h3>
 <p>${r.counts.map((c,i)=>dishes[i]+' '+c.complete+'/'+c.total).join(' · ')} complete.</p>
 <p>${r.allowed?`Estimated protein eaten per complete lunch was ${weight(r.fixed.a.protein[1])} for chicken and ${weight(r.fixed.b.protein[1])} for cod. ${r.fixed.contact?'The estimates can meet at ±25 points.':'The ranking holds at ±25 points.'}`:`Both groups need ${pct(NC.threshold)} complete records before a comparison is shown.`}</p>
 ${r.allowed?link('analysis','View sensitivity analysis'):link('coverage','How coverage works')}</div>
 ${actionBlock('team-compare',decision.title,decision)}</div></section>
 ${reportEnd()}`;
}

function taskRow(task){
 const {key,done,due}=task,s=sourceInfo(key),changed=task.code!==s.code;
 const stale=s.code==='resolved';
 const summary=stale?'This observation no longer needs a check.':changed?'The source has changed. Review the updated suggestion.':'';
 return `<li class="taskRow" id="task-${key}" tabindex="-1">
 <div class="taskText">
 <button class="link" id="source-${key}" data-source="${key}">${s.label} ${icon('next',15)}</button>
 <h3>${s.title}</h3>${changed?`<p class="attention">${summary}</p>`:''}${stale?'':`<p>${s.detail}</p>`}</div>
 <div class="dueWhen">${done?`<span class="status done">${icon('check',16)}Completed</span>
 <select id="outcome-${key}" aria-label="Outcome · ${s.label} · ${s.title}" data-outcome="${key}">${outcomes.map((o,i)=>`<option value="${i}" ${task.outcome===i?'selected':''}>${o}</option>`).join('')}</select>`:
 `<label for="when-${key}">When</label><select id="when-${key}" aria-label="When · ${s.label} · ${s.title}" data-when="${key}">${times.map((t,i)=>`<option value="${i}" ${i===due?'selected':''}>${t}</option>`).join('')}</select>`}</div>
 <div class="taskButtons">
 ${changed&&!stale?`<button class="primary" data-refresh="${key}">Update follow-up</button>`:
 `<button class="${done?'small':'primary'}" data-done="${key}">${icon(done?'reset':'check',16)}${done?'Reopen':'Mark done'}</button>`}
 <button class="link remove" data-remove="${key}" aria-label="Remove ${s.title} · ${s.label}">Remove</button></div></li>`;
}
function taskList(){
 const open=countOpen(),completed=tasks.length-open;
 const recent=taskView==='open'&&tasks.find(t=>t.key===lastCompleted&&t.done);
 const shown=tasks.filter(t=>taskView==='all'||t.done===(taskView==='done')).sort((a,b)=>Number(a.done)-Number(b.done)||a.due-b.due);
 const rows=`<ul class="taskRows">${shown.map(taskRow).join('')}</ul>`;
 const empty=!tasks.length?'Your follow-up list is empty.':taskView==='done'?'No completed follow-ups yet.':'No open follow-ups.';
 const w=Insights.week(trays);
 const suggestions=[...(w.repeat.length?['team-repeat']:[]),...(w.missing?['team-gaps']:[]),...(w.mainCount?['team-portion']:[]),'team-compare'].filter(k=>!tasks.some(t=>t.key===k)).slice(0,2);
 return `<div class="overview insightHead"><div><h1>Follow-ups</h1>${contextLine('Whole home')}</div>
 <button class="small" data-page="weekly">Weekly report ${icon('next',16)}</button></div>
 <p class="intro">Choose when to follow up. Mark the task done, then record the outcome under Completed. This list stays in this tab.</p>
 <div class="queues planViews" role="group" aria-label="Follow-up status">${[['open','Open',open],['done','Completed',completed],['all','All',tasks.length]].map(([key,name,n])=>`<button id="view-${key}" data-view="${key}" aria-pressed="${taskView===key}">${name} <span>${n}</span></button>`).join('')}</div>
 ${recent?`<div class="spotlight completionNote">${icon('check',18)}<div><strong>Completed</strong><span>${sourceInfo(recent.key).label}</span></div><button id="recordOutcome" class="link">Record outcome ${icon('next',16)}</button></div>`:''}
 ${shown.length?rows:`<div class="emptyPlan"><h2>${empty}</h2><button class="link" data-page="people">Review a resident ${icon('next',16)}</button></div>`}
 ${suggestions.length&&taskView!=='done'?`<section class="reportSection"><h2>Suggested this week</h2><div class="suggestions">${suggestions.map(key=>{
 const s=teamAdvice(key,w);return actionBlock(key,s.title,s)
 }).join('')}</div></section>`:''}`;
}
function refreshTaskUI(focus,text,scroll=false){
 const ok=saveSession(tasksKey,tasks);
 const y=scrollY;
 render(focus,y);
 const el=document.getElementById(focus);
 if(el&&scroll)el.scrollIntoView({block:'nearest'});
 $('#live').textContent=ok?text:text+' Changes last until reload.';
}
function handleFollowUp(el){
 const a=el.dataset;
 if(el.id==='recordOutcome'){
   const target='outcome-'+lastCompleted;
   lastCompleted=null;taskView='done';render(target,scrollY);
   document.getElementById(target)?.scrollIntoView({block:'center'});return true;
 }
 if(a.view){lastCompleted=null;taskView=a.view;render(el.id,scrollY);return true}
 if(a.find){
   taskView='all';page='tasks';render('task-'+a.find);
   $('#task-'+a.find)?.scrollIntoView({block:'center'});return true;
 }
 if(a.source){
   const s=sourceInfo(a.source);
   if(s.tray)openTray(s.tray,el.id);
   else if(s.id)openPerson(s.id,el.id);
   else {page='weekly';render('action-'+a.source);$('#action-'+a.source)?.scrollIntoView({block:'center'})}
   return true;
 }
 const key=a.add||a.done||a.remove||a.refresh;
 if(!key)return false;
 lastCompleted=null;
 const s=sourceInfo(key),task=tasks.find(t=>t.key===key);
 if(a.add&&!task){
   tasks.unshift({key,code:s.code,due:s.due,done:false,outcome:0});
   const here=page==='tasks';
   refreshTaskUI((here?'task-':'action-')+key,'Added to follow-ups. '+s.title,here);
 }else if(task){
   if(a.remove)tasks=tasks.filter(t=>t.key!==key);
   if(a.done){task.done=!task.done;task.outcome=0}
   if(a.refresh){task.code=s.code;task.done=false;task.due=s.due;task.outcome=0}
   const stays=!a.remove&&(taskView==='all'||task.done===(taskView==='done'));
   if(a.done&&task.done&&taskView==='open')lastCompleted=key;
   refreshTaskUI(lastCompleted?'recordOutcome':stays?'task-'+key:'view-'+taskView,
     a.remove?'Follow-up removed.':task.done?'Follow-up completed.':'Follow-up open.',true);
 }
 return true;
}

function csvRows(){
 const personal=page==='people',rows=personal?rowsFor(personId):trays;
 const data=[['NourishCare',personal?'Resident '+personId:'Whole home','1–7 November 2026','Synthetic lunch records','CoFID 2021'],
   ['Missing values are blank. Zero means observed none eaten.'],[]];
 if(personal){
   const s=Insights.resident(rows),a=personAdvice(personId,s);
   data.push(['Lunches complete','Scheduled','Mean protein eaten per complete lunch (g)','Mains untouched'],[s.complete,s.total,s.eaten,s.zeros],
     ['Observation',a.observation],['Next step',a.detail],[],['Main','Portions recorded','Scheduled','Mean share eaten (%)']);
   s.portions.forEach((p,i)=>data.push([dishes[i],p.seen,p.scheduled,p.average===null?null:p.average*100]));
   data.push([],['Date','Main','Main eaten (%)','Rice eaten (%)','Broccoli eaten (%)','Protein served (g)','Estimated eaten (g)','Share of protein eaten (%)','Next step']);
   rows.forEach(t=>{const m=Insights.meal(t);data.push([t.date,dishes[t.arm],...m.portions.map(f=>f===null?null:100*f),m.served,m.eaten,m.share===null?null:100*m.share,mealAdvice(t,m).detail])});
 }else{
   const w=Insights.week(rows),r=w.comparison;
   data.push(['Complete','Scheduled','Mains untouched','Mains recorded','Mean main left (g)'],[w.complete,w.total,w.zeros,w.mainCount,w.leftover],
     ['Unknown main','Unknown rice','Unknown broccoli'],w.gaps,
     ['Protein comparison',r.allowed?(r.fixed.contact?'Fragile':'Robust'):'On hold','Coverage required per main',pct(NC.threshold)],
     ['Main','Complete','Scheduled',...(r.allowed?['Mean served (g)','Mean estimated eaten (g)']:[])]);
   r.counts.forEach((c,i)=>data.push([dishes[i],c.complete,c.total,...(r.allowed?[r.groups[i].served,[r.fixed.a,r.fixed.b][i].protein[1]]:[])]));
   data.push([],['Date','Complete','Scheduled','Mains untouched','Mean served (g) per complete lunch','Mean estimated eaten (g) per complete lunch']);
   w.days.forEach(d=>data.push([d.date,d.complete,d.total,d.zeros,d.served,d.eaten]));
   data.push([],['Resident','Untouched mains (two or more)'],...w.repeat.map(p=>[p.id,p.zeros]),[],['Next steps']);
   for(const k of ['team-repeat','team-gaps','team-portion','team-compare']){
     const a=sourceInfo(k);if(a.code!=='resolved')data.push([a.title,a.detail]);
   }
 }
 data.push([],['Follow-ups','Source','When','Status','Outcome']);
 for(const task of tasks){
   const s=sourceInfo(task.key);
   if(personal&&s.id!==personId&&s.tray?.id!==personId)continue;
   data.push([s.title,s.label,times[task.due],s.code!==task.code?'Review changed source':task.done?'Completed':'Open',
     task.done&&task.outcome&&task.code===s.code?outcomes[task.outcome]:'']);
 }
 return data;
}
function downloadReport(){
 // Only controlled labels, roster codes and calculated values leave the demo.
 const cell=v=>'"'+String(typeof v==='number'?fmt(v,3):v??'').replaceAll('"','""')+'"';
 const csv=csvRows().map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
 const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
 const anchor=document.createElement('a');anchor.href=url;
 anchor.download='NourishCare-'+(page==='people'?personId:'weekly')+'-'+NC.days[0]+'.csv';
 document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
