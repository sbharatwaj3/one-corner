import { course, road, pointAt, corners, outside, toMap, fromMap, onMap } from './simulation.js'
import { surface, ink, tar, white, mint, gold, red, pine, grass } from './pixels.js'

// The part of a view that belongs to one leg of a linked run.
function legView(view,leg) {
  if(!leg.place) return view
  return {...view,track:leg,project:(x,y)=>view.project(...toMap(leg,x,y)),
    world:(x,y)=>fromMap(leg,...view.world(x,y))}
}

// The road nearest to a point on the map: which leg, how far along, how far out.
function finder(track) {
  const {legs}=track
  if(!legs) return (x,y)=>({leg:track,...road(x,y,track)})
  // Each leg stops at the line where the next one takes over.
  const parts=legs.map((leg,i)=>({leg,x:leg.place[0],y:leg.place[1],cos:Math.cos(leg.place[2]),sin:Math.sin(leg.place[2]),
    from:-leg.approach-(i?0:170),to:corners(leg)+leg.exit+(leg===legs.at(-1)?170:0)}))
  return (x,y)=>{
    let leg=legs[0],s=0,offset=Infinity
    for(const part of parts) {
      const dx=x-part.x, dy=y-part.y
      const at=road(part.leg.start+dx*part.cos+dy*part.sin,dy*part.cos-dx*part.sin,part.leg)
      if(at.s>=part.from && at.s<=part.to && Math.abs(at.offset)<Math.abs(offset)) {
        leg=part.leg
        s=at.s
        offset=at.offset
      }
    }
    return {leg,s,offset}
  }
}

// Points along the middle of every leg, to fit a linked run on the screen.
export function outline(track) {
  return track.legs.flatMap(leg=>{
    const points=[]
    for(let s=-leg.approach;s<=corners(leg)+leg.exit;s+=8) {
      const [x,y]=pointAt(leg,s,0)
      points.push(toMap(leg,x,leg.direction*y))
    }
    return points
  })
}
export function bounds(points) {
  const [xs,ys]=[0,1].map(i=>points.map(p=>p[i]))
  return [Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)]
}

