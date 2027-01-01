import { ink, white, tar, pine, grass, gold, red } from './pixels.js'

// The title view looks down the pass from behind the same amber car.
// It fills the whole screen: the art keeps to the right-hand edge, and the
// sky, hills and road carry on past it. The menu page p sits on top.
export function vista(page) {
  const p=page.full ?? page
  const tall=page.width===180
  const ox=p.width-180,oy=tall?page.oy-21:page.oy
  const box=(x,y,w,h,c)=>p.box(x+ox,y+oy,w,h,c)
  const line=(x,y,u,v,c)=>p.line(x+ox,y+oy,u+ox,v+oy,c)
  function shape(color,...points) {
    const ys=points.filter((_,i)=>i%2)
    for(let y=Math.ceil(Math.min(...ys));y<Math.max(...ys);y++) {
      const edges=[]
      for(let i=0,j=points.length-2;i<points.length;j=i,i+=2) {
        const a=points[i+1],b=points[j+1]
        if((a>y)!==(b>y)) edges.push(Math.round(points[i]+(points[j]-points[i])*(y-a)/(b-a)))
      }
      edges.sort((a,b)=>a-b)
      for(let i=0;i<edges.length;i+=2) box(edges[i],y,edges[i+1]-edges[i],1,color)
    }
  }
  let seed=31
  function rand(n) {
    seed=seed*16807%2147483647
    return Math.floor(seed*n/2147483647)
  }
  p.data.fill(gold)
  p.box(0,0,p.width,oy+18,red)
  for(const [x,y,w] of [[41,17,55],[85,18,29],[148,19,30],[0,22,71],[32,23,45],[39,27,16]]) box(x,y,w,1,red)
  const sy=tall?43:37
  for(const [x,y,w] of [[68,30,18],[56,32,39],[147,42,22],[129,44,51],[82,51,21]]) box(x,y,w,1,white)
  shape(tar,0,58,35,50,63,38,78,51,84,49,101,62,109,58,115,62,132,50,138,52,164,34,180,49,180,95,0,95)
  shape(white,48,45,63,38,78,51,66,46,68,50,60,43,54,47,56,44)
  shape(white,141,50,164,34,158,42,154,42,150,49,151,45)
  shape(pine,0,24,28,30,52,53,59,51,76,64,88,65,102,73,130,62,137,63,180,40,180,97,0,97)
  shape(grass,0,60,44,63,78,76,95,75,115,79,180,59,180,95,0,95)
  function fir(x,y,h,c) {
    box(x-1,y-h,2,h,c)
    for(let j=1;j<h;j++) {
      const r=Math.floor(j*0.21+(j%6)*0.44)
      box(x-r,y-h+j,r*2+1,1,c)
      if(j%5===0) box(x-r-1,y-h+j+1,2,1,c)
    }
  }
  for(let x=0;x<180;x+=2) {
    const d=Math.abs(111-x)
    fir(x,86,3+rand(6)+Math.floor(d*0.28),pine)
  }
  for(let x=0;x<185;x+=4) {
    const d=Math.abs(117-x)
    fir(x,92,4+rand(6)+Math.floor(d*0.16),ink)
  }
  for(const x of [20,31,44,60,163,176,181]) fir(x,96,32+rand(39),ink)
  for(const [x,y] of [[72,37],[80,41],[88,36]]) {
    box(x,y,2,1,ink)
    box(x+2,y+1,2,1,ink)
    box(x+4,y,2,1,ink)
  }
  // Reflect the hills and trees past the left edge, then add the one sun.
  for(let y=0;y<oy+90;y++) for(let x=0;x<ox;x++) {
    const far=(ox-1-x)%360
    p.data[y*p.width+x]=p.data[y*p.width+ox+(far<180?far:359-far)]
  }
  // Stretch the sunset above the pass on tablets and tall phones.
  if(oy>12) {
    const y=Math.round(oy*0.53)
    p.box(p.width-133,y,54,1,gold)
    p.box(p.width-155,y+2,65,1,gold)
    p.box(p.width-65,y+8,30,1,gold)
  }
  for(let i=-23;i<=23;i++) {
    const r=Math.round(Math.sqrt(540-i*i))
    if(i===6 || i===13 || i===14 || i===19 || i===20) continue
    for(let x=115-r;x<115+r;x++) {
      const at=(sy+i+oy)*p.width+x+ox
      if(p.data[at]===gold || p.data[at]===red) p.data[at]=white
    }
  }
  // The road runs on to the left at the same slopes.
  const L=-ox, bottom=p.height-oy
  p.box(0,oy+90,p.width,bottom,grass)
  shape(ink,L,93-L/27,108,89,180,94,180,bottom,L,bottom)
  shape(tar,80,87,129,87,180,100,180,bottom,L,bottom,L,100-L*0.1625)
  shape(white,128,87,134,87,180,97,180,100)
  shape(white,L,101-L*0.2,70,87,83,87,L,104-L*0.205)
  // Guardrail, direction signs and the striped outside curb.
  for(let i=0;i<7;i++) box(134+7*i,86+i,2,3+i,ink)
  line(130,85,180,91,white)
  line(130,86,180,93,tar)
  for(const [x,y] of [[144,79],[164,75]]) {
    box(x-1,y,2,14,ink)
    box(x-7,y-5,15,11,ink)
    for(let j=-3;j<=3;j++) for(const k of [-5,1]) box(x+k+Math.abs(j),y+j,3,1,gold)
  }
  // Paint each curb stripe as one continuous span. Keep the asphalt
  // clear all the way to the paint, including on extra-wide screens.
  for(let x=L;x<180;x++) {
    const d=180-x, y=119+Math.floor(d*0.30), depth=11+Math.floor(d*0.05)
    box(x,y-2,1,2,ink)
    box(x,y,1,depth,Math.floor(d/22)%2?white:red)
    box(x,y+depth,1,3,ink)
    const bank=y+depth+3
    if(bank<bottom) {
      box(x,bank,1,bottom-bank,pine)
      box(x,bank,1,Math.min(bottom-bank,5+Math.floor(d/30)),grass)
    }
  }
  coupe(box,shape,tall?0:5,tall?-17:0)
  if(tall) {
    page.bleed(0,116,180,204,ink)
    page.bleed(0,116,180,2,gold)
  } else for(let y=0;y<p.height;y++) {
    const row=y-page.oy
    const width=page.ox+200-Math.floor(Math.min(row,105)*0.4+Math.max(0,row-105)*0.1)
    p.box(0,y,width,1,ink)
    p.box(width,y,3,1,gold)
    p.box(width+3,y,3,1,ink)
  }
}

