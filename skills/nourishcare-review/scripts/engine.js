'use strict';
const NC = (() => {
  const mains=['18-323','16-373'], sides=['11-858','13-503'], weights=[100,150,80];
  const days=Array.from({length:7},(_,i)=>'2026-11-0'+(i+1));
  const ids=Array.from({length:50},(_,i)=>'R'+String(i+1).padStart(2,'0'));
  const eps=1e-9, threshold=.70;
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  function number(v){
    check(typeof v==='string' && /^(?:\d+\.?\d*|\.\d+)$/.test(v) && Number.isFinite(+v),'Invalid amount');
    return +v
  }
  function read({foods,rows}){
    const food=new Map(), all=new Map(), seen=new Set();
    for(const [code,name,p,k] of foods){
      check(!food.has(code)&&name&&/^\d\d-\d{3}$/.test(code),'Duplicate or invalid food');
      food.set(code,{name,p:number(p),k:number(k)})
    }
    for(const [id,date,meal,code,g,f] of rows){
      const key=[id,date,meal,code].join('/');
      check(ids.includes(id)&&/^2026-11-(0[1-9]|[12]\d|30)$/.test(date)&&['lunch','dinner','breakfast'].includes(meal),'Invalid schedule');
      check(!seen.has(key)&&food.has(code),'Duplicate or unknown code');
      seen.add(key);
      const grams=number(g), value=f===''?null:number(f);
      check(value===null||value<=1,'Invalid proportion');
      if(meal!=='lunch'||!days.includes(date))continue;
      const index=mains.includes(code)?0:sides.indexOf(code)+1;
      check([...mains,...sides].includes(code)&&grams===weights[index],'Unsupported menu or portion');
      const k=id+'-'+date;
      if(!all.has(k))all.set(k,{id,date,items:[null,null,null]});
      const tray=all.get(k);
      check(!tray.items[index],'Ambiguous main');
      tray.items[index]={code,grams,value,protein:grams*food.get(code).p/100};
    }
    check(all.size===days.length*ids.length,'Missing scheduled lunch');
    const trays=[...all.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
    trays.forEach((t,i)=>{
      check(t.items[0],'Unknown main');
      t.arm=mains.indexOf(t.items[0].code);
      t.key=i
    });
    return {food,trays}
  }
  const complete=t=>t.items.every(a=>a&&a.value!==null);
  const passes=(c,n)=>n>0&&c>=0&&c<=n&&c*100>=n*70;
  const sum=arr=>arr.reduce((a,b)=>a+b,0);
  const avg=arr=>sum(arr)/arr.length;
  const clip=x=>Math.min(1,Math.max(0,x));
  const limits=(fs,e)=>[-e,0,e].map(d=>avg(fs.map(x=>clip(x+d))));
  function group(rows,arm){
    const all=rows.filter(t=>t.arm===arm), set=all.filter(complete);
    const out={complete:set.length,total:all.length,set,missing:all.filter(t=>!complete(t))};
    if(!set.length)return out;
    return {...out,main:set[0].items[0].protein,served:avg(set.map(t=>sum(t.items.map(a=>a.protein)))),
      fs:set.map(t=>t.items[0].value),side:avg(set.map(t=>sum(t.items.slice(1).map(a=>a.value*a.protein))))}
  }
  function scenario(groups,e){
    const [a,b]=groups.map(g=>{
      const fractions=limits(g.fs,e);
      return {...g,fractions,protein:fractions.map(x=>g.side+g.main*x)}
    });
    const lo=a.protein[0]-b.protein[2],hi=a.protein[2]-b.protein[0],d=a.protein[1]-b.protein[1];
    const contact=lo<=eps&&hi>=-eps;
    return {a,b,d,lo,hi,contact,tie:Math.abs(d)<=eps,reverse:lo< -eps&&hi>eps&&Math.abs(d)>eps}
  }
  function first(groups){
    if(scenario(groups,0).contact)return 0;
    if(!scenario(groups,1).contact)return null;
    let l=0,r=1;
    for(let i=0;i<48;i++){
      const m=(l+r)/2;
      if(scenario(groups,m).contact)r=m;else l=m;
    }
    return r;
  }
  function review(rows,single=false){
    const groups=mains.map((_,i)=>group(rows,i));
    const allowed=groups.every(g=>single?g.complete===1&&g.total===1:passes(g.complete,g.total));
    const missing=rows.filter(t=>!complete(t));
    const counts=groups.map(({complete,total})=>({complete,total}));
    if(!allowed)return {allowed,missing,counts};
    return {allowed,missing,counts,groups,fixed:scenario(groups,.25),first:first(groups)}
  }
  function edit(t,index,value){
    const previous=t.items.map(i=>i?.value);
    if(index===-1)t.items.forEach(i=>{if(i&&i.value===null)i.value=1});
    else {check(t.items[index]&&(value===null||(Number.isFinite(value)&&value>=0&&value<=1)),'Invalid edit');t.items[index].value=value}
    return ()=>t.items.forEach((a,i)=>{if(a)a.value=previous[i]})
  }
  return {days,ids,mains,sides,weights,threshold,read,review,group,scenario,edit,complete,passes,limits,clip};
})();
if(typeof module!=='undefined')module.exports=NC;
