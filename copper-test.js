// Copper input, refusals and the groove section against shapes of known area. No solver needed.
const assert=require('node:assert/strict'),{build,defaults}=require('./engine'),{sections,contact}=require('./groove')
const lines=m=>build({...defaults,sub:'Cu',...m}).script.split('\n')
const cu=lines({})
for(const l of ['pair_style hybrid eam/alloy morse 6.5','pair_coeff * * eam/alloy Cu_mishin1.eam.alloy Cu NULL','pair_coeff 1 2 morse 0.1063 1.8071 2.3386','pair_coeff 2 2 none','lattice fcc 3.615','mass 1 63.546'])assert(cu.includes(l),l)
assert(lines({tip:'Cu'}).includes('pair_coeff * * Cu_mishin1.eam.alloy Cu'))
// Carbon has no potential of its own here, so diamond may only be the rigid abrasive
for(const m of [{sub:'C',tip:'Cu'},{sub:'C',tip:'C',potential:'Cu_mishin1.eam.alloy'},{tip:'Si'},{water:1},{argon:1,dt:.05,gap:5}])assert.throws(()=>build({...defaults,sub:'Cu',...m}),JSON.stringify(m))
assert.equal(build(defaults).name,'SiC.tersoff');assert.equal(build({...defaults,sub:'C'}).name,'SiC.tersoff')
// fcc crystal with a circular groove and two ridges. Thermal noise of 0.08 Å comes from a fixed sequence.
const a=3.615,layer=a/2,L=40,W=160,top=22*layer,mid=80
let seed=1;const random=()=>(seed=seed*16807%2147483647)/2147483647,noise=()=>.08*Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random())
function crystal(keep){
 const out=[]
 for(let i=0;i<=L/a+1;i++)for(let j=0;j<=W/a;j++)for(let k=0;k<=18;k++)for(const [u,v,w] of [[0,0,0],[0,.5,.5],[.5,0,.5],[.5,.5,0]]){
  const q=[(i+u)*a,(j+v)*a,(k+w)*a];if(q[1]<=W&&keep(q[1]-mid,q[2]))out.push(q)
 }
 return out
}
const segment=(R,h)=>R*R*Math.acos((R-h)/R)-(R-h)*Math.sqrt(2*R*h-h*h)
const box={x0:6,x1:34,y0:0,y1:W},flat=crystal((y,z)=>z<=top+.01),cut=(R,d,r=0,h=0)=>{
 const half=Math.sqrt(2*R*d-d*d)+(h?Math.sqrt(2*r*h-h*h):0)
 return crystal((y,z)=>z<=top+.01?Math.hypot(y,z-top-R+d)>=R:h&&Math.hypot(Math.abs(y)-half,z-top+r-h)<=r).map(q=>q.map(v=>v+noise()))
}
const still=sections(flat,flat.map(q=>q.map(v=>v+noise())),box,{r:a,layer})
assert.equal(still.groove,0);assert.equal(still.pile,0);assert.equal(still.fab,null);assert(!still.edge)
for(const [R,d,r,h] of [[20,8,0,0],[30,12,20,5],[30,12,20,8],[50,16,20,8]]){
 // The surface of the matter lies half a layer above the centres of the top atoms
 const A=segment(R,d+layer/2),P=h?2*segment(r,h-layer/2):0,s=sections(flat,cut(R,d,r,h),box,{r:a,layer})
 assert(Math.abs(s.groove/A-1)<.04,'groove '+s.groove+' '+A);if(P)assert(Math.abs(s.pile/P-1)<.08,'pile '+s.pile+' '+P)
 assert(Math.abs(s.fab-(1-P/A))<.03,'f_ab '+s.fab+' '+(1-P/A));assert(!s.edge)
}
const fine=sections(flat,cut(30,12,20,5),box,{r:a,layer,step:.25}).fab,coarse=sections(flat,cut(30,12,20,5),box,{r:a,layer,step:.5}).fab
assert(Math.abs(fine-coarse)<.015,fine+' '+coarse)
assert.equal(contact({shape:'sphere',R:10,depth:2}),6);assert.equal(contact({shape:'sphere',R:5,depth:9}),5)
assert.equal(contact({shape:'cone',R:10,h:20,depth:4}),2);assert.equal(contact({shape:'block',R:7,depth:1}),7)
// Both result panels are rebuilt on every visit, so leaving the page has to remove the previous ones
const leave=require('fs').readFileSync(require('path').join(__dirname,'analysis.js'),'utf8').match(/function leaveResults\(\)\{[\s\S]*?\n\}/)[0]
for(const id of ['plot','groove'])assert(leave.includes("$('"+id+"')?.remove()"),id)
console.log('Copper potentials, refusals and groove areas passed.')
