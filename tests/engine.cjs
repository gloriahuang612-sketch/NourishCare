const n=require('../src/engine'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
process.chdir(__dirname+'/..');
const data=JSON.parse(execFileSync('python3',['-B','-c','import build; print(build.snapshot())'],{maxBuffer:3e6}));
const exp=require('../expected.json');
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' differs from '+b);
const t=n.read(data).trays,pair=id=>t.filter(r=>r.id===id).slice(0,2);
const log=msg=>console.log('PASS',msg);
assert.deepEqual(JSON.parse(execFileSync('python3',['verify.py'])),exp);
assert.equal(data.foods.length,8);assert.equal(data.rows.length,12000);assert.equal(t.length,350);
for(const [name,arr] of [['week',t],['R01',pair('R01')]]){
 const {a,b}=n.scenario([0,1].map(i=>n.group(arr,i)),.25);
 [a,b].forEach((g,i)=>Object.entries(exp[name][i]).forEach(([k,v])=>Array.isArray(v)?v.forEach((x,j)=>near(x,g[k][j])):near(v,g[k])));
 log(name+' all fields vs expected.json and Python reference')
}
let w=n.review(t);assert(!w.allowed&&!w.fixed&&!w.groups&&w.missing.length===126);
for(const [num,den,expected] of [[69,100,false],[70,100,true],[122,175,false],[123,175,true]]) {
 assert.equal(n.passes(num,den),expected);
 const full=pair('R01'),empty=structuredClone(full);empty.forEach(r=>n.edit(r,0,null));
 const rows=Array.from({length:den},(_,i)=>[i<num?full[0]:empty[0],full[1]]).flat();
 assert.equal(n.review(rows).allowed,expected);
}
log('224/350 withheld. Both groups checked at 69/100, 70/100, 122/175, 123/175');
const r=n.review(pair('R01'),true),s=e=>n.scenario(r.groups,e);
near(r.fixed.a.served,38.84);near(r.fixed.b.served,30.74);near(r.first,9.925/55.9);
assert(!s(.17).contact&&s(.18).reverse);near(s(.18).a.protein[2],20.60);near(s(.18).b.protein[0],20.463);near(23.9/32,.746875);
log('R01 served, eaten, limits, line, first contact and 17/18 transition');
const p=pair('R02'),before=JSON.stringify(p);assert(!n.review(p,true).allowed&&p[0].items[0].value===null);
const undo=n.edit(p[0],-1);assert(n.complete(p[0]));undo();assert.equal(before,JSON.stringify(p));
const z=pair('R03')[0];assert(n.complete(z)&&z.items[0].value===0);
const blank=structuredClone(z);blank.items.forEach(a=>a.value=null);const reverse=n.edit(blank,-1);assert(blank.items.every(a=>a.value===1));reverse();assert(blank.items.every(a=>a.value===null));
log('R02 blocked, R03 zero, fill blank and partial, exact undo');
const fixture=structuredClone(pair('R01'));n.edit(fixture[0],0,1);n.edit(fixture[1],0,0);
assert(!n.review(fixture,true).fixed.contact);
n.edit(fixture[0],0,.25+23.9/32*.25);
const touch=n.review(fixture,true).fixed;assert(touch.contact&&!touch.reverse);
n.edit(fixture[0],0,0);assert.equal(n.review(fixture,true).first,0);
assert.deepEqual(n.limits([0,1],.25),[.375,.5,.625]);
log('Robust fixture, boundary Fragile, exact tie and per-tray clipping');
const lunch=data.rows.find(a=>a[2]==='lunch');
for(const [col,v] of [[3,'99-999'],[4,''],[4,'-1'],[4,'99'],[5,'1.1'],[5,'-0.1'],[5,'NaN'],[1,'2026-11-31']]){
 const a=lunch[col];lunch[col]=v;assert.throws(()=>n.read(data));lunch[col]=a
}
assert.throws(()=>n.read({...data,rows:[...data.rows,lunch]}));
assert.throws(()=>n.read({...data,rows:data.rows.filter(r=>r!==lunch)}));
const missingSide=n.read({...data,rows:data.rows.filter(r=>r!==data.rows[3])}).trays;
assert(!n.complete(missingSide[0])&&missingSide.length===350);
log('Duplicate, bad code, grams, schedule, fractions, absent main rejected. Missing side retained in denominator');
