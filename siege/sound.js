import cut from './art/slash.mp3'
// qubodup, Slash, CC0. See art/README.md.
export function soundEngine(){
  let audio,bus,slash,noise
  function start(){
    if(!window.AudioContext)return
    if(audio){audio.resume();return}
    audio=new AudioContext()
    audio.resume()
    bus=audio.createDynamicsCompressor()
    bus.threshold.value=-12;bus.knee.value=9;bus.ratio.value=6
    bus.connect(audio.destination)
    noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
    const raw=Uint8Array.from(atob(cut.split(',')[1]),v=>v.charCodeAt(0))
    audio.decodeAudioData(raw.buffer).then(b=>slash=b).catch(()=>{})
  }
  function tone(hz,d=.15,end=45,vol=.15,type='sine',delay=0){
    if(!audio)return
    const a=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain()
    o.type=type;o.frequency.setValueAtTime(hz,a);o.frequency.exponentialRampToValueAtTime(end,a+d)
    g.gain.setValueAtTime(vol,a);g.gain.exponentialRampToValueAtTime(.001,a+d)
    o.connect(g).connect(bus);o.start(a);o.stop(a+d)
  }
  function rush(freq,end,amp,d,attack=.012){
    const a=audio.currentTime,n=audio.createBufferSource(),g=audio.createGain(),f=audio.createBiquadFilter()
    n.buffer=noise;f.type='bandpass';f.Q.value=.95
    f.frequency.setValueAtTime(freq,a);f.frequency.exponentialRampToValueAtTime(end,a+d)
    g.gain.setValueAtTime(.001,a);g.gain.linearRampToValueAtTime(amp,a+attack)
    g.gain.exponentialRampToValueAtTime(.001,a+d)
    n.connect(f).connect(g).connect(bus);n.start(a,Math.random()*.3);n.stop(a+d)
  }
  function sound(k,armoured=false){
    if(!audio)return
    const rate=.89+Math.random()*.22
    if(k==='cut'||k==='roll'){rush(k==='cut'?3800:1580,165,.46,.24,.059);return}
    if(k==='cast'){rush(180,3600,.4,.53,.21);tone(162,.37,490,.12);return}
    const hard=k==='heavy',back=k==='return'
    if(armoured){
      // Two short inharmonic partials ring above the low impact.
      tone(2330*rate,.16,2190*rate,.105)
      tone(3683*rate,.095,3470*rate,.061,'sine',.006)
    }
    if(slash){
      const n=audio.createBufferSource(),g=audio.createGain()
      n.buffer=slash;n.playbackRate.value=rate*(hard?.74:back?1.28:1.06);g.gain.value=hard?.87:.63
      n.connect(g).connect(bus);n.start()
    }
    rush(5600,410,.55,.118)
    tone(hard?143:215,hard?.29:.115,hard?32:61,hard?.56:.34)
    tone((back?1830:1392)*rate,.199,1120*rate,.082,'triangle')
    if(hard){tone(251,.081,58,.27,'triangle');tone(638,.26,424,.088,'sine',.025)}
    else tone(back?452:379,.07,104,.117,'triangle')
    tone(2960*rate,.122,2500*rate,.052)
    if(hard){rush(370,85,1.21,.49);tone(78,.29,42,.31,'sine',.04)}
  }
  return {start,tone,sound}
}
