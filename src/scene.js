import { course, road, pointAt, corners, outside } from './simulation.js'
import { surface, ink, tar, white, mint, gold, red, pine, grass } from './pixels.js'

// How far a course reaches along the approach and across it.
function reach(track) {
  let {finishX:x,finish:y}=track
  if(track.second) for(let s=0;s<corners(track);s+=4) {
    const [px,py]=pointAt(track,s,0)
    x=Math.max(x,px)
    y=Math.max(y,py)
  }
  return [x,y]
}

export function layout(portrait,track=course,fixed=false,width=portrait?180:320,height=portrait?320:180) {
  const ox=Math.floor((width-(portrait?180:320))/2), oy=Math.floor((height-(portrait?320:180))/2)
  const [far,deep]=reach(track)
  const right=track.direction<0
  // Leave room for the race HUD above and below a stationary course.
  const scale=fixed?Math.min((portrait?100:76)/deep,(portrait?154:210)/(far-track.start)):
    track===course?1:Math.min(0.97, (portrait?116:99)/deep,215/(far-track.start))
  // Leave room for the far flag below Help on portrait right-handers.
  const end=portrait && right?241:256
  const start=fixed?(portrait?58:Math.round(150-(far-track.start)*scale/2)):
    track===course?32:Math.min(75,end-Math.round((far-track.start)*scale))
  const base=fixed?(portrait?(right?40:140):(right?53:129)):
    track===course?(portrait?125:122):portrait?(right?33:147):(right?27:129)
  function project(x, y) {
    const along=start+Math.round((x-track.start)*scale)
    const across=base-Math.round(y*scale)
    return portrait ? [across+ox, 305-along+oy] : [along+ox,across+oy]
  }
  function world(x, y) {
    x-=ox
    y-=oy
    return [track.start+((portrait?305-y:x)-start)/scale,(base-(portrait?x:y))/scale]
  }
  return { width, height, ox, oy, portrait, project, world, scale, track }
}

function forest(p, view, random) {
  const {pixel,box,line} = p
  // Measure clearance in screen pixels beyond the striped barriers.
  const distance = (x,y) => (Math.abs(road(...view.world(x,y),view.track).offset)-30)*view.scale
  function tree(x,y,r) {
    for(let i=-3;i<=3;i++) box(x-r+Math.abs(i)+3,y+i,2*r+3-2*Math.abs(i),1,pine)
    box(x-1,y-8,4,9,ink)
    for (let layer=0;layer<3;layer++) {
      const w = r-2*layer
      const bottom = y-3-Math.round(layer*r*0.7)
      for(let i=0;i<=w+2;i++) {
        const left = x-Math.floor(i*0.8)
        const row = bottom-w-2+i
        const len = 2*(x-left)+1
        box(left,row,len,1,ink)
        if(i<w+1) {
          box(left,row,Math.max(1,len-2),1,pine)
          if (i%4!==0 && i>1) box(left,row,Math.ceil(i/3),1,grass)
        }
      }
      box(x-w+1,bottom,2,2,ink)
      box(x+1,bottom,3,2,ink)
      line(x-2,bottom-2,x-4,bottom,pine)
    }
  }
  for(let i=0;i<p.width*p.height/105;i++) {
    const x=random(p.width),y=random(p.height)
    if(distance(x,y)<3) continue
    if(random(10)===0) {
      box(x,y,6,2,pine)
      box(x+1,y-2,4,3,tar)
      box(x+1,y-2,2,1,white)
    } else {
      line(x,y,x-1,y-2,pine)
      pixel(x+2,y-1,pine)
      if(random(5)===0) pixel(x-1,y-2,white)
    }
  }
  for(let y=2;y<p.height+24;y+=15) {
    for(let x=-8;x<p.width+12;x+=18) {
      const tx = x+random(9), ty=y+random(8)
      const radius = 7+random(5)
      if(distance(tx,ty)<8 || distance(tx,ty-2*radius)<2 ||
        distance(tx,ty-3*radius)<1 || random(10)<2) continue
      tree(tx,ty,radius)
    }
  }
}

