const assert=require('node:assert/strict'),fs=require('node:fs')
const C=require('./colormap')
// Anchor colours and end clamping of the sequential map
assert.equal(C.at(0),'#001e96');assert.equal(C.at(1),'#ffe100')
assert.equal(C.at(-3),'#001e96');assert.equal(C.at(9),'#ffe100')
assert.equal(C.table.length,256)
for(const [t,hex] of C.stops){
 const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))
 const a=rgb(C.at(t)),b=rgb(hex)
 // one table step may separate a stop from the nearest of 256 levels
 assert(a.every((v,i)=>Math.abs(v-b[i])<=3),t+' '+C.at(t)+' '+hex)
}
// Lightness increases from low to high values, so the map survives greyscale printing up to the yellow plateau
const luma=h=>[.2126,.7152,.0722].reduce((s,w,i)=>s+w*(parseInt(h.slice(1+2*i,3+2*i),16)/255)**2.2,0)
for(let i=1;i<=188;i++)assert(luma(C.table[i])>=luma(C.table[i-1])-1e-9,'level '+i)
// The map holds no red. The short, pale step between sky blue and light yellow is the only near-neutral part.
// The categories hold neither red nor green.
const hue=h=>{const [r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),M=Math.max(r,g,b),d=M-Math.min(r,g,b);if(d<.12)return null;return 60*(M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4)}
for(const h of C.table){const v=hue(h);assert(v===null||v>=45&&v<=240,h+' hue '+v)}
for(const h of C.palette){const v=hue(h);assert(v===null||v>=15&&v<=70||v>=175&&v<=345,h+' hue '+v)}
assert.equal(new Set(C.palette).size,12)
assert(C.css.startsWith('linear-gradient(90deg,#001e96 0%'))
// The old rainbow must not return in the views
for(const f of ['research.js','view.js'])assert(!/hsl\('\+\(22\d-22\d\*/.test(fs.readFileSync(__dirname+'/'+f,'utf8')),f)
console.log('Blue-yellow map, category colours and removal of the rainbow passed.')