// A linked run is far bigger than the screen. Fit all of it beside the panels.
function overview(portrait,track,width,height) {
  const [x0,x1,y0,y1]=bounds(outline(track))
  const area=portrait?[114,34,46,238]:[232,40,72,106]
  const ox=portrait?Math.floor((width-180)/2):width-320, oy=Math.floor((height-(portrait?320:180))/2)
  const [across,up]=portrait?[y1-y0,x1-x0]:[x1-x0,y1-y0]
  const scale=Math.min(area[2]/across,area[3]/up)
  const cx=ox+area[0]+area[2]/2, cy=oy+area[1]+area[3]/2, mx=(x0+x1)/2, my=(y0+y1)/2
  const project=(x,y)=>portrait?[Math.round(cx-(y-my)*scale),Math.round(cy-(x-mx)*scale)]:
    [Math.round(cx+(x-mx)*scale),Math.round(cy-(y-my)*scale)]
  const world=(x,y)=>portrait?[mx-(y-cy)/scale,my-(x-cx)/scale]:[mx+(x-cx)/scale,my-(y-cy)/scale]
  return {width,height,ox,oy,portrait,project,world,scale,track,mini:true}
}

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
  if(track.legs) return overview(portrait,track,width,height)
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
  const find = finder(view.track)
  // Measure clearance in screen pixels beyond the striped barriers.
  const distance = (x,y) => (Math.abs(find(...view.world(x,y)).offset)-30)*view.scale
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
  const {halfWidth:hw,wet,kerb,legs}=view.track
  const find=finder(view.track), last=legs?.at(-1) ?? view.track
  // Most of a linked map is forest. Skip whole 8 x 8 blocks far from the road.
  const row=Math.ceil(p.width/8), far=legs && Array.from({length:row*Math.ceil(p.height/8)},(_,i)=>
    Math.abs(find(...view.world(i%row*8+4,Math.floor(i/row)*8+4)).offset)>40)
  for(let y=0;y<p.height;y++) for(let x=0;x<p.width;x++) {
    if(far?.[(y>>3)*row+(x>>3)]) {
      p.pixel(x,y,random(33)===0?pine:grass)
      continue
    }
    const [wx,wy]=view.world(x,y)
    const at=find(wx,wy), s=at.s
    const {exit,arc:first,second,bumps}=at.leg, arc=corners(at.leg)
    const offset=at.offset*outside(at.leg,s)
    const d = Math.abs(offset)+18-hw
    const bend = s > -12 && s < arc+11 && !(second && second.turn<0 && s>first+3 && s<first+second.link-3)
    const curb = bend && offset < 0
    const stripe = Math.floor((s+12)/(curb ? 9 : 7))%2 === 0
    let c = grass
    if (d < 18) {
      c = tar
      if(wet && Math.sin(wx*0.31+Math.sin(wy*0.23)*2)+Math.sin(wy*0.47-wx*0.11)>1.1) c=pine
      if(wet && random(130)===0) c=white
      if(bumps && s>-bumps[0] && s<-bumps[1] && Math.floor(s+400)%4===0) c=ink
      if(at.leg!==last) {
        if(s>=arc+exit-2) c=mint
      } else if(s>=arc+exit && s<arc+exit+6)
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

function signs(p,view,boards,flags=true) {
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
  if(flags) for (const side of [-1,1]) {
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

// A red line across the road where the cue line brakes, for every corner.
export function brakeLines(p,view,{track,trace,inputs,legs}) {
  for(const [i,leg] of (track.legs ?? [track]).entries()) {
    const x=legs?legs[i].marks[0]?.[0]:trace[Math.round(inputs[0]/4)]?.[0]
    if(x===undefined) continue
    const {project}=legView(view,leg), hw=leg.halfWidth-1
    for(let d=0;d<=2.5;d+=0.5) p.line(...project(x+d,-hw),...project(x+d,hw),red)
  }
}

// At this size only the shape of the road matters.
function ribbon(p,view,random) {
  const find=finder(view.track), {legs}=view.track
  for(let y=0;y<p.height;y++) for(let x=0;x<p.width;x++) {
    const {leg,s,offset}=find(...view.world(x,y)), d=Math.abs(offset)*view.scale
    const beyond=(leg===legs[0] && s<-leg.approach-8) || (leg===legs.at(-1) && s>corners(leg)+leg.exit)
    p.pixel(x,y,d<3 && !beyond?tar:d<4 && !beyond?white:d<5 && !beyond?ink:random(33)===0?pine:grass)
  }
}

// Number each corner on its outside, where the road never runs.
export function numbers(p,view,color=()=>white) {
  view.track.legs.forEach((leg,i)=>{
    const [x,y]=pointAt(leg,leg.arc/2,9/view.scale+6)
    const [u,v]=legView(view,leg).project(x,leg.direction*y)
    p.box(u-5,v-6,11,13,ink)
    p.text(i+1,u-2,v-3,color(i))
  })
}

export function scenery(view,boards=true) {
  const {start,direction}=view.track
  const p = surface(view.width,view.height)
  let seed = 8401
  const random = n => {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0
    return Math.floor(seed/4294967296*n)
  }
  if(view.mini) {
    ribbon(p,view,random)
    forest(p,view,random)
    const leg=view.track.legs.at(-1), end=legView(view,leg).project(leg.finishX,leg.direction*leg.finish)
    for(let i=0;i<9;i++) p.box(end[0]-3+i%3*2,end[1]-3+Math.floor(i/3)*2,2,2,i%2?ink:white)
    return p
  }
  track(p,view,random)
  forest(p,view,random)
  const legs=view.track.legs ?? [view.track]
  for(const leg of legs) signs(p,legView(view,leg),boards,leg===legs.at(-1))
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
  car = car.track ? onMap(car) : car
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