function track(p,view,random) {
  const {exit,arc:first,second,halfWidth:hw,wet,bumps,kerb}=view.track
  const arc=corners(view.track)
  for(let y=0;y<p.height;y++) for(let x=0;x<p.width;x++) {
    const [wx,wy]=view.world(x,y)
    const at=road(wx,wy,view.track), s=at.s
    const offset=at.offset*outside(view.track,s)
    const d = Math.abs(offset)+18-hw
    const bend = s > -12 && s < arc+11 && !(second && second.turn<0 && s>first+3 && s<first+second.link-3)
    const curb = bend && offset < 0
    const stripe = Math.floor((s+12)/(curb ? 9 : 7))%2 === 0
    let c = grass
    if (d < 18) {
      c = tar
      if(random(540)===0) c=ink
      if(wet && Math.sin(wx*0.31+Math.sin(wy*0.23)*2)+Math.sin(wy*0.47-wx*0.11)>1.1) c=pine
      if(wet && random(130)===0) c=white
      if(bumps && s>-bumps[0] && s<-bumps[1] && Math.floor(s+400)%4===0) c=ink
      if(s>=arc+exit && s<arc+exit+6)
        c = (Math.floor(offset/3)+Math.floor((s-arc-exit)/3))%2 ? ink : white
    } else if (d < 19) c = white
    else if (curb && d < 23) c = kerb ? (stripe ? gold : ink) : stripe ? red : white
    else if (d < (curb ? 24 : 20)) c = ink
    else if (d < (curb ? 26 : 22)) c = pine
    else if (offset>0 && d>=25 && d<31) {
      c = d<26 || d>=30 ? ink : d>=29 ? pine : (stripe ? white : red)
    } else if (random(33)===0) c=pine
    p.pixel(x,y,c)
  }
}

function signs(p,view,boards) {
  const {project,portrait,track:t}=view
  const {bend,direction:dir,sin,cos,arc,second}=t
  const {box,pixel,text}=p
  for (const n of boards ? [100,60,30] : []) {
    const [x,y]=project(bend-n,dir*(view.scale>1?26:30))
    const w = n===100 ? 11 : 8
    box(x-1,y+5,3,5,ink)
    box(x-w,y-6,2*w+1,13,ink)
    box(x-w+1,y-5,2*w-1,10,n===60?red:white)
    text(n,x-w+3,y-4,n===60?white:ink)
  }
  // A pair of flags straddles the finish stripe.
  for (const side of [-1,1]) {
    const [x,y]=project(t.finishX+side*21*sin+3*cos,dir*(t.finish-side*21*cos+3*sin))
    const fly = portrait ? -dir : side
    const top=(portrait?side<0:dir<0) ? y+1 : y-14
    box(x-1,Math.min(y,top),2,16,ink)
    for(let i=0;i<14;i++) {
      const left=x+i*fly, row=top+(i>6?1:0)
      box(left,row,1,11,ink)
      for(let j=0;j<9;j++) if(i>0 && i<13 && (Math.floor((i-1)/3)+Math.floor(j/3))%2===0)
        pixel(left,row+1+j,white)
    }
  }
  const last=second && arc+second.link
  const spots=second ? [[arc*0.4,1],[arc*0.7,1],[last+second.arc*0.4,second.turn],[last+second.arc*0.7,second.turn]] :
    [[arc*0.35,1],[arc*0.54,1],[arc*0.73,1]]
  for (const [s,turn] of spots) {
    const [wx,wy]=pointAt(t,s,36*turn)
    const [x,y] = project(wx,dir*wy)
    const left=dir*turn>0
    box(x-1,y+4,3,4,ink)
    box(x-8,y-6,17,13,ink)
    box(x-7,y+6,15,1,tar)
    for (let i=-4;i<=4;i++) {
      const dx=Math.abs(i)
      for (const shift of [-5,1]) {
        box(x+shift+(left?dx:4-dx),y+i,3,1,gold)
      }
    }
  }
  for(const [s,turn] of second?[[arc/2,1],[last+second.arc/2,second.turn]]:[[arc/2,1]]) {
    const [wx,wy]=pointAt(t,s,-31*turn)
    const [ax,ay]=project(wx,dir*wy)
    for(let i=-5;i<=5;i++) {
      const w=5-Math.abs(i)
      box(ax-w,ay+i,2*w+1,1,ink)
      if (w>0) box(ax-w+1,ay+i,2*w-1,1,mint)
      if (w>2) box(ax-w+3,ay+i,2*w-5,1,ink)
    }
  }
}

