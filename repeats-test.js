// Offline by default. With --solver, STUDIO_LMP runs three tiny jobs on one core.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const home=process.env.STUDIO_TEST_RUNS=fs.mkdtempSync(path.join(os.tmpdir(),'studio-repeats-'))
process.env.STUDIO_PORT='18791'
const {build,defaults}=require('./engine'),{members}=require('./repeats')
const tiny={...defaults,L:28,W:20,H:14,newton:7,R:5,x:9,y:10,distance:4,gap:3,depth:2,relax:50,down:20000,speed:10000,every:50}
const script=m=>build({...defaults,...m}).script
// Default seeds are those of version 1.2.0
assert(script({}).includes('velocity mobile create 300 84217 mom yes'))
assert(script({argon:2,dt:.05,gap:5}).includes(' random 2 67353 beam '))
const a=script({seed:7}).split('\n'),b=script({}).split('\n')
assert.deepEqual(a.map((l,i)=>l===b[i]?null:l).filter(Boolean),['velocity mobile create 300 7 mom yes rot no dist gaussian'])
// Repeats alone never change the physics of one run
assert.equal(script({repeats:5}),script({}))
// Insertion seeds of neighbouring runs never coincide, whatever molecule they belong to
const wet={tip:'Si',sub:'Si',water:1,oxygen:1,peroxide:1,dt:.2,potential:'auto'}
const seeds=n=>[...build({...defaults,...wet,seed:n},true).script.matchAll(/(?:random \d+ |mol \w+ )(\d+)/g)].map(m=>+m[1])
const all=[84216,84217,84218,84219,1,1e8].flatMap(seeds)
assert.equal(all.length,36);assert.equal(new Set(all).size,36)
assert(all.every(n=>Number.isInteger(n)&&n>0&&n<9e8))
assert.deepEqual(seeds(84217),[18371,42435,18372,42436,18373,42437])
for(const bad of [{seed:0},{seed:1.5},{repeats:0},{repeats:2.5},{repeats:101},{seed:1e8,repeats:2}])assert.throws(()=>build({...defaults,...bad}),JSON.stringify(bad))
// Group lookup: order, missing repeats, and a reopened copy
const make=(n,r,done=true)=>{
 const id='2026-01-01T00-00-0'+n+'-000Z_run',d=path.join(home,id);fs.mkdirSync(d)
 fs.writeFileSync(path.join(d,'scratch.lammpstrj'),'');if(done)fs.writeFileSync(path.join(d,'final.dump'),'')
 if(r)fs.writeFileSync(path.join(d,'repeat.json'),JSON.stringify(r));return id
}
const one=make(1,{group:'g',index:1,count:3,seed:5}),two=make(2,{group:'g',index:2,count:3,seed:6},false),other=make(3,{group:'h',index:1,count:2,seed:5}),single=make(4),copy=make(5,{group:'g',index:1,count:3,seed:5})
assert.deepEqual(members(home,one),{count:3,items:[{id:one,index:1,seed:5,done:true},{id:two,index:2,seed:6,done:false}]})
assert.equal(members(home,copy).items[0].id,copy);assert.equal(members(home,copy).items.length,2)
assert.equal(members(home,other).items.length,1);assert.equal(members(home,single).count,1)
assert.throws(()=>members(home,'../x'))
console.log('Seeds, series limits and repeat groups passed.')
if(process.argv.includes('--solver'))(async()=>{
 const server=require('./server'),runtime=require('./runtime')
 const call=async(n,p={})=>{const r=await fetch('http://127.0.0.1:18791/'+n,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});const d=await r.json();if(!r.ok)throw Error(d.error);return d}
 await new Promise(ok=>server.listen(runtime.port,'127.0.0.1',ok))
 try{
  const {items,selected}=await call('solvers',{path:process.env.STUDIO_LMP})
  await call('solver',{mode:'local',id:selected||items[0].id})
  const wait=async j=>{while(j.state==='running'){await new Promise(r=>setTimeout(r,100));j=await call('status')}return j}
  const first=await call('run',{...tiny,repeats:3}),last=await wait(first)
  assert.equal(last.state,'done',last.error);assert.equal(last.series.index,3)
  const g=await call('repeats',{id:first.id})
  assert.deepEqual(g.items.map(r=>[r.index,r.seed,r.done]),[[1,84217,true],[2,84218,true],[3,84219,true]])
  const load=async id=>JSON.stringify((await call('loads',{id})).points)
  const curves=await Promise.all(g.items.map(r=>load(r.id)))
  assert.equal(new Set(curves).size,3)
  // The first repeat equals a separate single run with the same seed
  const alone=await wait(await call('run',tiny))
  assert.equal(await load(alone.id),curves[0]);assert(!alone.series)
  // Stopping ends the whole series
  const long=await call('run',{...tiny,distance:8,speed:500,repeats:3})
  await new Promise(r=>setTimeout(r,300));await call('stop')
  const stopped=await wait(await call('status'))
  assert.equal(stopped.state,'stopped');assert.equal(stopped.id,long.id)
  await new Promise(r=>setTimeout(r,500));assert.equal((await call('status')).id,long.id)
  console.log('Series of three runs, reproducibility and stop passed with',(await call('info')).version)
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
