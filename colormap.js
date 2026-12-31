// One place for every colour that encodes data. Blue to yellow stays readable with red-green colour blindness.
const StudioColors=(()=>{
 const stops=[[0,'#001e96'],[.30,'#0050ff'],[.55,'#3caaff'],[.74,'#fff59a'],[1,'#ffe100']]
 const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))
 function mix(t){
  let k=1
  while(k<stops.length-1&&t>stops[k][0])k++
  const [a,from]=stops[k-1],[b,to]=stops[k],f=(t-a)/(b-a),p=rgb(from),q=rgb(to)
  return '#'+p.map((v,i)=>Math.round(v+(q[i]-v)*f).toString(16).padStart(2,'0')).join('')
 }
 const table=Array.from({length:256},(_,i)=>mix(i/255))
 const at=t=>table[Math.round(255*Math.min(1,Math.max(0,t)))]
 const css='linear-gradient(90deg,'+stops.map(([t,c])=>c+' '+100*t+'%').join(',')+')'
 // Twelve categories without red or green. Every pair keeps an OKLab distance of at least 11 for
 // simulated protanopia and deuteranopia (Machado 2009) and 18 for normal vision. Slot 0 is "unmatched".
 const palette=['#8492a8','#99ffff','#ff5500','#a329a3','#005566','#ffe100','#0050ff','#ff66ff','#521429','#ebadcc','#8e4d0b','#000066']
 const axes={x:'#ff5500',y:'#a329a3',z:'#0050ff'}
 return {stops,table,at,css,palette,axes}
})()
if(typeof module!=='undefined')module.exports=StudioColors
