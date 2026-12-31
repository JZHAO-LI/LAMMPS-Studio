// Mean cross-section behind the abrasive with groove and pile-up areas and f_ab for every repeat.
function loadGroove(){
 const panel=document.createElement('div');let cached,data,scale
 $('moduleBar').insertAdjacentHTML('beforeend','<button id="groovePlot">沟槽与 f_ab</button>')
 panel.id='groove';panel.hidden=true
 $('transport').before(panel)
 panel.innerHTML='<div class="row"><small><b style="color:#0050ff">■</b> 沟槽　<b style="color:#ffe100;-webkit-text-stroke:.6px #7a6a00">■</b> 堆积　横轴为横向位置 Y，纵轴为平均高度 / <span id="grooveUnit"></span></small><button id="grooveCSV">导出 CSV</button></div><canvas id="grooveChart"></canvas><small id="grooveReadout"></small><div id="grooveTable"></div>'
 function draw(){
  const el=$('grooveChart'),g=el.getContext('2d'),W=el.clientWidth,H=el.clientHeight,line=data.profile
  el.width=W*devicePixelRatio;el.height=H*devicePixelRatio;g.scale(devicePixelRatio,devicePixelRatio)
  const z=line.map(v=>v[1]),lo=Math.min(0,...z),hi=Math.max(0,...z),y0=line[0][0],y1=line.at(-1)[0]
  const X=y=>71+(y-y0)/(y1-y0||1)*(W-108),Y=v=>9+(hi-v)/(hi-lo||1)*(H-30)
  scale={X,line}
  for(const [color,part] of [['#0050ff',v=>Math.min(0,v)],['#ffe100',v=>Math.max(0,v)]]){
   g.fillStyle=color;g.beginPath();g.moveTo(X(y0),Y(0));for(const v of line)g.lineTo(X(v[0]),Y(part(v[1])));g.lineTo(X(y1),Y(0));g.fill()
  }
  g.lineWidth=1.4;g.strokeStyle='#111';g.beginPath();for(const v of line)g.lineTo(X(v[0]),Y(v[1]));g.stroke()
  g.lineWidth=1;g.strokeStyle='#435973';g.beginPath();g.moveTo(71,Y(0));g.lineTo(W-37,Y(0));g.stroke()
  g.font='11px Segoe UI';g.fillStyle='#435973';g.textAlign='right'
  for(const v of [lo,0,hi])if(v===0||Math.abs(Y(v)-Y(0))>12)g.fillText(units.fmt('length',v,3),66,Y(v)+4)
  g.textAlign='center';for(let i=0;i<=4;i++){const v=y0+(y1-y0)*i/4;g.fillText(units.fmt('length',v,3),X(v),H-3)}
 }
 function table(){
  const T=data.total,own=data.runs.find(r=>r.id===data.own),area=v=>units.fmt('area',v,4),num=(v,d=3)=>v==null?'—':String(+v.toPrecision(d)),unit=' / '+units.label('area')
  const cells=(tag,row)=>'<tr>'+row.map(v=>'<'+tag+'>'+v+'</'+tag+'>').join('')+'</tr>'
  $('grooveTable').innerHTML='<table>'+cells('th',['次序','随机种子','沟槽面积'+unit,'堆积面积'+unit,'f_ab'])+
   data.runs.map(r=>cells('td',[r.index,r.seed??'—',area(r.groove),area(r.pile),num(r.fab)])).join('')+
   cells('td',['平均','n = '+T.n,'','',num(T.mean)+(T.sd==null?'':' ± '+num(T.sd,2))])+'</table><p></p>'
  $('grooveTable').querySelector('p').textContent='末帧磨粒后方 X '+units.fmt('length',own.x0,4)+' – '+units.fmt('length',own.x1,4)+' '+units.label('length')+' 的平均截面。f_ab = (沟槽面积 − 堆积面积) / 沟槽面积，0 为犁耕，1 为切削，负值表示堆积多于沟槽。'+
   (T.n<2?'只有一次计算，无法给出重复误差。':'± 为各次计算之间的标准差（n − 1）。')+(T.n<data.planned?'计划 '+data.planned+' 次，已完成 '+T.n+' 次。':'')+(data.runs.some(r=>r.edge)?'截面两侧未回到原始表面，请加宽模型。':'')
 }
 const show=()=>{$('grooveUnit').textContent=units.label('length');table();draw()}
 panel.paint=()=>{if(panel.hidden)return;if(resultFrame?.id!==cached){panel.hidden=true;return}show()}
 $('groovePlot').onclick=async()=>{
  if(!panel.hidden){panel.hidden=true;return}
  if(!resultFrame)return
  const id=resultFrame.id
  try{
   const d=await api('groove',{id})
   if(resultFrame?.id!==id||!panel.isConnected)return
   data=d;cached=id;panel.hidden=false;$('plot').hidden=true;$('grooveReadout').textContent='';warn('');show()
  }catch(e){warn(e)}
 }
 $('grooveChart').onmousemove=e=>{
  const v=scale.line.reduce((a,b)=>Math.abs(scale.X(a[0])-e.offsetX)<Math.abs(scale.X(b[0])-e.offsetX)?a:b)
  $('grooveReadout').textContent='Y '+qty('length',v[0])+'　平均高度 '+qty('length',v[1])
 }
 $('grooveCSV').onclick=()=>api('groove',{id:cached,save:true,units:units.spec}).then(r=>{$('grooveReadout').textContent='已保存到任务目录 · '+r.filename+' · '+r.table}).catch(warn)
}
