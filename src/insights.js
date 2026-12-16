'use strict';
// Descriptive summaries. All comparison decisions stay inside the original engine.
const Insights = ((engine) => {
  const sum = xs => xs.reduce((a,b)=>a+b,0);
  const mean = xs => xs.length ? sum(xs)/xs.length : null;
  const known = item => item != null && item.value !== null;
  const zero = t => t.items[0].value === 0;

  function meal(t) {
    const portions = t.items.map(i => known(i) ? i.value : null);
    const missing = portions.flatMap((v,i) => v===null ? [i] : []);
    const served = t.items.every(Boolean) ? sum(t.items.map(i=>i.protein)) : null;
    const eaten = engine.complete(t) ? sum(t.items.map(i=>i.protein*i.value)) : null;
    const share = eaten===null || !served ? null : eaten/served;
    const [main,rice,veg]=portions;
    const kind = missing.length ? 'check' : main===0 ? 'untouched' :
      main<1 ? 'partial' : rice<1 || veg<1 ? 'sides' : 'all';
    return {portions,missing,served,eaten,share,kind};
  }

  function totals(rows) {
    const complete = rows.filter(engine.complete).map(meal);
    return {
      total:rows.length, complete:complete.length, missing:rows.length-complete.length,
      zeros:rows.filter(zero).length,
      mainCount:rows.filter(t=>known(t.items[0])).length,
      served:mean(complete.map(m=>m.served)), eaten:mean(complete.map(m=>m.eaten))
    };
  }

  // Portion observations are valid even if another item on the tray is unknown.
  // Keep these distinct from complete-tray protein estimates.
  function resident(rows) {
    const total = totals(rows);
    const portions = engine.mains.map((_,arm) => {
      const trays = rows.filter(t=>t.arm===arm);
      const obs = trays.filter(t=>known(t.items[0])).map(t=>t.items[0].value);
      return {seen:obs.length,scheduled:trays.length,average:mean(obs)};
    });
    const [a,b]=portions;
    const different = a.seen>=2 && b.seen>=2 && Math.abs(a.average-b.average)>1e-9;
    const kind=total.zeros>=2 ? 'repeat' : different ? (a.average<b.average?'chicken':'cod') :
      total.zeros ? 'single' : total.missing ? 'gaps' : 'routine';
    return {...total,portions,kind};
  }

  function week(rows) {
    const summary=totals(rows);
    const byResident=new Map();
    for(const t of rows){
      if(!byResident.has(t.id))byResident.set(t.id,[]);
      byResident.get(t.id).push(t);
    }
    const repeat=[...byResident].map(([id,ts])=>({id,zeros:ts.filter(zero).length}))
      .filter(p=>p.zeros>=2).sort((a,b)=>b.zeros-a.zeros||a.id.localeCompare(b.id));
    const days=engine.days.map(date=>({date,...totals(rows.filter(t=>t.date===date))}));
    const gaps=[0,1,2].map(i=>rows.filter(t=>!known(t.items[i])).length);
    const mains=rows.map(t=>t.items[0]).filter(known);
    const leftover=mean(mains.map(m=>m.grams*(1-m.value)));
    const comparison=engine.review(rows);
    return {...summary,repeat,days,gaps,leftover,comparison,residents:byResident.size};
  }
  return {meal,resident,week,totals};
})(typeof module!=='undefined' && module.exports ? require('./engine.js') : NC);
if(typeof module!=='undefined') module.exports=Insights;
