function loadChart(jump){
 const bar=$('moduleBar'),panel=document.createElement('div')
 bar.insertAdjacentHTML('beforeend','<button id="loadPlot">载荷曲线</button>')
 panel.id='plot';panel.hidden=true
 $('transport').before(panel)
 panel.innerHTML='<div class="row"><select id="axes"><option value="1">时间 / ps</option><option value="2">压入深度 / Å</option><option value="3">划擦距离 / Å</option></select><small><span id="forceGroup"></span>● Fz　<b style="color:#d45b13">● −Fx</b>　<span id="yUnit"></span></small><button id="loadCSV">保存 CSV</button></div>'+
 '<div class="row" id="meanRow"><label class="toggle minor"><input type="checkbox" id="meanOn">平均值与误差棒</label><span id="meanWindow" hidden>统计区间 <input type="number" step="any" id="meanFrom" aria-label="区间起点" placeholder="起点"> 至 <input type="number" step="any" id="meanTo" aria-label="区间终点" placeholder="终点"> <small id="meanUnit"></small></span></div>'+
 '<canvas id="chart"></canvas><small id="forceReadout"></small><div id="meanTable" hidden></div>'
 let cached,points,coords=[],stats=null,ticket=0
 const axisKind=()=>+$('axes').value===1?'time':'length'
 function paint(){
  const labels=['时间','压入深度','划擦距离']
  for(const [i,o] of [...$('axes').options].entries())o.textContent=labels[i]+' / '+units.label(i?'length':'time')
  $('yUnit').textContent=units.label('force')
  if(panel.hidden||!points||!resultFrame||resultFrame.id!==cached)return
  const el=$('chart'),g=el.getContext('2d'),W=el.clientWidth,H=el.clientHeight
  el.width=W*devicePixelRatio;el.height=H*devicePixelRatio;g.scale(devicePixelRatio,devicePixelRatio)
  const axis=+$('axes').value,all=stats?stats.curve:points,rows=axis===3?all.filter(p=>p[7]==='划擦'):all
  $('meanUnit').textContent=units.label(axisKind())
  coords=[]
  if(!rows.length){$('forceReadout').textContent='没有该阶段的记录';return}
  let xmin=Infinity,xmax=-Infinity,ymin=0,ymax=0,nearest=rows[0]
  for(const r of rows){
   xmin=Math.min(xmin,r[axis]);xmax=Math.max(xmax,r[axis]);const lo=(r[8]||0),hi=(r[9]||0);ymin=Math.min(ymin,r[4]-lo,r[5]-hi);ymax=Math.max(ymax,r[4]+lo,r[5]+hi)
   if(Math.abs(r[0]-resultFrame.step)<Math.abs(nearest[0]-resultFrame.step))nearest=r
  }
  const X=x=>71+(x-xmin)/(xmax-xmin||1)*(W-108),Y=y=>9+(ymax-y)/(ymax-ymin||1)*(H-30)
  if(stats){
   const used=rows.filter(r=>r[7]===stats.stage||!stats.stage),a=Math.max(xmin,unitValue($('meanFrom'))??-Infinity,used.length?Math.min(...used.map(r=>r[axis])):xmin),b=Math.min(xmax,unitValue($('meanTo'))??Infinity,used.length?Math.max(...used.map(r=>r[axis])):xmax)
   if(b>a){g.fillStyle='#fff3b0';g.fillRect(X(a),9,X(b)-X(a),H-30)}
  }
  g.font='11px Segoe UI';g.fillStyle='#435973';g.textAlign='right'
  for(let i=0;i<3;i++){
   const v=ymin+(ymax-ymin)*i/2
   g.fillText(units.fmt('force',v,3),66,Y(v)+4);g.fillStyle='#e0e9f1';g.fillRect(71,Y(v),W-108,1);g.fillStyle='#435973'
  }
  g.textAlign='center'
  for(let i=0;i<=4;i++){const v=xmin+(xmax-xmin)*i/4;g.fillText(units.fmt(axis===1?'time':'length',v,3),X(v),H-3)}
  for(const k of [4,5]){
   g.strokeStyle=k===4?'#1f63cf':'#db721c';g.lineWidth=1.4;g.beginPath()
   for(const r of rows){g.lineTo(X(r[axis]),Y(r[k]));coords.push([X(r[axis]),Y(r[k]),r[0]])}
   g.stroke();if(stats)errorBars(g,rows,k,axis,X,Y)
   g.fillStyle=g.strokeStyle;g.beginPath();g.arc(X(nearest[axis]),Y(nearest[k]),4,0,Math.PI*2);g.fill()
  }
  $('forceReadout').textContent=nearest[7]+' · 步 '+nearest[0]+'　Fz '+qty('force',nearest[4])+'　−Fx '+qty('force',nearest[5])+'　点击曲线跳转至最近帧'
 }
 // Bars show the deviation between repeats. They are thinned to 24 px so that caps stay separate; the CSV holds every step.
 function errorBars(g,rows,k,axis,X,Y){
  let last=k===4?-Infinity:X(rows[0][axis])-12
  for(const r of rows){
   const sd=r[k+4],x=X(r[axis])
   if(sd==null||x-last<24)continue
   last=x;g.beginPath()
   g.moveTo(x,Y(r[k]-sd));g.lineTo(x,Y(r[k]+sd))
   for(const y of [r[k]-sd,r[k]+sd]){g.moveTo(x-3,Y(y));g.lineTo(x+3,Y(y))}
   g.stroke()
  }
 }
 function table(){
  const box=$('meanTable');box.hidden=!stats;if(!stats)return
  const f=(v,d=4)=>units.fmt('force',v,d),num=(v,d=3)=>v==null?'—':String(+v.toPrecision(d)),unit=' / '+units.label('force'),T=stats.total
  const cells=(tag,row)=>'<tr>'+row.map(v=>'<'+tag+'>'+v+'</'+tag+'>').join('')+'</tr>'
  const pm=(s,show)=>show(s.mean)+(s.sd==null?'':' ± '+show(s.sd,2))
  box.innerHTML='<table>'+cells('th',['次序','随机种子','Fz'+unit,'前后半段差'+unit,'−Fx'+unit,'前后半段差'+unit,'−Fx / Fz'])+
   stats.runs.map(r=>cells('td',[r.index,r.seed??'—',f(r.fz.mean),f(r.fz.drift,2),f(r.fx.mean),f(r.fx.drift,2),num(r.ratio)])).join('')+
   cells('td',['平均','n = '+T.n,pm(T.fz,f),'',pm(T.fx,f),'',pm(T.ratio,num)])+'</table><p></p>'
  const first=stats.runs[0]
  box.querySelector('p').textContent=(stats.stage?'统计阶段 '+stats.stage+'，':'')+units.fmt('time',first.start)+' – '+units.fmt('time',first.end)+' '+units.label('time')+'，每次 '+first.samples+' 条记录。'+
   (T.n<2?'只有一次计算，无法给出重复误差。':'± 为各次平均值之间的标准差（n − 1）。')+(T.n<stats.planned?'计划 '+stats.planned+' 次，已完成 '+T.n+' 次。':'')+'前后半段差较大说明该区间尚未稳定。'
 }
 async function refresh(){
  const n=++ticket
  $('meanWindow').hidden=!$('meanOn').checked
  if(!$('meanOn').checked){stats=null;table();paint();return}
  try{
   const d=await api('loadStats',{id:cached,axis:['','time','depth','distance'][+$('axes').value],from:unitValue($('meanFrom')),to:unitValue($('meanTo'))})
   if(n!==ticket||!panel.isConnected)return
   stats=d;warn('');table();paint()
  }catch(e){if(n===ticket){stats=null;table();paint();warn(e)}}
 }
 for(const id of ['meanFrom','meanTo'])$(id).onchange=refresh
 $('meanOn').onchange=refresh
 $('chart').onclick=e=>{
  if(!coords.length||!resultFrame)return
  const dist=a=>(a[0]-e.offsetX)**2+(a[1]-e.offsetY)**2
  const t=coords.reduce((a,b)=>dist(a)<dist(b)?a:b)[2],steps=resultFrame.steps
  jump(steps.reduce((k,v,j)=>Math.abs(v-t)<Math.abs(steps[k]-t)?j:k,0))
 }
 $('axes').onchange=()=>{for(const id of ['meanFrom','meanTo'])bindValue($(id),axisKind(),null);refresh()}
 $('loadPlot').onclick=async()=>{
  if(!panel.hidden){panel.hidden=true;return}
  if(!resultFrame)return
  const id=resultFrame.id
  try{
   const d=await api('loads',{id})
   if(resultFrame?.id!==id||!panel.isConnected)return
   points=d.points;cached=id;panel.hidden=false;if($('groove'))$('groove').hidden=true;stats=null;$('meanOn').checked=false
   $('forceGroup').textContent=d.beam?'氩离子合力　':'磨粒合力　'
   $('axes').value=d.indent?'2':'1';$('axes').options[1].disabled=!!d.beam;$('axes').options[2].disabled=d.indent||d.beam;$('axes').onchange()
  }catch(e){warn(e)}
 }
 $('loadCSV').onclick=()=>api(stats?'loadStats':'loads',{id:cached,save:true,units:units.spec,axis:['','time','depth','distance'][+$('axes').value],from:unitValue($('meanFrom')),to:unitValue($('meanTo'))}).then(r=>{$('forceReadout').textContent='已保存到任务目录 · '+r.filename+(r.table?' · '+r.table:'')}).catch(warn)
 panel.paint=()=>{if(stats)table();for(const id of ['meanFrom','meanTo'])if($(id).dataset.dimension)bindValue($(id),axisKind(),unitValue($(id)));paint()}
}
