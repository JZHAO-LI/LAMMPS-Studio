const assert=require('node:assert/strict')
const {summarize,combine,averageCurve,deviation}=require('./statistics')
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' vs '+b)
// 2, 4, 4, 4, 5, 5, 7, 9: mean 5, sum of squares 32, sample deviation sqrt(32/7)
near(deviation([2,4,4,4,5,5,7,9]),Math.sqrt(32/7));assert.equal(deviation([3]),null)
const row=(step,fz,fx,stage='划擦')=>[step,step/10,1,step/5,fz,fx,0,stage]
const run=[row(0,99,99,'下压'),row(1,10,2),row(2,12,4),row(3,14,6),row(4,16,8)]
const s=summarize(run,{stage:'划擦'})
assert.equal(s.samples,4);near(s.fz.mean,13);near(s.fx.mean,5);near(s.ratio,5/13);near(s.fz.drift,4)
near(s.fz.fluctuation,Math.sqrt(20/3))
// The window is inclusive and can follow time or distance
near(summarize(run,{stage:'划擦',axis:'time',from:.3,to:.4}).fz.mean,15)
near(summarize(run,{stage:'划擦',axis:'distance',from:.6}).fz.mean,15)
assert.throws(()=>summarize(run,{stage:'划擦',axis:'time',from:.4}))
assert.throws(()=>summarize(run,{stage:'划擦',axis:'time',from:.4,to:.2}))
assert.throws(()=>summarize(run,{stage:'划擦',axis:'constructor'}))
// The error of the series comes from the run means, never from the correlated time samples
const runs=[10,12,14].map(m=>summarize([row(1,m-1,1),row(2,m+1,1)],{stage:'划擦'})),total=combine(runs)
assert.equal(total.n,3);near(total.fz.mean,12);near(total.fz.sd,2);near(total.fz.sem,2/Math.sqrt(3));near(total.fx.sd,0)
assert.equal(combine(runs.slice(0,1)).fz.sd,null)
const mean=averageCurve([[row(1,10,1),row(2,20,1),row(3,30,1)],[row(1,14,1),row(3,30,1)]])
assert.deepEqual(mean.map(r=>r[0]),[1,3]);near(mean[0][4],12);near(mean[0][8],Math.sqrt(8));near(mean[1][8],0)
console.log('Means, deviations between runs, windows and average curves passed.')
