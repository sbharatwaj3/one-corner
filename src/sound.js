// Continuous voices share a small graph. Only start the audio device on
// a gesture, and keep the simulation playable when audio is unavailable.
export function sound() {
  let context, voices
  function start() {
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext
        if (!Audio) return
        context = new Audio()
        voices = synth(context)
      }
      if (context.state !== 'running') context.resume().catch(()=>{})
    } catch {
      voices = null
    }
  }
  function pause() {
    voices?.silence(true)
    context?.suspend().catch(()=>{})
  }
  return {
    start,pause,
    update:car=>voices?.update(car),
    finish:success=>voices?.finish(success),
    stamp:()=>voices?.stamp(),
    beep:go=>voices?.beep(go),
    call:hit=>voices?.call(hit)
  }
}

function synth(ctx) {
  const master=ctx.createGain()
  master.gain.value=0.36
  master.connect(ctx.destination)
  const noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
  const data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1

  function voice(type,frequency,q=1) {
    const gain=ctx.createGain()
    gain.gain.value=0
    gain.connect(master)
    let source,pitch
    if(type==='noise') {
      source=ctx.createBufferSource()
      source.buffer=noise
      source.loop=true
      const filter=ctx.createBiquadFilter()
      filter.type='bandpass'
      filter.Q.value=q
      source.connect(filter)
      filter.connect(gain)
      pitch=filter.frequency
    } else {
      source=ctx.createOscillator()
      source.type=type
      source.connect(gain)
      pitch=source.frequency
    }
    pitch.value=frequency
    source.start()
    return (volume,hz,lag=0.03)=>{
      const t=ctx.currentTime
      if(lag===0) {
        gain.gain.cancelScheduledValues(t)
        gain.gain.setValueAtTime(volume,t)
      } else gain.gain.setTargetAtTime(volume,t,lag)
      if(hz) pitch.setTargetAtTime(hz,t,lag)
    }
  }

  const motor=voice('triangle',85)
  const exhaust=voice('sawtooth',43)
  const brake=voice('noise',1450,1.4)
  const squeal=voice('noise',1100,18)
  const whine=voice('sine',900)
  const rumble=voice('square',42)
  const gravel=voice('noise',480)
  function update(car) {
    const {speed,slip,curb,dirt,inputs,tick}=car
    const gas=inputs.length===3, braking=inputs.length===1
    const rpm=31+speed*(gas?2.9:2.1)+Math.sin(tick*0.46)*1.1
    motor(gas?0.32:braking?0.12:0.21,rpm)
    exhaust(gas?0.11:0.055,rpm*0.506)
    brake(braking?speed*0.012:0,760+speed*33)
    const skid=dirt?0:slip
    const freq=680+speed*8+150*skid+26*Math.sin(tick*0.37)
    squeal(skid*0.9,freq)
    whine(skid*0.07,freq*0.97)
    const hit=curb && tick%12<6
    rumble(curb?(hit?0.21:0.07):0,37+speed*0.6,0.008)
    gravel(hit?0.6:dirt?0.35:0,430+speed*6,0.01)
  }
  const effects=new Set()
  function silence(immediate=false) {
    // A suspended audio clock would otherwise replay the tail at resume.
    for(const v of [motor,exhaust,brake,squeal,whine,rumble,gravel]) v(0,0,immediate?0:0.012)
    if(immediate) {
      for(const oscillator of effects) oscillator.disconnect()
      effects.clear()
    }
  }
  // A pitch sweep that fades out, or holds first when hold is set.
  function transient(from,to,duration,volume,hold=0) {
    const t=ctx.currentTime
    const oscillator=ctx.createOscillator()
    const gain=ctx.createGain()
    oscillator.type='triangle'
    oscillator.frequency.setValueAtTime(from,t)
    oscillator.frequency.exponentialRampToValueAtTime(to,t+duration)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(volume,t+0.006)
    if(hold) gain.gain.setValueAtTime(volume,t+hold)
    gain.gain.exponentialRampToValueAtTime(0.001,t+duration)
    oscillator.connect(gain)
    gain.connect(master)
    effects.add(oscillator)
    oscillator.onended=()=>effects.delete(oscillator)
    oscillator.start(t)
    oscillator.stop(t+duration)
  }
  function finish(success) {
    silence()
    if(success) transient(220,1600,0.45,0.55)
    else transient(150,43,0.32,0.32)
  }
  function stamp() {
    transient(155,38,0.23,0.85)
    transient(1850,300,0.06,0.38)
  }
  // Three short beeps, then one an octave higher for GO.
  function beep(go) {
    if(go) transient(1320,1320,0.5,0.42,0.3)
    else transient(660,660,0.17,0.42,0.11)
  }
  // A bright ping for an input right on its cue, a dull tick for the rest.
  function call(hit) {
    if(hit) transient(1180,1770,0.22,0.4,0.05)
    else transient(330,250,0.08,0.3)
  }
  return {update,silence,finish,stamp,beep,call}
}