function coupe(box,shape,dx,dy) {
  // Local coordinates keep the body, rubber and shadow together.
  const b=(x,y,w,h,c)=>box(x+dx,y+dy,w,h,c)
  const poly=(c,...pts)=>shape(c,...pts.map((n,i)=>n+(i%2?dy:dx)))
  poly(ink,6,151,38,139,136,116,170,121,146,132,84,152,28,156)
  poly(ink,30,121,34,109,55,102,77,85,83,83,111,81,120,84,134,97,155,101,161,106,163,122,143,127,99,144,42,148,30,140)
  poly(gold,33,121,36,111,58,104,79,87,88,85,111,83,118,86,133,99,153,102,159,107,160,120,93,139,36,140)
  poly(white,56,106,79,87,88,85,111,83,116,85,87,88,81,90,67,104)
  // Rear glass and side windows
  poly(ink,62,104,81,89,108,87,101,103)
  poly(tar,70,100,83,90,103,89,98,100)
  poly(pine,70,100,79,94,86,98,92,94,99,98,98,100)
  poly(ink,107,103,111,87,117,88,132,100)
  poly(tar,116,100,114,89,117,90,128,99)
  poly(white,119,91,127,98,125,98)
  poly(ink,129,102,130,97,138,96,139,100,133,101)
  b(132,97,5,2,gold)
  // Deep rear valance and door crease
  poly(red,33,129,97,126,158,111,159,120,92,139,35,141)
  poly(ink,35,134,95,132,157,116,157,124,94,144,36,145)
  poly(tar,37,135,89,133,84,140,43,141)
  poly(gold,98,130,153,115,144,121,102,134)
  poly(white,111,129,144,119,140,122,112,132)
  poly(ink,113,116,133,112,125,117,117,124,113,124)
  b(117,108,6,2,ink)
  poly(white,96,109,131,101,152,103,130,104,95,113)
  // Deck, twin lamp housings, bumper, plate and exhaust
  poly(ink,33,117,94,114,94,127,33,130)
  poly(gold,34,116,43,109,89,107,95,114)
  poly(white,34,115,90,112,94,114,34,117)
  poly(gold,33,130,93,127,92,132,34,135)
  for(const x of [36,46,72,82]) {
    const y=x<60?120:118
    b(x,y,9,7,red)
    b(x+1,y+1,7,2,white)
    b(x+3,y+3,3,2,ink)
  }
  b(59,121,8,2,white)
  b(52,132,20,10,ink)
  b(54,133,16,6,white)
  for(let i=0;i<5;i++) b(56+i*3,134,i===1?2:1,4,ink)
  b(78,136,9,5,white)
  b(79,137,7,3,ink)
  // Wing
  for(const x of [46,80]) b(x,103,4,9,ink)
  poly(ink,27,103,35,98,102,96,103,102,91,106,27,108)
  poly(gold,29,103,35,100,99,98,92,101)
  b(27,101,5,9,ink)
  b(93,97,8,9,ink)
  b(94,98,6,2,gold)
  // Cut the rear arch out of the fender, so the tyre sits inside the body.
  for(let x=-12;x<=12;x++) {
    const edge=130-Math.round(16*Math.sqrt(1-(x/13)**2))
    b(107+x,111,1,edge-111,gold)
    b(107+x,edge,1,140-edge,ink)
  }
  for(const [cx,cy,rx,ry] of [[45,143,9,6],[149,119,8,12],[107,130,9,14]]) {
    for(let j=-ry;j<=ry;j++) {
      const r=Math.round(rx*Math.sqrt(1-(j/ry)**2))
      b(cx-r-2,cy+j,r*2+3,1,ink)
    }
    if(cx===45) continue
    for(let j=-ry+4;j<=ry-4;j++) {
      const r=Math.round((rx-4)*Math.sqrt(1-(j/(ry-4))**2))
      b(cx-r+1,cy+j,r*2+1,1,tar)
      if(r>2) b(cx-r+2,cy+j,r*2-2,1,ink)
      if(r>3 && j<0) b(cx-r+1,cy+j,2,1,white)
    }
    for(let i=-ry+6;i<=ry-6;i++) {
      b(cx+1+Math.round(i*0.4),cy+i,2,1,tar)
      b(cx-Math.round(i*0.4),cy+i,2,1,tar)
    }
    b(cx-3,cy-1,9,2,tar)
    b(cx,cy-3,3,6,tar)
    b(cx,cy-1,2,2,gold)
  }
}
