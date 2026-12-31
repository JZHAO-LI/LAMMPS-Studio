// GPU option: script lines, refusals and required solver features. With a solver path in STUDIO_LMP and
//   node device-test.js --solver [platform]
// the forces of one perturbed configuration are computed on the CPU and on the GPU and compared atom by atom.
const assert=require('node:assert/strict'),{build,defaults}=require('./engine'),{capabilities}=require('./runtime')
const script=m=>build({...defaults,...m}).script,has=(m,l)=>assert(script(m).split('\n').includes(l),l)
assert(!/^(package|suffix)/m.test(script({})))
has({device:'gpu'},'package gpu 1 pair/only on');has({device:'gpu'},'suffix gpu')
has({device:'gpu',sub:'Cu',platform:'1'},'package gpu 1 pair/only on neigh no platform 1')
has({device:'gpu',sub:'Cu',tip:'Cu'},'package gpu 1 pair/only on')
assert(!capabilities(script({})).some(n=>n.endsWith('/gpu')))
assert(capabilities(script({device:'gpu'})).includes('tersoff/gpu'))
assert.deepEqual(capabilities(script({device:'gpu',sub:'Cu'})).filter(n=>n.endsWith('/gpu')),['eam/alloy/gpu','morse/gpu'])
for(const m of [{device:'cuda'},{device:'gpu',platform:'9'},{device:'gpu',argon:1,dt:.05,gap:5}])assert.throws(()=>build({...defaults,...m}))
console.log('GPU script lines, refusals and required features passed.')
if(process.argv[2]==='--solver'){
 const fs=require('fs'),os=require('os'),path=require('path'),{spawnSync}=require('child_process')
 const size={L:45,W:44,H:18,fixed:3.7,bath:3.6,newton:10.7,R:8,x:11,y:22,gap:4,depth:4,distance:18}
 const forces=m=>{
  const b=build({...defaults,...size,...m}),cwd=fs.mkdtempSync(path.join(os.tmpdir(),'studio-gpu-'))
  try{
   fs.copyFileSync(b.source,path.join(cwd,b.name))
   // Move the tool into the surface and shake the substrate, so that every kind of pair carries a force
   fs.writeFileSync(path.join(cwd,'in.test'),b.script.split('print "STAGE RELAX"')[0]+'undump traj\ndisplace_atoms mobile random 0.1 0.1 0.1 777\ndisplace_atoms grain move 0 0 -5\ndump f all custom 1 f.dump id fx fy fz\ndump_modify f sort id format float %.12g\nrun 0\n')
   const r=spawnSync(process.env.STUDIO_LMP,['-in','in.test'],{cwd,encoding:'utf8',timeout:60000}),out=r.stdout+r.stderr
   assert.equal(r.status,0,(out.match(/ERROR.*/)||['exit '+r.status])[0])
   return {device:(out.match(/Device \d+:.*/)||['CPU'])[0],f:fs.readFileSync(path.join(cwd,'f.dump'),'utf8').trim().split(/\r?\n/).slice(9).flatMap(l=>l.trim().split(/\s+/).slice(1).map(Number))}
  }finally{fs.rmSync(cwd,{recursive:true,force:true})}
 }
 for(const m of [{},{sub:'Cu'}]){
  const a=forces(m),b=forces({...m,device:'gpu',platform:process.argv[3]||'auto'});let d=0,s=0
  a.f.forEach((v,i)=>{d+=(v-b.f[i])**2;s+=v*v})
  const error=Math.sqrt(d/s)
  // Single precision carries about seven digits. Sums of many terms lose one or two of them.
  assert(error<1e-4,'CPU and GPU forces differ by '+error)
  console.log((m.sub||'Si')+' '+a.f.length/3+' atoms, relative force difference '+error.toExponential(1)+' · '+b.device)
 }
}
