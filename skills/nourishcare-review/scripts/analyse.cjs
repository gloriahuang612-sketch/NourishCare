'use strict';
// Input is the rectangular schedule checked by review.py. Only aggregate
// whitelisted fields may leave this process. Never expose raw group objects.
const fs = require('node:fs');
const NC = require('./engine.js');
const menu = require('../assets/menu.json');
const { rows, example, points, limit } = JSON.parse(fs.readFileSync(0, 'utf8'));
const names = ['Grilled chicken', 'Baked cod'];
const items = ['main', 'rice', 'broccoli'];

function item(code, value) {
  const food = menu.find(entry => entry.code === code);
  if (!food) throw Error('Invalid menu code');
  return {code, value, grams:food.grams, protein:food.per100 * food.grams / 100};
}

const trays = rows.map(([id,date,code,main,rice,broccoli]) => {
  const arm = NC.mains.indexOf(code);
  if (arm < 0) throw Error('Unsupported main');
  return {id,date,arm,items:[item(code,main),item(NC.sides[0],rice),item(NC.sides[1],broccoli)]};
});
const review = NC.review(trays, Boolean(example));
const gaps = review.missing.map(t => ({
  resident:t.id, date:t.date,
  missing:items.filter((_,i) => t.items[i].value === null)
}));
const report = {
  scope: example ? 'Two lunches for '+example : 'Whole schedule',
  scheduled:trays.length,
  complete:trays.length-gaps.length,
  incomplete:gaps.length,
  uneatenMains:trays.filter(t=>t.items[0].value===0).length,
  coverage:review.counts.map(({complete,total},i)=>({
    dish:names[i],complete,total,
    needed:example ? Math.max(0,1-complete) : (total ? Math.max(0,Math.ceil(total*NC.threshold)-complete) : null)
  })),
  gapSample:gaps.slice(0,limit),
  status:review.allowed?'available':'withheld'
};

if (review.allowed) {
  const {fixed,first,groups} = review;
  report.comparison = {
    fixedAt25:fixed.contact?'Fragile':'Robust',
    firstTiePoints:first===null?null:first*100,
    higherEstimate:fixed.tie?'tie':names[fixed.d>0?0:1],
    means:[fixed.a,fixed.b].map((g,i)=>({
      dish:names[i],servedG:g.served,estimatedG:g.protein[1],
      lowerAt25G:g.protein[0],upperAt25G:g.protein[2]
    })),
    scenarios:points.map(bound=>{
      const s = NC.scenario(groups,bound/100);
      return {points:bound, minDifferenceG:s.lo, maxDifferenceG:s.hi,
        outcome:s.tie?'Recorded tie':s.reverse?'Reversal possible':s.contact?'Tie possible':'No reversal'};
    })
  };
}
process.stdout.write(JSON.stringify(report));