export function scenery(view,boards=true) {
  const {start,direction}=view.track
  const p = surface(view.width,view.height)
  let seed = 8401
  const random = n => {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0
    return Math.floor(seed/4294967296*n)
  }
  track(p,view,random)
  forest(p,view,random)
  signs(p,view,boards)
  // White grid brackets surround the rolling start.
  for(const side of [-1,1]) {
    const y=-5*direction
    for(const end of [-1,1]) {
      const [a,b]=view.project(start+end*14,y+9*side)
      p.line(a,b,...view.project(start+end*7,y+9*side),white)
      p.line(a,b,...view.project(start+end*14,y+5*side),white)
    }
  }
  return p
}

const sprite = [
  '  ##  ####     ####   ',
  ' ####ooooooooooooo##  ',
  ' #rooo#wwwwww##oooow# ',
  ' #ro###oooooo###ooow# ',
  ' ##o#t#oooooo#wt#oooo#',
  ' ##o#t#oo##oo#tt#owwo#',
  ' ##o#t#ooo#oo#tt#owwo#',
  ' ##o#t#ooo#oo#tt#oooo#',
  ' #ro###oooooo###ooow# ',
  ' #rooo#########oooow# ',
  ' ####ooooooooooooo##  ',
  '  ##  ####     ####   '
]
const paint = {'#':ink,o:gold,w:white,r:red,t:tar}
export function drawCar(p, view, car) {
  const [x,y] = view.project(car.x, car.y)
  const angle = car.heading + (view.portrait ? Math.PI/2 : 0)
  const cos=Math.cos(angle),sin=Math.sin(angle)
  for(let j=-12;j<=12;j++) for(let i=-12;i<=12;i++) {
    const u=Math.round(i*cos-j*sin)+11, v=Math.round(i*sin+j*cos)+6
    const cell=sprite[v]?.[u]
    if (paint[cell]===undefined) continue
    p.pixel(x+i+1,y+j+2,ink)
  }
  for(let j=-12;j<=12;j++) for(let i=-12;i<=12;i++) {
    const u=Math.round(i*cos-j*sin)+11, v=Math.round(i*sin+j*cos)+6
    const cell=sprite[v]?.[u]
    if (paint[cell]===undefined) continue
    p.pixel(x+i,y+j,paint[cell])
    if (car.inputs.length===1 && u===1 && (v===2||v===9)) p.box(x+i-1,y+j-1,3,3,red)
  }
}

export function path(p, view, points, c, dashed = false, fraction = 1) {
  let last, distance=0
  for (let i=0;i<points.length*fraction;i++) {
    const pt=points[i]
    const pos = view.project(...pt)
    if (last) {
      distance+=Math.hypot(pos[0]-last[0],pos[1]-last[1])
      if (!dashed || distance%10<6) {
        p.line(...last,...pos,c)
        if (dashed) {
          p.line(last[0]+1,last[1],pos[0]+1,pos[1],c)
          p.line(last[0],last[1]+1,pos[0],pos[1]+1,c)
        }
      }
    }
    last = pos
  }
  return last
}
