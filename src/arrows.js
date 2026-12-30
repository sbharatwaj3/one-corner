// Pick the control an arrow key should reach: the nearest one that way,
// then around to the far side, then simply the next one in the list.
export function towards(code,controls,from) {
  const open=controls.filter(c=>!c.disabled)
  const here=open.find(c=>c.id===from)
  if(!here) return open[0]?.id
  const sideways=code==='ArrowLeft' || code==='ArrowRight'
  const sign=code==='ArrowRight' || code==='ArrowDown'?1:-1
  const middle=({rect:[x,y,w,h]})=>sideways?[x+w/2,y+h/2]:[y+h/2,x+w/2]
  const [a,b]=middle(here)
  const others=open.filter(c=>c!==here).map(c=>{
    const [u,v]=middle(c)
    return {id:c.id,ahead:sign*(u-a),aside:Math.abs(v-b)}
  })
  const best=(list,score)=>list.sort((m,n)=>score(m)-score(n))[0]
  const near=best(others.filter(c=>c.ahead>4 && c.aside<=2*c.ahead),c=>c.ahead+3*c.aside)
  const around=best(others.filter(c=>c.ahead<-4 && c.aside<12),c=>c.ahead)
  const index=open.indexOf(here)
  return (near || around || open[(index+sign+open.length)%open.length]).id
}
