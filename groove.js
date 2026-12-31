// Groove cross-section behind the abrasive and the ploughing–cutting ratio f_ab = (groove − pile-up)/groove.
// Definition: Zum Gahr, Modelling of two-body abrasive wear, Wear 124 (1988) 87–103. 0 is ploughing, 1 is cutting.
const fs=require('fs'),path=require('path')
const {classify}=require('./connectivity'),{parseFrame,history}=require('./results'),{readCatalog}=require('./catalog')
const {cuts,layerSpacing}=require('./crystal'),{profile}=require('./geometry'),{members}=require('./repeats')
const {deviation}=require('./statistics'),MDUnits=require('./units')
// Height touched by a ball of radius r rolling over the atom centres: dilation by the ball, then erosion.
// A ball radius of one lattice constant cannot fall between surface atoms of any of the supported cuts.
function rollingBall(atoms,box,r,step){
 const m=Math.ceil(r/step),nx=Math.max(1,Math.round((box.x1-box.x0)/step)),ny=Math.max(1,Math.round((box.y1-box.y0)/step))
 const NX=nx+2*m,NY=ny+2*m,ox=box.x0+step/2-m*step,oy=box.y0+step/2-m*step
 const up=new Float64Array(NX*NY).fill(-Infinity)
 for(const [x,y,z] of atoms){
  const i0=Math.max(0,Math.ceil((x-r-ox)/step)),i1=Math.min(NX-1,Math.floor((x+r-ox)/step))
  const j0=Math.max(0,Math.ceil((y-r-oy)/step)),j1=Math.min(NY-1,Math.floor((y+r-oy)/step))
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
   const s=r*r-(ox+i*step-x)**2-(oy+j*step-y)**2
   if(s<0)continue
   const top=z+Math.sqrt(s),k=i*NY+j
   if(top>up[k])up[k]=top
  }
 }
 const ball=[]
 for(let i=-m;i<=m;i++)for(let j=-m;j<=m;j++){const s=r*r-(i*i+j*j)*step*step;if(s>=0)ball.push([i*NY+j,Math.sqrt(s)])}
 const z=new Float64Array(nx*ny)
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
  let low=Infinity;const k=(i+m)*NY+j+m
  for(const [d,s] of ball){const v=up[k+d]-s;if(v<low)low=v;if(low===-Infinity)break}
  z[i*ny+j]=low
 }
 return {nx,ny,z}
}
// Deviations below half a layer spacing are thermal motion and lattice corrugation, not a groove or a pile-up.
function sections(before,after,box,{r,layer,step=.5}){
 const a=rollingBall(before,box,r,step),b=rollingBall(after,box,r,step),{nx,ny}=a
 let top=-Infinity
 for(const p of before)top=Math.max(top,p[2])
 // Within one ball radius of the rim the ball may be centred outside the block and roll off it. Leave these cells out.
 let rim0=Infinity,rim1=-Infinity
 for(const p of before)if(p[2]>top-layer/2){rim0=Math.min(rim0,p[1]);rim1=Math.max(rim1,p[1])}
 const inside=Array.from({length:ny},(_,j)=>{const y=box.y0+(j+.5)*step;return y>=rim0+r&&y<=rim1-r})
 const valid=i=>inside[i%ny]&&a.z[i]>top-layer/2&&b.z[i]>-Infinity
 let sum=0,n=0
 for(let i=0;i<nx*ny;i++)if(valid(i)){sum+=a.z[i];n++}
 if(!n)throw Error('截面范围内没有完整的原始上表面')
 let level=sum/n
 // Thermal expansion lifts the whole surface. Follow it on the undisturbed cells.
 const calm=[];for(let i=0;i<nx*ny;i++)if(valid(i)&&Math.abs(b.z[i]-level)<=layer/2)calm.push(b.z[i])
 if(calm.length){calm.sort((x,y)=>x-y);level=calm[calm.length>>1]}
 const rows=[],mean=new Float64Array(ny),count=new Int32Array(ny)
 for(let i=0;i<nx;i++){
  let groove=0,pile=0
  for(let j=0;j<ny;j++){
   const k=i*ny+j
   if(!valid(k))continue
   const d=b.z[k]-level
   mean[j]+=d;count[j]++
   if(d<-layer/2)groove-=d*step
   else if(d>layer/2)pile+=d*step
  }
  rows.push([box.x0+(i+.5)*step,groove,pile])
 }
 const average=k=>rows.reduce((s,v)=>s+v[k],0)/rows.length,groove=average(1),pile=average(2)
 const line=[...mean].map((s,j)=>count[j]?[box.y0+(j+.5)*step,s/count[j]]:null).filter(Boolean)
 // A mean profile that has not returned to the original surface at the sides means that the model is too narrow.
 const edge=[line[0],line.at(-1)].some(v=>Math.abs(v[1])>layer/2)
 return {level,groove,pile,fab:groove>0?(groove-pile)/groove:null,edge,profile:line}
}
// Half length of the contact at the nominal depth. Sections closer than this to the final position still hold the abrasive.
function contact(p){
 const d=p.depth
 if(p.shape==='rounded')return profile(p).half
 if(p.shape==='sphere')return d>=p.R?p.R:Math.sqrt(2*p.R*d-d*d)
 if(p.shape==='cone')return Math.min(p.R,p.R*d/p.h)
 if(p.shape==='frustum')return Math.max(p.bottomRadius,p.bottomRadius+(p.topRadius-p.bottomRadius)*Math.min(1,d/p.h))
 return p.R
}
function readGroove(home,id,step){
 if(!history(home).includes(id))throw Error('任务不存在')
 const file=f=>path.join(home,id,f),p=JSON.parse(fs.readFileSync(file('project.json'),'utf8'))
 if(p.operation==='indent'||p.argon>0||p.base==='wedge')throw Error('f_ab 仅用于平整基底上的划擦')
 if(!['initial.dump','final.dump'].every(f=>fs.existsSync(file(f))))throw Error('任务尚未完成，无法取得划擦后的截面')
 const solid=readCatalog().solids[p.sub];if(!solid)throw Error('材料目录中没有 '+p.sub)
 const x0=p.x,x1=p.x+p.distance-contact(p)
 if(x1-x0<solid.a)throw Error('划擦距离须比接触半长多出至少一个晶格常数，才能取到磨粒后方的截面')
 const types=fs.readFileSync(file('in.scratch'),'utf8').match(/dump_modify traj sort id element ([^\r\n]+)/)[1].split(' ')
 const bulk=name=>{
  const {atoms}=parseFrame(fs.readFileSync(file(name),'utf8'),types,true),state=classify(atoms,{})
  return atoms.filter((a,i)=>a[4]>=1&&a[4]<=3&&state(i)==='bulk')
 }
 const layer=layerSpacing(solid,cuts[p.orient||'001'][2])
 return {...sections(bulk('initial.dump'),bulk('final.dump'),{x0,x1,y0:0,y1:p.W},{r:solid.a,layer,step}),x0,x1,layer,ball:solid.a}
}
function grooveStats(home,{id,save,units:displayUnits}){
 const group=members(home,id),done=group.items.filter(r=>r.done)
 if(!done.length)throw Error('任务尚未完成，无法取得划擦后的截面')
 const runs=done.map(r=>({...r,...readGroove(home,r.id)})),own=runs.find(r=>r.id===id)||runs[0]
 const values=runs.map(r=>r.fab),known=!values.includes(null)
 const total={n:runs.length,mean:known?values.reduce((s,v)=>s+v,0)/values.length:null,sd:known?deviation(values):null}
 if(!save)return {planned:group.count,total,runs:runs.map(({profile,...r})=>r),profile:own.profile,own:own.id}
 const u=MDUnits.create(displayUnits),l=u.label('length'),s=u.label('area'),stamp=Date.now()
 const names=['stats-groove-'+stamp+'.csv','stats-profile-'+stamp+'.csv']
 const table=[['次序','种子','截面起点X_'+l,'截面终点X_'+l,'沟槽面积_'+s,'堆积面积_'+s,'f_ab'].join(','),
  ...runs.map(r=>[r.index,r.seed??'',u.out('length',r.x0),u.out('length',r.x1),u.out('area',r.groove),u.out('area',r.pile),r.fab??''].join(',')),
  ['平均','','','','','',total.mean??''].join(','),['重复间标准差','','','','','',total.sd??''].join(',')]
 const lines=['Y_'+l+',平均高度_'+l,...own.profile.map(v=>v.map(x=>u.out('length',x)).join(','))]
 for(const [name,body] of [[names[0],table],[names[1],lines]])fs.writeFileSync(path.join(home,id,name),'\uFEFF'+body.join('\r\n'),{flag:'wx'})
 return {filename:names[0],table:names[1]}
}
module.exports={rollingBall,sections,contact,readGroove,grooveStats}
