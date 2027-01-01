import {HZ,course,onMap} from './simulation.js'
import {ink,white,tar,red,gold,mint,grass,pine} from './pixels.js'
import {scenery,path,outline,bounds,brakeLines} from './scene.js'

// A fixed-scale map lets the camera scroll in whole pixels. Rotate the
// world in portrait, leaving the signs, trees and instrument panel upright.
const scale = 1.75
function atlas(portrait,track,ox,oy) {
  if(track.legs) return wide(portrait,track,ox,oy)
  const width = (portrait ? 460 : 720)+2*ox
  const height = (portrait ? 720 : 460)+2*oy
  const base=track.direction>0?320:140
  const project = (x,y) => portrait ?
    [ox+base-Math.round(y*scale),oy+720-Math.round(x*scale)] :
    [ox+Math.round(x*scale),oy+base-Math.round(y*scale)]
  const world = (x,y) => portrait ?
    [(720-y+oy)/scale,(base-x+ox)/scale] : [(x-ox)/scale,(base-y+oy)/scale]
  return {width,height,project,world,portrait,scale,track}
}

// Three corners need a bigger map, drawn a little smaller to see further ahead.
function wide(portrait,track,ox,oy) {
  const zoom=1.4, [x0,x1,y0,y1]=bounds(outline(track))
  const side=230+ox, end=230+oy
  const across=portrait?y1-y0:x1-x0, up=portrait?x1-x0:y1-y0
  const width=Math.ceil(across*zoom)+2*side, height=Math.ceil(up*zoom)+2*end
  const project=(x,y)=>portrait?[side+Math.round((y1-y)*zoom),height-end-Math.round((x-x0)*zoom)]:
    [side+Math.round((x-x0)*zoom),end+Math.round((y1-y)*zoom)]
  const world=(x,y)=>portrait?[x0+(height-end-y)/zoom,y1-(x-side)/zoom]:[x0+(x-side)/zoom,y1-(y-end)/zoom]
  return {width,height,project,world,portrait,scale:zoom,track}
}

// Follow the car from behind, whichever way the road points.
function follow(map,car,reduced,ox,oy) {
  const [u,v]=map.project(car.x,car.y), {portrait}=map
  const cos=Math.cos(car.heading), sin=Math.sin(car.heading)
  const [dx,dy]=portrait?[-sin,-cos]:[cos,-sin]
  const shake=(car.curb || car.bump) && !reduced ? [1,0,-1,0][Math.floor(car.tick/3)%4] : 0
  const x=ox+Math.round(portrait?90-34*dx:160-92*dx), y=oy+Math.round(portrait?152-82*dy:90-36*dy)+shake
  return {left:u-x,top:v-y,x,y}
}

// ox and oy centre the same framing on a larger screen.
export function camera(portrait,car,reduced=false,ox=0,oy=0) {
  const {x,y,tick,curb,bump,track=course} = car
  const right=track.direction<0
  const base=right?140:320
  const shake = (curb || bump) && !reduced ? [1,0,-1,0][Math.floor(tick/3)%4] : 0
  // Lead the car along each straight. Pan past the apex as it turns.
  const along = portrait ? 247 - (x-course.start)*0.48 : 35 + x*0.65
  const across = portrait ? (right?56:124) - 0.78*y : (right?51:109) - 0.52*y
  const left = Math.round(portrait ? base-scale*y-across : scale*x-along)
  const top = Math.round(portrait ? 720-scale*x-along : base-scale*y-across)
  return {
    left:left + (portrait ? shake : 0), top:top + (portrait ? 0 : shake),
    x: ox + Math.round(portrait ? across : along) - (portrait ? shake : 0),
    y: oy + Math.round(portrait ? along : across) - (portrait ? 0 : shake)
  }
}

const livery = [
  '     #####          #####    ',
  ' ## ######################   ',
  ' ##ooooooooooooooooooooooo## ',
  ' ##roooo#wwwwwwww##oooowwww# ',
  ' ##rooo##ooooooo####oooooww##',
  ' #oo####tooooooo#wwt##oooooo#',
  ' #oo#tt#tooooooo#tttt#oooooo#',
  ' #oo#tt#tooo##oo#tttt#oowww# ',
  ' #oo#tt#too###oo#tttt#oowww# ',
  ' #oo#tt#toooo#oo#tttt#oooooo#',
  ' #oo####tooooooo#ttt##oooooo#',
  ' ##rooo##ooooooo####oooooww##',
  ' ##roooo###########oooowwww# ',
  ' ##ooooooooooooooooooooooo## ',
  ' ## ######################   ',
  '     #####          #####    '
]
const paint = {o:gold,'#':ink,t:tar,w:white,r:red}
const rotations = 96
const frames = new Map()

// Cache the opaque pixels of each rotation and suspension pose. The
// chassis pitches over fixed axles, compressing the shadow at the nose.
function frame(angle,load,brake) {
  const index = Math.round(angle*rotations/(2*Math.PI))
  const pitch = Math.round(load*2)
  const key = index*16 + (pitch+2)*2 + Number(brake)
  if (frames.has(key)) return frames.get(key)
  const radians = index*2*Math.PI/rotations
  const cos = Math.cos(radians), sin = Math.sin(radians)
  const body = [], shadow = [], lamps = []
  for(let j=-19;j<=19;j++) for(let i=-19;i<=19;i++) {
    const u=Math.round(i*cos-j*sin)+14, v=Math.round(i*sin+j*cos)+8
    const cell=livery[v]?.[u-pitch]
    const wheel=(v===0 || v===15) && livery[v][u]==='#'
    if (!wheel && (v===0 || v===15 || paint[cell]===undefined)) continue
    const depth = 2 - Math.round((u-14)*pitch/16)
    shadow.push([i+1,j+depth,ink])
    body.push([i,j,wheel?ink:paint[cell]])
    if (brake && u-pitch>=0 && u-pitch<4 && ((v>=2 && v<=5)||(v>=10 && v<=13))) {
      lamps.push([i,j,red])
    }
  }
  const pixels = shadow.concat(body,lamps)
  frames.set(key,pixels)
  return pixels
}

