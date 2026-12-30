import {deflateSync,crc32} from 'node:zlib'
import {writeFileSync} from 'node:fs'
import {display} from './src/ui.js'
import {colors} from './src/pixels.js'
import {dailyBook} from './src/records.js'
import {findReference} from './src/reference.js'
import {dailyCorner} from './src/daily.js'
import {Run} from './src/run.js'
const rgb=colors.map(s=>Buffer.from(s.slice(1),'hex'))
function uint(n){let b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function chunk(id,b){const d=Buffer.concat([Buffer.from(id),b]);return Buffer.concat([uint(b.length),d,uint(crc32(d))])}
function save(name,frames,n=3){
 const w=frames[0].width*n,h=frames.reduce((v,f)=>v+f.height*n,0)
 const rows=[]
 for(const f of frames) for(let j=0;j<f.height;j++){
   const row=Buffer.alloc(3*w+1)
   for(let i=0;i<w;i++)rgb[f.data[j*f.width+Math.floor(i/n)]].copy(row,i*3+1)
   for(let k=0;k<n;k++)rows.push(row)
 }
 const b=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([uint(w),uint(h),Buffer.from([8,2,0,0,0])])),chunk('IDAT',deflateSync(Buffer.concat(rows))),chunk('IEND',Buffer.alloc(0))])
 writeFileSync(name+'.png',b)
}
const book=dailyBook(null)
const number=368
const stats={runs:0}
const daily={stats,number,screen:'stats',records:book.history(number)}
for(const i of [0,1,4,6,9,10,11,12,13,18]){
  const r=dailyCorner(number-i)
  book.write(number-i,[{...r,medal:['GOLD','SILVER','BRONZE'][i%3]}])
}
const records=book.history(number)
const full={...daily,records}
const settings={screen:'settings',sound:true,reduced:false}
const reset={screen:'reset'}
const capture=(portrait,state)=>{
 const view=display(portrait)
 view.draw(state)
 return view.p
}
save('wide',[full,daily,settings,reset].map(s=>capture(false,s)))
for(const [i,s] of [{...full,selected:number-4},settings,reset,{screen:'title',temporary:true,number}].entries())
 save('tall'+i,[capture(true,s)])
const race=reference=>{
 const run=new Run(0,reference.track)
 for(const t of reference.inputs.slice(0,2))run.input(t*1000/120,t===reference.inputs[0]?'down':'up')
 run.advance(6700)
 return {run,reference,screen:'race',reduced:true}
}
const samples=[race(findReference()),race(dailyCorner(4)),race(dailyCorner(7))]
save('race',samples.map(s=>capture(false,s)))
save('race-tall',samples.map(s=>capture(true,s)),2)
