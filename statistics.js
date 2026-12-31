// Averages of the tool force. Records are those of loads.js: step, time ps, depth Å, distance Å, Fz, −Fx, Fy (nN), stage.
// Two spreads are kept apart: fluctuation in time within one run, and the difference between repeated runs.
const fs=require('fs'),path=require('path')
const MDUnits=require('./units')
const {readLoads}=require('./loads')
const {members}=require('./repeats')
const columns={fz:4,fx:5,fy:6},axes={time:1,depth:2,distance:3}
const mean=v=>v.reduce((s,x)=>s+x,0)/v.length
// Sample standard deviation, n − 1. A single value has no spread.
function deviation(v){
 if(v.length<2)return null
 const m=mean(v);return Math.sqrt(v.reduce((s,x)=>s+(x-m)**2,0)/(v.length-1))
}
function windowed(points,{stage,axis='time',from=null,to=null}){
 if(!Object.hasOwn(axes,axis))throw Error('统计区间的坐标无效')
 if([from,to].some(v=>v!=null&&!Number.isFinite(v))||from!=null&&to!=null&&to<=from)throw Error('统计区间的终点须大于起点')
 const k=axes[axis],eps=1e-9
 return points.filter(p=>(!stage||p[7]===stage)&&(from==null||p[k]>=from-eps)&&(to==null||p[k]<=to+eps))
}
// Mean, fluctuation and drift of one run. Drift is the second-half mean minus the first-half mean.
function summarize(points,options){
 const rows=windowed(points,options)
 if(rows.length<2)throw Error('统计区间内不足 2 条记录，请放宽区间或减小输出间隔')
 const out={samples:rows.length,start:rows[0][1],end:rows.at(-1)[1]},half=Math.floor(rows.length/2)
 for(const [name,k] of Object.entries(columns)){
  const v=rows.map(r=>r[k])
  out[name]={mean:mean(v),fluctuation:deviation(v),drift:mean(v.slice(-half))-mean(v.slice(0,half))}
 }
 out.ratio=out.fz.mean?out.fx.mean/out.fz.mean:null
 return out
}
function combine(runs){
 const out={n:runs.length}
 for(const name of Object.keys(columns)){
  const v=runs.map(r=>r[name].mean),sd=deviation(v)
  out[name]={mean:mean(v),sd,sem:sd==null?null:sd/Math.sqrt(v.length)}
 }
 const v=runs.map(r=>r.ratio),sd=v.includes(null)?null:deviation(v)
 out.ratio={mean:v.includes(null)?null:mean(v),sd,sem:sd==null?null:sd/Math.sqrt(v.length)}
 return out
}
// Mean curve at the steps that every run recorded, followed by the deviations between runs.
function averageCurve(curves){
 const others=curves.slice(1).map(c=>new Map(c.map(r=>[r[0],r])))
 const out=[]
 for(const r of curves[0]){
  const same=[r,...others.map(m=>m.get(r[0]))]
  if(same.some(x=>!x))continue
  const value=k=>same.map(x=>x[k])
  out.push([r[0],r[1],r[2],r[3],...[4,5,6].map(k=>mean(value(k))),r[7],...[4,5,6].map(k=>deviation(value(k)))])
 }
 return out
}
function defaultStage(points,data){
 const wanted=data.beam?'离子轰击':data.indent?'保深':'划擦'
 return points.filter(p=>p[7]===wanted).length>1?wanted:''
}
async function loadStats(home,{id,axis,from,to,save,units:displayUnits}){
 const group=members(home,id),done=group.items.filter(r=>r.done)
 if(!done.length)throw Error('任务尚未完成，无法统计')
 const data=[]
 for(const r of done)data.push(await readLoads(home,{id:r.id}))
 const stage=defaultStage(data[0].points,data[0]),options={stage,axis,from,to}
 const runs=data.map((d,i)=>({...done[i],...summarize(d.points,options)}))
 const result={planned:group.count,stage,runs,total:combine(runs),curve:averageCurve(data.map(d=>d.points))}
 if(!save)return result
 const u=MDUnits.create(displayUnits),f=u.label('force'),t=u.label('time'),l=u.label('length'),force=v=>u.out('force',v)??''
 const stamp=Date.now(),base='loads-mean-'+stamp+'.csv',table='loads-stats-'+stamp+'.csv'
 const head=['步数','时间_'+t,'名义深度_'+l,'划擦距离_'+l,...['法向Fz','切向阻力负Fx','横向Fy'].flatMap(n=>[n+'_平均_'+f,n+'_标准差_'+f]),'计算次数','阶段']
 const lines=result.curve.map(r=>[r[0],u.out('time',r[1]),u.out('length',r[2])??'',u.out('length',r[3])??'',force(r[4]),force(r[8]),force(r[5]),force(r[9]),force(r[6]),force(r[10]),runs.length,r[7]].join(','))
 const rows=[['次序','种子','记录数','起始时间_'+t,'终止时间_'+t,'法向Fz_'+f,'Fz时间涨落_'+f,'Fz前后半段差_'+f,'切向阻力负Fx_'+f,'负Fx时间涨落_'+f,'负Fx前后半段差_'+f,'负Fx/Fz'].join(',')]
 for(const r of runs)rows.push([r.index,r.seed??'',r.samples,u.out('time',r.start),u.out('time',r.end),...[r.fz,r.fx].flatMap(v=>[v.mean,v.fluctuation,v.drift].map(force)),r.ratio??''].join(','))
 const T=result.total
 rows.push(['平均','','','','',force(T.fz.mean),'','',force(T.fx.mean),'','',T.ratio.mean??''].join(','),['重复间标准差','','','','',force(T.fz.sd),'','',force(T.fx.sd),'','',T.ratio.sd??''].join(','))
 for(const [name,body] of [[base,[head.join(','),...lines]],[table,rows]])fs.writeFileSync(path.join(home,id,name),'\uFEFF'+body.join('\r\n'),{flag:'wx'})
 return {filename:base,table}
}
module.exports={summarize,combine,averageCurve,deviation,windowed,loadStats}
