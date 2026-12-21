const $=s=>document.querySelector(s), main=$('#main'), dialog=$('dialog');
const paths={
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 print:'M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1',
 plus:'M12 4v16M4 12h16',pause:'M9 6v12M15 6v12',
 pointer:'M4 3l6 17 3-7 7-3zM14 14l6 6',
 reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
 date:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 4h1m3 0h1m3 0h1m-9 3h1m3 0h1',
 next:'M4 12h16m-6-6 6 6-6 6',back:'M20 12H4m6-6-6 6 6 6',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.3',
 scale:'M3 7Q12 4 21 7l-2 14H5zM9 10q3-1 6 0l-1 4h-4zM12 14l1-2',
 warn:'M12 3 1.8 21h20.4zM12 9v5m0 3v.2',
 check:'m4 12 5 5L20 6',down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',
 trays:'M3 6h18v15H3zM7 3v6m10-6v6M7 14l3 3 7-6',
 book:'M3 4q5-2 9 1 4-3 9-1v16q-5-2-9 1-4-3-9-1zM12 5v16',
 chat:'M3 4h18v13H9l-6 4zM7 9h10m-10 4h6'
};
const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
$('#reset').innerHTML=icon('reset',16)+'<span>Reset demo</span>';
const dishes=['Grilled chicken','Baked cod'],short=['Chicken','Cod'],itemNames=['','Basmati rice','Broccoli'];
const fmt=(v,d=2)=>Number((v+1e-10).toFixed(d)).toString(), grams=v=>fmt(v,3)+' g',pct=v=>fmt(v*100,1)+'%';
const date=t=>Number(t.date.slice(-2))+' Nov';
const label=t=>t.id+' · '+date(t),nameOf=(t,i)=>i?itemNames[i]:dishes[t.arm];
const link=(id,txt)=>`<button class="link" id="go-${id}" data-method="${id}">${txt} ${icon('next',16)}</button>`;
const savedKey='nc-v2-trays-1';
let db=NC.read(snapshot),trays=db.trays,changes=[],historyStack=[],page='week',home=false,error=25,back=null;
let filterDate='',resident='',list=[],offset=0,gap=0,expanded=new Set(),saved='';
function remember(){
  return saveSession(savedKey,changes)
}
function apply(key,i,v){
  if(i!==-1 && trays[key].items[i]?.value===v)return;
  const undo=NC.edit(trays[key],i,v);
  historyStack.push({undo,key});changes.push([key,i,v])
}
try{for(const args of JSON.parse(sessionStorage.getItem(savedKey)||'[]'))apply(...args)}catch{}
readTasks();
function report(){
  return NC.review(home?trays:trays.filter(t=>t.id==='R01'&&NC.days.indexOf(t.date)<2),!home)
}
let queue='incomplete',day='',dish='',returnRow=null,exampleKey=null;
const weekDays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const missingItems=t=>t.items.flatMap((a,i)=>a&&a.value!==null?[]:[i?itemNames[i]:'Main']);
const untouched=t=>t.items[0].value===0;
const dayName=d=>weekDays[new Date(d+'T00:00:00Z').getUTCDay()];
const formatDay=d=>dayName(d)+' '+date({date:d});
const badge=(contact)=>`<span class="flag ${contact?'':'ok'}">${icon(contact?'warn':'check',16)}${contact?'Fragile':'Robust'}</span>`;
function dailyChart(r){
 const total=trays.length,missing=r.missing.length,done=total-missing;
 const daily=NC.days.map(date=>{
   const rows=trays.filter(t=>t.date===date),n=rows.length,c=rows.filter(NC.complete).length;
   return {date,n,c}
 });
 const max=Math.max(...daily.map(a=>a.n));
 return `<section class="daily"><div class="row"><h2>Tray records</h2><span class="total">${total} lunches</span></div>
 <div class="stats"><strong>${pct(done/total)}</strong><div class="legend"><span><i class="solid"></i>${done} complete</span><span><i class="pending"></i>${missing} to check</span></div></div>
 <div class="chart" role="group" aria-label="Daily tray counts. Choose a day to filter the tray list.">
 ${[0,.5,1].map(v=>`<div class="gridline" style="bottom:calc(34px + ${v*150}px)" aria-hidden="true"><span>${max*v}</span></div>`).join('')}
 ${daily.map(({date:d,n,c})=>`<button data-day="${d}" aria-pressed="${day===d}" aria-description="${formatDay(d)}. ${n-c} to check, ${c} complete. Filter trays.">
 <span class="stack" style="height:${150*n/max}px"><span class="pending" style="height:${100*(1-c/n)}%">${n-c>=6?n-c:''}</span><span class="finished" style="height:${100*c/n}%">${c>=6?c:''}</span></span>
 <span class="daylabel">${dayName(d)} <span>${Number(d.slice(-2))}</span></span></button>`).join('')}</div>
 <div class="chartFoot">${icon('pointer',15)}Select a day to filter the tray list.</div></section>`
}
function coverage(r){
 return `<section class="decision">
 <div class="row"><h2>Protein comparison</h2><span class="flag">${icon('pause',15)}On hold</span></div>
 <p>Each main needs ${pct(NC.threshold)} complete records before you can compare estimated protein intake.</p>
 ${r.counts.map(({complete:c,total:n},i)=>{
 const need=Math.max(0,Math.ceil(n*NC.threshold)-c);
 return `<div class="coverage"><div class="row"><b>${dishes[i]}</b><span>${c} / ${n}</span></div>
 <div class="track"><div style="width:${100*c/n}%"></div><i style="left:${100*NC.threshold}%"></i></div>
 <div class="row"><span>${pct(c/n)} complete</span><span class="${need?'need':''}">${need?need+' more needed':'Threshold met'}</span></div></div>`}).join('')}
 ${link('coverage','How coverage works')}</section>`
}
function compare(r){
 const {a,b,d,contact,tie}=r.fixed;
 return `<section class="decision ready">
 <div class="row"><h2>Protein comparison</h2>${badge(contact)}</div>
 <p>${tie?'Both groups have the same estimated intake.':`Estimated protein intake was <strong>${grams(Math.abs(d))} higher for ${d>0?'chicken':'cod'}</strong> per complete lunch.`}</p>
 <p>${contact?'Small changes in the estimated portions could change this comparison.':'The result holds across the tested range of estimates.'}</p>
 <div class="advice">${icon(contact?'scale':'chat',23)}<div><b>Next step</b>${contact?'Weigh a few portions and leftovers next week.':'Ask residents about taste and how the meals were cooked.'}</div></div>
 ${link('analysis','View sensitivity analysis')}</section>`
}
function trayList(){
 const subset=trays.filter(t=>(!day||t.date===day)&&(dish===''||t.arm===Number(dish)));
 const queues=[['incomplete','Incomplete',subset.filter(t=>!NC.complete(t))],['uneaten','Main uneaten',subset.filter(untouched)],['all','All trays',subset]];
 const rows=queues.find(q=>q[0]===queue)[2],size=8;
 gap=Math.min(gap,Math.max(0,Math.floor((rows.length-1)/size)*size));
 return `<div class="reviewHead"><h2 id="review" tabindex="-1">Tray review</h2>
 <div class="filters"><select id="day" aria-label="Filter by date"><option value="">All dates</option>${NC.days.map(d=>`<option value="${d}" ${d===day?'selected':''}>${formatDay(d)}</option>`).join('')}</select>
 <select id="dish" aria-label="Filter by main"><option value="">All mains</option>${dishes.map((m,i)=>`<option value="${i}" ${dish===String(i)?'selected':''}>${m}</option>`).join('')}</select>
 ${day||dish?`<button id="clear" class="link">Clear filters</button>`:''}</div></div>
 <div class="queues" role="group" aria-label="Choose tray list">${queues.map(([id,name,l])=>`<button id="q-${id}" data-queue="${id}" aria-pressed="${id===queue}">${name} <span>${l.length}</span></button>`).join('')}</div>
 <p class="hint">${queue==='uneaten'?'Only trays with 0% of the main recorded as eaten. An unknown portion stays off this list.':queue==='all'?'All scheduled lunches, including incomplete records.':'Check against existing observations. If you’re unsure, leave the entry blank.'}</p>
 ${rows.length?`<table class="reviewTable"><caption class="sr">Lunch trays for review</caption>
 <thead><tr><th>Resident</th><th>Date</th><th>Main course</th><th>Main eaten</th><th>Missing items</th><th><span class="sr">Action</span></th></tr></thead>
 <tbody>${rows.slice(gap,gap+size).map(t=>{
 const missing=missingItems(t),value=t.items[0].value;
 return `<tr><th scope="row"><button class="residentLink" data-person="${t.id}" id="who-${t.key}" aria-label="${t.id} resident report">${t.id}</button></th><td>${formatDay(t.date)}</td><td>${dishes[t.arm]}</td><td>${value===null?'Not recorded':pct(value)+'<span class="eatenSuffix"> eaten</span>'}</td><td class="missing ${missing.length?'':'clear'}">${missing.length?`<span>Missing </span>${missing.join(', ')}`:'Complete'}</td><td><button class="link" data-tray="${t.key}" id="gap${t.key}" aria-label="Review ${label(t)}">Review ${icon('next',16)}</button></td></tr>`
 }).join('')}</tbody></table>${pager(gap,size,rows.length)}`:'<p class="empty">No matching trays. Choose another list or change the filters.</p>'}`
}
function week(){
 const r=NC.review(trays);
 const example=trays.find(t=>t.items[0].value===null&&t.items.slice(1).every(i=>i&&i.value!==null));
 return `<div class="overview"><div><h1>Weekly lunch overview</h1><div class="context">${icon('date',17)}1–7 Nov 2026 <span>Whole home</span> <span>${new Set(trays.map(t=>t.id)).size} residents</span></div></div>
 <div class="overviewActions">${example?`<button class="small" id="tryExample" data-try="${example.key}">${icon('book',17)}Try a sample tray</button>`:''}<button class="primary" data-page="log" id="add">${icon('plus')}Log trays</button></div></div>
 <div class="dashboard">${dailyChart(r)}${r.allowed?compare(r):coverage(r)}</div>
 ${r.allowed?`<div class="weekBars">${bars(r,true)}</div>`:''}
 <div class="spotlight">${icon('chat',20)}<div><strong>Shift handover</strong> <span>${handoverText()}</span></div><button class="link" id="seeHandover" data-page="weekly">View report ${icon('next',16)}</button></div>
 <section id="inbox">${trayList()}</section>`
}
function handoverText(){
 const n=Insights.week(trays).repeat.length;
 return n?plural(n,'resident')+' left a main untouched at least twice this week.':'No resident left a main untouched more than once this week.'
}
function updateQueue(focus,scroll=false){
 const old=scrollY;
 $('#inbox').innerHTML=trayList();
 document.querySelectorAll('[data-day]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.day===day));
 const el=document.getElementById(focus)||$('#review');
 el.focus({preventScroll:true});
 if(scroll){
   $('#inbox').scrollIntoView({block:'start'});
   el.scrollIntoView({block:'nearest'});
 }
 else scrollTo(0,old);
 $('#live').textContent=$('[data-queue][aria-pressed=true]').innerText
}
function bars(r,weekly=home){
 const groups=[r.fixed.a,r.fixed.b],max=Math.ceil(Math.max(...groups.map(g=>g.served))/10)*10;
 return `<section class="bars"><div class="row"><h2>Lunch protein</h2>${page==='week'?link('protein','View calculations'):'<button class="link" data-jump="protein">Tray calculations '+icon('down',16)+'</button>'}</div>
 <div class="legend"><span><i class="outline"></i>Served</span><span><i class="solid"></i>Estimated intake</span>${weekly?'Per complete tray':''}</div>
 ${groups.map((g,i)=>`<div class="barGroup"><div class="row"><b>${dishes[i]}</b><span>${weekly?g.complete+' trays':date(g.set[0])}</span></div>
 ${[g.served,g.protein[1]].map((v,j)=>`<div class="barLine"><div><i class="${j?'solid':'outline'}" style="width:${v/max*100}%"></i></div><span><span class="sr">${j?'Estimated':'Served'} </span>${grams(v)}</span></div>`).join('')}</div>`).join('')}
 <div class="ticks">${[0,1,2,3,4].map(i=>`<span>${max*i/4}${i===4?' g':''}</span>`).join('')}</div></section>`
}
function analysis(r){
 if(!r.allowed)return `<section class="blocked" id="analysis" tabindex="-1"><h2>Comparison on hold</h2>
 <p>${home?'Both mains need at least '+pct(NC.threshold)+' complete records. The weekly comparison and sensitivity map are unavailable.':'Both lunches must be complete to compare R01’s intake.'}</p>
 ${home?'<button class="link" data-example>Explore the R01 example '+icon('next')+'</button>':r.missing.map(t=>`<button class="link" data-tray="${t.key}">Review ${label(t)} ${icon('next')}</button>`).join('')}</section>`;
 const {d,contact,tie,reverse}=r.fixed;
 return `<div class="spread analysis" id="analysis" tabindex="-1"><div class="story">
 <div class="assessment">${badge(contact)}Fixed assessment at ±25 points</div>
 <h2>${tie?'The estimated intakes are equal.':contact&&!reverse?'A tie is possible at the limit.':contact?'The ranking could change.':'The ranking holds across the tested range.'}</h2>
 <p class="lead">${home?'We compare complete trays in each group.':'This example covers two lunches for R01 only.'} ${tie?'':`Estimated intake was <strong>${grams(Math.abs(d))} higher for ${d>0?'chicken':'cod'}</strong>.`}</p>
 ${bars(r)}
 <p class="mapHelp">The dot marks the recorded portions. Move the slider to see whether the shaded range reaches or crosses the equal intake line.</p>
 </div><section class="panel map">
 <div class="row"><h2>Sensitivity map</h2><button class="link" data-jump="boundary">How to read it ${icon('down',16)}</button></div>
 <div id="plot"></div>
 <div class="legend mapkey"><span><i class="point"></i>Recorded</span><span><i class="hatch"></i>Possible range</span><span><i class="line"></i>Equal intake</span></div>
 <div class="controls"><div class="row"><label for="bound">Estimation error</label><output for="bound" id="read"></output></div>
 <div class="slider"><input id="bound" type="range" min="0" max="25" step="1" value="${error}" aria-describedby="result"><div class="presets">${[0,17,18,25].map(v=>`<button data-error="${v}" aria-label="${v} percentage points">${v}</button>`).join('')}</div></div>
 <div id="result" aria-live="polite"></div></div></section></div>`
}
let plotReport;
function plot(){
 const r=plotReport,{a,b,d,tie,reverse,contact}=NC.scenario(r.groups,error/100);
 const [xl,x,xh]=a.fractions,[yl,y,yh]=b.fractions;
 const X=f=>68+340*f,Y=f=>354-340*f,L=f=>(a.main*f+a.side-b.side)/b.main;
 const start=NC.clip((b.side-a.side)/a.main),end=NC.clip((b.main+b.side-a.side)/a.main);
 const coords=(u,v)=>X(u)+','+Y(v),ticks=[0,.25,.5,.75,1];
 // A local projection of the actual extreme corner. Show only when the
 // boundary is hard to distinguish at normal scale and the inset fits.
 function inset(){
   if(!error||tie)return '';
   const cx=X(d<0?xh:xl),cy=Y(d<0?yl:yh),m=a.main/b.main;
   const delta=Y(L(d<0?xh:xl))-cy;
   if(Math.abs(delta)>7||cx<78||cx>398||cy<24||cy>344)return '';
   const possible=[[342,152],[134,212],[328,222],[146,132]];
   const pos=possible.find(([u,v])=>Math.hypot(u-cx,v-cy)>96 &&
     (u+56<X(xl)||u-56>X(xh)||v+64<Y(yh)||v-64>Y(yl))&&
     Math.abs(Y(L((u-68)/340))-v)>54*Math.hypot(1,m)&&
     (Math.abs(u-X(x))>172||Math.abs(v-Y(y))>88));
   if(!pos)return '';
   const [u,v]=pos,corner=d<0?'M-55 0H0V-55H-55Z':'M55 0H0V55H55Z';
   const left=delta*10+56*m,right=delta*10-56*m;
   return `<g aria-hidden="true"><path d="M${cx} ${cy}L${u} ${v}" stroke="var(--muted)" stroke-dasharray="3 3"/>
   <circle cx="${cx}" cy="${cy}" r="8" fill="none" stroke="var(--muted)"/>
   <g transform="translate(${u} ${v})">
    <clipPath id="lens"><circle r="49"/></clipPath>
    <g clip-path="url(#lens)"><rect x="-54" y="-54" width="108" height="108" fill="var(--hold-bg)"/>
    <path d="M-56 -150H56V${right}L-56 ${left}Z" fill="var(--mint)"/>
    <path d="${corner}" fill="var(--hatch)" opacity=".2"/><path d="${corner}" fill="url(#stripe)" stroke="var(--hold)" stroke-width="2"/>
    <path d="M-56 ${left}L56 ${right}" stroke="var(--ink)" stroke-width="2.5"/></g>
    <circle r="50" fill="none" stroke="var(--card)" stroke-width="5"/><circle r="52" stroke="var(--muted)" fill="none"/>
    <text y="70" style="font-weight:650">10× detail</text>
   </g></g>`
 }
 const description=`Recorded chicken ${pct(x)}, cod ${pct(y)}. Chicken range ${pct(xl)} to ${pct(xh)}, cod ${pct(yl)} to ${pct(yh)}. The diagonal separates the two higher-intake regions.`;
 const marker=x>.55?-1:1,py=Y(y)+(y>.88?32:y<.12?-32:0);
 const tag=pct(x)+' · '+pct(y);
 const w=tag.length*8+11;
 $('#plot').innerHTML=`<svg viewBox="0 0 435 410" aria-label="${description}" role="img">
 <defs><pattern id="stripe" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M-1 1L1 -1M0 8L8 0M7 9L9 7" stroke="var(--hold)" stroke-opacity=".42" stroke-width="1.3"/></pattern></defs>
 <rect x="68" y="14" width="340" height="340" fill="var(--hold-bg)"/>
 <polygon points="68,14 ${coords(end,1)} ${coords(end,NC.clip(L(end)))} ${coords(start,NC.clip(L(start)))} 68,354" fill="var(--mint)"/>
 ${ticks.map(t=>`<path d="M68 ${Y(t)}h340M${X(t)} 14v340" stroke="var(--green)" opacity=".17" stroke-dasharray="${t===0||t===1?'0':'3 4'}"/>
 <text x="${X(t)}" y="376">${100*t}%</text><text style="text-anchor:end" x="59" y="${Y(t)+5}">${100*t}%</text>`).join('')}
 <path d="M68 14V354H408" fill="none" stroke="var(--muted)"/>
 <text class="axis" x="238" y="403">Chicken eaten</text><text class="axis" transform="translate(14 184) rotate(-90)">Cod eaten</text>
 <rect x="${X(xl)}" y="${Y(yh)}" width="${340*(xh-xl)}" height="${340*(yh-yl)}" fill="var(--hatch)" opacity=".2"/>
 <rect x="${X(xl)}" y="${Y(yh)}" width="${340*(xh-xl)}" height="${340*(yh-yl)}" fill="url(#stripe)" stroke="var(--hold)" stroke-width="1.8"/>
 <path d="M${coords(start,NC.clip(L(start)))}L${coords(end,NC.clip(L(end)))}" stroke="var(--ink)" stroke-width="2.4"/>
 <path d="M68 ${Y(y)}H${X(x)}V354" stroke="var(--green)" stroke-dasharray="4 4" opacity=".8" fill="none"/>
 ${region(.18,.91,'Cod',x,y)}${region(.79,.16,'Chicken',x,y)}
 <circle cx="${X(x)}" cy="${Y(y)}" r="12" fill="var(--green)" opacity=".2"/><circle cx="${X(x)}" cy="${Y(y)}" r="7" stroke="white" stroke-width="2.5" fill="var(--deep)"/>
 <g transform="translate(${X(x)+marker*(11+w/2)} ${py})"><rect x="${-w/2}" y="-14" width="${w}" height="28" rx="5" fill="var(--ink)"/><text style="fill:white;font-weight:600" y="5">${tag}</text></g>
 ${inset()}</svg>`;
 $('#read').textContent='±'+error+' percentage points';
 $('#bound').setAttribute('aria-valuetext',$('#read').textContent);
 $('#bound').style.setProperty('--value',error*4+'%');
 document.querySelectorAll('[data-error]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.error===error));
 const edge=d>0?[a.protein[0],b.protein[2]]:[a.protein[2],b.protein[0]];
 if($('#scenarioText'))$('#scenarioText').textContent='At ±'+error+' points, opposing changes give '+grams(edge[0])+' for chicken and '+grams(edge[1])+' for cod.';
 const result=tie||contact&&!reverse?'A tie is possible':reverse?'Reversal possible':'No reversal';
 const detail=tie?'The recorded estimates are equal.':r.first===null?'The ranges cannot meet.':'First tie at ±'+fmt(r.first*100,2)+' points.';
 $('#result').innerHTML=`<strong class="${!contact?'safe':''}">${result}.</strong> ${detail}<small>${error?'Opposing extremes':'Recorded intake'} · Chicken ${grams(edge[0])} · Cod ${grams(edge[1])}</small><span class="sr">${description}</span>`;
}
function region(u,v,txt,x,y){
 const side=txt==='Cod';
 if(Math.abs(y-v)<.14&&Math.abs(x-u)<.46)v+=side?-.25:.23;
 return `<text class="region" x="${68+340*u}" y="${354-340*v}" style="fill:${side?'var(--deep)':'var(--hold)'}">${txt} higher</text>`
}
function pager(from,size,len){
 return len<=size?'':`<div class="row pager"><button class="small" data-step="${-size}" ${!from?'disabled':''}>${icon('back')} Previous</button>${from+1}–${Math.min(len,from+size)} of ${len}<button class="small" data-step="${size}" ${from+size>=len?'disabled':''}>Next ${icon('next')}</button></div>`
}
function sortList(){
 list=trays.filter(t=>(!resident||resident===t.id)&&(!filterDate||filterDate===t.date)).sort((a,b)=>Number(NC.complete(a))-Number(NC.complete(b)));
 offset=0
}
function item(t,i){
 const a=t.items[i],name=nameOf(t,i);
 if(!a)return '<p>'+name+' is missing from the source. Check the original tray.</p>';
 return `<div class="item"><div class="row"><b id="label${t.key}-${i}">${name} <small>${a.grams} g</small></b>
 <button class="unknown" id="unknown${t.key}-${i}" aria-label="${a.value===null?'Not recorded':'Clear entry'} · ${name}" aria-pressed="${a.value===null}" data-field="${i}" data-v="">${a.value===null?'Not recorded':'Clear entry'}</button></div>
 <div class="choices" role="group" aria-labelledby="label${t.key}-${i}">${[0,25,50,75,100].map(v=>`<button id="pick${t.key}-${i}-${v}" aria-label="${v}% eaten" data-field="${i}" data-v="${v/100}" aria-pressed="${a.value===v/100}">${v}%</button>`).join('')}</div></div>`
}
function card(t){
 const done=NC.complete(t),open=expanded.has(t.key),blank=t.items.every(i=>i&&i.value===null);
 return `<article data-key="${t.key}" id="tray${t.key}" aria-label="${label(t)} lunch"><div class="row"><h2>${t.id} <span>· ${date(t)}</span></h2>
 <span class="status ${done?'done':''}">${done?icon('check',16)+'Complete':'Incomplete'}</span></div>
 ${item(t,0)}
 <button class="sides" id="sides${t.key}" aria-expanded="${open}" aria-controls="sideBox${t.key}" data-expand>${icon(open?'up':'down',16)}Side dishes <span>${t.items.slice(1).filter(i=>i&&i.value!==null).length}/2 recorded</span></button>
 <div id="sideBox${t.key}" ${open?'':'hidden'}>${open?item(t,1)+item(t,2):''}</div>
 ${done?'':`<button class="fill" data-field="-1" id="fill${t.key}">${icon('check')}${blank?'All eaten':'Mark remaining as eaten'}</button>`}
 ${list.length===1?'':highlightKey===t.key?mealSummary(t,true):
 `<div class="row miniLinks"><button class="link" id="showMeal${t.key}" data-detail="${t.key}">${done?'Meal summary':'View tray'} ${icon('next',15)}</button>${personButton(t.id,t.id+' report')}</div>`}</article>`
}
function logging(){
 if(!list.length)sortList();
 const sample=list.length===1&&list[0].key===exampleKey?list[0]:null;
 const options=(arr,selected,dt=false)=>arr.map(x=>`<option value="${x}" ${selected===x?'selected':''}>${dt?date({date:x}):x}</option>`).join('');
 return `<div class="logtitle"><div><h1>Log trays</h1><p>Record the share eaten at lunch. Leave it unrecorded if you’re unsure.</p></div>
 <button id="report" class="link">${icon('back')} Back to ${reportLabel(returnRow?.page||'week')}</button></div>
 <div class="tools"><label>Date<select id="date"><option value="">All dates</option>${options(NC.days,filterDate,true)}</select></label>
 <label>Resident<select id="resident"><option value="">All residents</option>${options(NC.ids,resident)}</select></label>
 <div class="save"><span>${saved||'Session only'}</span><button id="undo" class="small" ${historyStack.length?'':'disabled'}>${icon('reset',16)}Undo</button></div></div>
 ${sample?`<div class="walkthrough"><strong>Sample tray · ${sample.id}</strong><span>${NC.complete(sample)?'Read the meal summary. Add a follow-up or open the resident report to see the whole week.':'Imagine half of the '+short[sample.arm].toLowerCase()+' was left. Choose 50% eaten to see the meal summary.'}</span><button class="link" id="dismissTip">Dismiss</button></div>`:''}
 <div class="row listTitle"><b>${list.length} ${list.length===1?'lunch':'lunches'} · ${list.filter(t=>!NC.complete(t)).length} incomplete</b>${link('record','Recording guide')}</div>
 <div class="traygrid ${list.length===1?'focusedTray':''}">${list.slice(offset,offset+6).map(card).join('')}${list.length===1?mealSummary(list[0]):''}</div>${pager(offset,6,list.length)}`
}
function method(){
 const r=report(),full=r.allowed,fixed=r.fixed;
 plotReport=r;
 return `<div class="methodTop"><button id="return" class="link">${icon('back')} Back to ${reportLabel(back?.page||'week')}</button></div>
 <div class="methodHeader"><h1>How it’s calculated</h1><div class="scope" role="group" aria-label="Calculation scope">
 <button id="home" aria-pressed="${home}">Whole home<span>1–7 Nov</span></button>
 <button id="example" aria-pressed="${!home}">Worked example<span>R01 · 1–2 Nov</span></button></div></div>
 ${analysis(r)}
 <div class="method">
 <section><h2 tabindex="-1" id="record">Recording a lunch</h2>
 <p>Select the percentage eaten for each item. If a quarter is left, record 75%. Zero means none was eaten. “Not recorded” means unknown. Clear entry returns an item to that state. All eaten fills a blank tray. Mark remaining as eaten fills only unknown items. Use these shortcuts only when observed.</p>
 <p>Edits stay in this tab for this session. Undo reverses the latest action, including all items changed together. Reset demo restores the source.</p></section>
 <section><h2 tabindex="-1" id="coverage">Which trays count?</h2><p>One known main, rice and broccoli must all have recorded fractions. The weekly denominator includes every scheduled lunch for that main. Both unrounded rates must reach 70%, a prototype rule. The worked example needs both trays complete.</p>
 ${r.counts.map(({complete:c,total:n},i)=>`<div class="row equation">${dishes[i]}<b>${c} ÷ ${n} = ${pct(c/n)}</b></div>`).join('')}
 <p>${full?'These records meet the rule. Each complete lunch has equal weight. Weekly groups need not include the same residents.':'Comparison withheld. Check existing observations for missing entries.'}</p></section>
 <section><h2 tabindex="-1" id="protein">Protein per lunch</h2><p>Match the food code and preparation to CoFID 2021, sheet 1.3 Proximates. We use cooked edible weights. The map uses the fixed portions below.</p>
 <div class="formula">Served protein (g) = edible weight (g) × protein per 100 g ÷ 100<br>Estimated intake (g) = served protein × fraction eaten</div>
 ${[...NC.mains,...NC.sides].map((c,i)=>{
 const a=db.food.get(c),g=NC.weights[Math.max(i-1,0)];
 return `<div class="food"><small>${c}</small> ${a.name}<b>${g} × ${a.p} ÷ 100 = ${grams(a.p*g/100)}</b></div>`}).join('')}
 ${full?[fixed.a,fixed.b].map((g,i)=>`<h3>${dishes[i]} · ${home?g.complete+' complete trays':date(g.set[0])}</h3>
 <p>${grams(g.served)} served per lunch. Estimated mean intake is ${grams(g.main)} × ${pct(g.fractions[1])} + ${grams(g.side)} from sides ≈ <b>${grams(g.protein[1])}</b>.</p>
 <details ${home?'':'open'}><summary>Tray calculations · ${short[i]}</summary>${g.set.map(t=>`<p><b>${label(t)}</b><br>${t.items.map((a,j)=>nameOf(t,j)+' · '+grams(a.protein)+' × '+pct(a.value)+' = '+grams(a.value*a.protein)).join('<br>')}</p>`).join('')}</details>`).join(''):''}</section>
 <section><h2 tabindex="-1" id="boundary">Reading the sensitivity map</h2>
 <p>The dot marks the recorded shares eaten, with chicken on the horizontal axis and cod on the vertical axis. For groups these are means. The shaded rectangle shows possible estimates. Each side of the line names the lunch with higher estimated protein intake. Touching the line allows a tie. Crossing it allows either lunch to lead.</p>
 <p>Let x and y be the shares of chicken and cod eaten, from 0 to 1. Sx and Sy are the mean grams of protein eaten from the sides in each group.</p>
 <div class="formula">D = ${db.food.get(NC.mains[0]).p}x + Sx − ${db.food.get(NC.mains[1]).p}y − Sy<br>Equal intake at D = 0</div>
 <p>For an error bound e, limit each main fraction f to a range from max(0, f − e) to min(1, f + e), then average the endpoints. The lowest D pairs low chicken with high cod. The highest pairs high chicken with low cod. We treat differences within 10⁻⁹ g of zero as ties.</p>
 <p>The fixed ±25 percentage point test is a design assumption. If zero lies within the range, including either endpoint, the comparison is Fragile. Otherwise it is Robust under these assumptions. The slider changes only the exploratory range. This is neither a measured error rate nor a confidence interval.</p>
 ${full?`<h3>Current comparison</h3><div class="formula">D ≈ ${grams(fixed.a.protein[1])} − ${grams(fixed.b.protein[1])} ≈ ${grams(fixed.d)}<br>${[fixed.a,fixed.b].map((g,i)=>short[i]+' at ±25 points · '+grams(g.protein[0])+' to '+grams(g.protein[2])).join('<br>')}</div>
 <p>${fixed.tie?'A tie is possible at zero error.':r.first===null?'A tie is unreachable.':'The first possible tie is at about ±'+fmt(r.first*100,2)+' percentage points.'} We halve the search interval from 0 to 1 repeatedly to find the first contact. When no portion hits a limit before contact, the same bound in percentage points is 100 × |D| ÷ (${fixed.a.main} + ${fixed.b.main}), with the two estimates moving in opposite directions.</p>
 <p id="scenarioText"></p>`:''}
 <p>All comparisons use unrounded values. Displayed values may be rounded.</p></section>
 <section><h2 id="insights" tabindex="-1">Reading the reports</h2>
 <p>Protein eaten as a percentage is the estimated grams eaten divided by the grams served on that tray. A complete tray needs all three observations. Meal suggestions reflect the portions left, including differences between the main and sides.</p>
 <p>A resident’s main averages include every observed main, even if a side is unknown. We call out a difference only with at least two observations of each dish. Two or more untouched mains take priority as a discussion prompt. They do not establish a preference or a health risk.</p>
 <p>The weekly report pools complete lunches by day. The mean amount of main left uses all recorded mains, including 0%. For each, multiply the served weight by the fraction left, then average. The report never fills a gap with a zero.</p>
 <p>Follow-ups are manual reminders in this tab. No one is notified. If an edit changes a suggestion, open Follow-ups to review it. Downloaded reports contain the current simulated records.</p></section>
 <section><h2>Limits and sources</h2><ul><li>Side dish estimates stay fixed while main portions vary.</li><li>Missing entries may be systematically different, even above the coverage threshold.</li><li>Synthetic trays cannot demonstrate health outcomes. This prototype supports discussion only.</li></ul>
 <p>UK Composition of Foods Integrated Dataset (CoFID) 2021. Contains public sector information licensed under the Open Government Licence v3.0.</p>
 <p class="urls">www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid<br>www.nationalarchives.gov.uk/doc/open-government-licence/version/3/</p></section>
 <button class="link" id="endBack">${icon('back')} Back to ${reportLabel(back?.page||'week')}</button></div>`
}
function openPerson(id,focus){
 if(page!=='people')personBack={page,focus,y:scrollY};
 personId=id;page='people';render()
}
function openTray(t,focus){
 exampleKey=focus==='tryExample'?t.key:null;
 if(page==='log')returnRow={focus,page,y:scrollY,filterDate,resident,list,offset,prev:returnRow};
 else returnRow={focus,page,y:scrollY};
 filterDate=t.date;resident=t.id;personId=t.id;expanded.add(t.key);
 sortList();page='log';render('unknown'+t.key+'-'+Math.max(0,t.items.findIndex(i=>!i||i.value===null)))
}
function render(focus='',position=null){
 if(page!=='tasks')lastCompleted=null;
 $('#openCount').textContent=countOpen();
 $('#openCount').classList.toggle('busy',!!countOpen());
 $('#nav-tasks').setAttribute('aria-label','Follow-ups, '+countOpen()+' open');
 main.dataset.screen=page;
 document.querySelectorAll('nav button').forEach(el=>{
   if(el.dataset.page===page){el.setAttribute('aria-current','page');document.title='NourishCare · '+(page==='tasks'?'Follow-ups':el.textContent)}
   else el.removeAttribute('aria-current')
 });
 main.innerHTML=({week,log:logging,method,people,weekly,tasks:taskList})[page]();
 if($('#plot'))plot()
 const el=document.getElementById(focus)||main;
 el.focus({preventScroll:true});
 if(position!==null)scrollTo(0,position);
 else if(focus&&page==='method')el.scrollIntoView({block:'start'});
 else scrollTo(0,0)
}
function edited(text,focus){
 const pos=scrollY;
 if(!remember()&&text.startsWith('Saved'))text='Saved until reload';
 saved=text;render(focus,pos);
 document.activeElement.scrollIntoView({block:'nearest'});
 $('#live').textContent='';
 requestAnimationFrame(()=>$('#live').textContent=text)
}
function openMethod(el,id){
 if(page!=='method')back={page,focus:el.id,y:scrollY};
 if(page!=='method')home=!!id||NC.review(trays).allowed;
 page='method';render(id)
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button');if(!el)return;
 const a=el.dataset,id=el.id;
 if(id==='reset'){dialog.showModal();return}
 if('day'in a){day=day===a.day?'':a.day;gap=0;updateQueue('review',true);return}
 if(a.queue){queue=a.queue;gap=0;updateQueue(id);return}
 if(id==='clear'){day=dish='';gap=0;updateQueue('day');return}
 if(a.jump){const target=document.getElementById(a.jump);target.focus({preventScroll:true});target.scrollIntoView();return}
 if('example'in a){home=false;render('example',0);return}
 if(handleFollowUp(el))return;
 if(a.try){openTray(trays[+a.try],id);return}
 if(id==='dismissTip'){exampleKey=null;render('unknown'+list[0].key+'-0',scrollY);return}
 if(a.person){openPerson(a.person,id);return}
 if(a.move){
   personId=NC.ids[NC.ids.indexOf(personId)+Number(a.move)]||personId;
   render(personId===NC.ids[0]||personId===NC.ids[NC.ids.length-1]?'personId':id,scrollY);
   $('#live').textContent='Resident '+personId;return
 }
 if(id==='peopleReturn'){
   const prev=personBack;page=prev.page;personBack=null;render(prev.focus,prev.y);return
 }
 if(id==='reviewGaps'){queue='incomplete';day=dish='';gap=0;page='week';render();updateQueue('review',true);return}
 if(id==='csv'){downloadReport();return}
 if(id==='print'){window.print();return}
 if('detail'in a){openTray(trays[+a.detail],id);return}
 if(a.page){
   if(a.page==='method'){openMethod(el,'');return}
   if(a.page==='people')personBack=null;
   if(a.page==='tasks')taskView='open';
   returnRow=null;page=a.page;if(page==='log'){resident=filterDate='';highlightKey=exampleKey=null;sortList()}
   render();return
 }
 if(id==='return'||id==='endBack'){page=back?.page||'week';render(back?.focus,back?.y||0);return}
 if(a.method){openMethod(el,a.method);return}
 if(id==='home'||id==='example'){home=id==='home';render(id,scrollY);return}
 if(id==='report'){
   if(returnRow?.focus==='tryExample'){returnRow=null;page='week';render('tryExample');return}
   if(returnRow?.page==='method'){page='method';home=false;render('example',0)}
   else if(['people','tasks'].includes(returnRow?.page)){page=returnRow.page;render(returnRow.focus,returnRow.y)}
   else if(returnRow?.page==='log'){
     const prev=returnRow;({filterDate,resident,list,offset}=prev);returnRow=prev.prev;
     render(prev.focus,prev.y);return
   }
   else{page='week';render();if(returnRow)updateQueue(returnRow.focus,true)}
   returnRow=null;return
 }
 if('error'in a){error=+a.error;$('#bound').value=error;plot();return}
 if('step'in a){if(page==='log')offset+=+a.step;else {gap+=+a.step;updateQueue('review',true);return}render();return}
 if('tray'in a){
   openTray(trays[+a.tray],id);return
 }
 if(id==='undo'&&historyStack.length){
   const last=historyStack.pop();last.undo();changes.pop();highlightKey=null;
   if(!list.slice(offset,offset+6).includes(trays[last.key])){
     filterDate=trays[last.key].date;resident=trays[last.key].id;sortList()
   }
   expanded.add(last.key);edited('Undone · '+label(trays[last.key]),historyStack.length?'undo':'sides'+last.key);return
 }
 const card=el.closest('article');if(!card)return;
 const k=+card.dataset.key;
 if('expand'in a){expanded.has(k)?expanded.delete(k):expanded.add(k);render(id,scrollY);return}
 if('field'in a){
   apply(k,+a.field,a.v===''||a.v===undefined?null:+a.v);
   highlightKey=k;personId=trays[k].id;
   edited('Saved for this session',+a.field===-1?'sides'+k:id);
   const result=$('#summary'+k),m=Insights.meal(trays[k]);
   if(result&&m.eaten!==null){
     const message=weight(m.eaten)+' protein eaten. '+mealAdvice(trays[k],m).detail;
     requestAnimationFrame(()=>{
       $('#live').textContent=saved+'. '+message;
       const action=result.querySelector('.resultLinks');
       if(action&&action.getBoundingClientRect().bottom>innerHeight-10){
         const y=Math.min(action.getBoundingClientRect().bottom-innerHeight+14,
           Math.max(0,result.getBoundingClientRect().top-16));
         if(y>0)scrollBy(0,y);
       }
     });
   }
 }
});
main.addEventListener('input',e=>{if(e.target.id==='bound'){error=+e.target.value;plot()}});
main.addEventListener('change',e=>{
 if(e.target.tagName!=='SELECT')return;
 if(e.target.id==='personId'){personId=e.target.value;render('personId',scrollY);$('#live').textContent='Resident '+personId;return}
 if(e.target.dataset.outcome){
   const task=tasks.find(t=>t.key===e.target.dataset.outcome);task.outcome=+e.target.value;
   refreshTaskUI(e.target.id,task.outcome?'Outcome recorded.':'Outcome cleared.',true);return
 }
 if(e.target.dataset.when){
   const t=tasks.find(v=>v.key===e.target.dataset.when);t.due=+e.target.value;
   refreshTaskUI(e.target.id,'Follow-up moved to '+times[t.due],true);return
 }
 if(page==='week'){day=$('#day').value;dish=$('#dish').value;gap=0;updateQueue(e.target.id);return}
 filterDate=$('#date').value;resident=$('#resident').value;highlightKey=exampleKey=null;if(resident)personId=resident;sortList();render(e.target.id,scrollY)
});
dialog.addEventListener('close',()=>{
 if(dialog.returnValue!=='reset')return;
 dialog.returnValue='';db=NC.read(snapshot);trays=db.trays;changes=[];historyStack=[];remember();list=[];expanded.clear();
 tasks=[];saveSession(tasksKey,tasks);taskView='open';personId='R02';personBack=null;highlightKey=exampleKey=null;
 home=false;page='week';back=null;queue='incomplete';returnRow=null;day=dish='';gap=offset=0;error=25;saved=filterDate=resident='';render();$('#live').textContent='Demo reset'
});
document.querySelectorAll('nav button').forEach(el=>el.id='nav-'+el.dataset.page);
render();
// A shareable demonstration starts on a real gap, without writing an observation.
function sampleFromLink(){
 if(location.hash==='#sample'&&$('#tryExample'))$('#tryExample').click();
}
window.addEventListener('hashchange',sampleFromLink);
sampleFromLink();