function tyres(p, map, cam, skids) {
  for(const side of [-1,1]) {
    let lastTick, lx, ly
    for(const mark of skids) {
      const {x,y,heading:a,tick,slip}=mark
      const cos=Math.cos(a),sin=Math.sin(a)
      const [u,v]=map.project(x-5*cos-3.6*sin*side,y-5*sin+3.6*cos*side)
      const i=u-cam.left,j=v-cam.top
      if (tick-lastTick===4) {
        p.line(lx,ly,i,j,ink)
        if (slip>0.55) p.line(lx+1,ly,i+1,j,ink)
      }
      lastTick=tick
      lx=i
      ly=j
    }
  }
}

function vehicle(p,portrait,cam,car,reduced) {
  const {tick,inputs,slip,curb,dirt}=car
  const angle=car.heading + (portrait ? Math.PI/2 : 0)
  const sin=Math.sin(angle),cos=Math.cos(angle)
  function point(fwd,side) {
    return [cam.x+Math.round(fwd*cos+side*sin),cam.y+Math.round(-fwd*sin+side*cos)]
  }
  if (!reduced && inputs.length===3) {
    const t=(tick-inputs[2])/HZ
    const power=Math.min(1,car.speed/32)
    for(let i=0;i<8;i++) {
      const f=(t*2.7+i*0.381)%1
      const side=(i%2?1:-1)*(10+(i%4)*2+f*4)
      const start=3-f*37
      const len=(6+10*power)*Math.sin(f*Math.PI)
      p.line(...point(start,side),...point(start-len,side),i%3===0?gold:white)
    }
    if(t<0.28) for(const side of [-4,4]) {
      const len=Math.round((1-t/0.28)*12)
      p.line(...point(-13,side),...point(-16-len,side),gold)
      p.line(...point(-13,side+1),...point(-15-len/2,side+1),white)
    }
  }
  if (!reduced && inputs.length===1) {
    for(const side of [-5,5]) {
      const len=5+car.load*9
      p.line(...point(-12,side),...point(-12-len,side),red)
      p.line(...point(-12,side+1),...point(-10-len,side+1),red)
    }
  }
  if(!reduced && (slip>0.2 || dirt || curb)) {
    const count = dirt || curb ? 12 : Math.ceil(10*slip)
    for(let i=0;i<count;i++) {
      const f=(tick/44+i*0.38)%1
      const side=(i%2?1:-1)*(6+f*(3+i%5))
      const size=f<0.6?2:1
      const c=curb?(i%2?white:gold):dirt?(i%2?grass:pine):white
      p.box(...point(-10-25*f,side),size,size,c)
    }
  }
  for(const [i,j,c] of frame(angle+slip*0.13*car.track.direction,car.load,inputs.length===1))
    p.pixel(cam.x+i,cam.y+j,c)
}

// Your best run so far, drawn as a see-through white car.
function shadow(p,map,cam,car,trace) {
  const at=car.tick/4, i=Math.floor(at)
  if(i+1>=trace.length) return
  const [[x,y],[x2,y2]]=[trace[i],trace[i+1]]
  const [u,v]=map.project(x+(x2-x)*(at-i),y+(y2-y)*(at-i))
  const angle=Math.atan2(y2-y,x2-x)+(map.portrait?Math.PI/2:0)
  for(const [dx,dy] of frame(angle,0,false)) if((dx+dy)%2===0)
    p.pixel(u-cam.left+dx,v-cam.top+dy,white)
}

function rain(p,tick) {
  for(let i=0;i<p.width*p.height/2400;i++) {
    const x=(i*97+tick)%p.width, y=(i*61+tick*(3+i%3))%p.height
    p.line(x,y,x-1,y+4,white)
  }
}

export function driving(p,portrait,track=course,ox=0,oy=0) {
  const map=atlas(portrait,track,ox,oy)
  const bg=scenery(map)
  let line
  return function drive(run,reference,coast,reduced=false,ghost=null) {
    if(line!==reference) {
      if(line) bg.data.set(scenery(map).data)
      brakeLines(bg,map,reference)
      path(bg,map,(reference.best ?? reference).trace,mint,true)
      line=reference
    }
    let car=onMap(run.car)
    if(coast) {
      const d=car.speed*coast/1000
      car={...car,x:car.x+d*Math.cos(car.heading),y:car.y+d*Math.sin(car.heading),
        tick:car.tick+Math.round(coast*HZ/1000)}
    }
    const cam=track.legs?follow(map,car,reduced,ox,oy):camera(portrait,car,reduced,ox,oy)
    // A car far off the course must not scroll past the edge of the map.
    const left=Math.min(bg.width-p.width,Math.max(0,cam.left)), top=Math.min(bg.height-p.height,Math.max(0,cam.top))
    cam.x+=cam.left-left
    cam.y+=cam.top-top
    cam.left=left
    cam.top=top
    for(let y=0;y<p.height;y++) {
      const start=(top+y)*bg.width+left
      p.data.set(bg.data.subarray(start,start+p.width),y*p.width)
    }
    tyres(p,map,cam,run.skids)
    if(ghost) shadow(p,map,cam,car,ghost)
    vehicle(p,portrait,cam,car,reduced)
    if(track.wet && !reduced) rain(p,car.tick)
    return cam
  }
}
