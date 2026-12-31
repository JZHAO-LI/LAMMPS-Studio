// Runs that differ only in the random seed share one group id in repeat.json.
const fs=require('fs'),path=require('path')
const {history}=require('./results')
const read=(home,id)=>{try{return JSON.parse(fs.readFileSync(path.join(home,id,'repeat.json'),'utf8'))}catch{return null}}
const finished=(home,id)=>fs.existsSync(path.join(home,id,'final.dump'))
function members(home,id){
 const ids=history(home)
 if(!ids.includes(id))throw Error('任务不存在')
 const own=read(home,id)
 if(!own)return {count:1,items:[{id,index:1,seed:null,done:finished(home,id)}]}
 const found=new Map()
 // A reopened project holds a copy of one run. Keep the requested copy and count each repeat once.
 for(const other of [id,...ids]){
  const r=read(home,other)
  if(r?.group===own.group&&!found.has(r.index))found.set(r.index,{id:other,index:r.index,seed:r.seed,done:finished(home,other)})
 }
 return {count:own.count,items:[...found.values()].sort((a,b)=>a.index-b.index)}
}
module.exports={members}
