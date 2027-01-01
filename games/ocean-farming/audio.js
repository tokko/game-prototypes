import { cay, coast, offshore } from './rules.js';

const soundPreference='ocean-farming-sound';

export function createOceanAudio() {
  const Context=window.AudioContext || window.webkitAudioContext;
  let allowed=true;
  try { allowed=localStorage.getItem(soundPreference)!=='off'; }
  catch { /* The browser may disable private storage. */ }
  let ctx, output, sea, floor, waterFilter, engine, engineGain, current, previous;
  let movement=0, stepClock=0, lastWhale=-Infinity, lastBird=-Infinity;
  let levelStamp=-Infinity;
  let seed=41417371;
  const random=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  const ease=(param,value,time=.13)=>param.setTargetAtTime(value,ctx.currentTime,time);

  function noise(seconds) {
    const data=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate);
    const frame=data.getChannelData(0);
    let smooth=0;
    for (let i=0;i<frame.length;i++) {
      const sample=(random()-.5)+(random()-.5);
      smooth=.89*smooth+.11*sample;
      frame[i]=smooth*.81+sample*.19;
    }
    return data;
  }

  function initialise() {
    ctx=new Context();
    output=ctx.createGain();
    output.gain.value=0;
    output.connect(ctx.destination);
    current=noise(5.2);
    const loop=(frequency,filterType)=>{
      const source=ctx.createBufferSource();
      const filter=ctx.createBiquadFilter();
      const gain=ctx.createGain();
      source.buffer=current;
      source.loop=true;
      filter.type=filterType;
      filter.frequency.value=frequency;
      gain.gain.value=0;
      source.connect(filter).connect(gain).connect(output);
      source.start(0,random()*2);
      return {gain:gain.gain,filter:filter.frequency};
    };
    sea=loop(630,'lowpass');
    floor=loop(108,'lowpass');
    waterFilter=sea.filter;
    engine=ctx.createOscillator();
    const engineFilter=ctx.createBiquadFilter();
    engineGain=ctx.createGain();
    engine.type='triangle';
    engine.frequency.value=28;
    engineGain.gain.value=0;
    engineFilter.type='lowpass';
    engineFilter.frequency.value=143;
    engine.connect(engineFilter).connect(engineGain).connect(output);
    engine.start();
  }

  function wake() {
    if (!Context || !allowed || document.hidden) return;
    if (!ctx) initialise();
    if (ctx.state!=='running') ctx.resume().catch(()=>{});
    ease(output.gain,.56,.14);
  }

  function toggle() {
    if (!Context) return;
    allowed=!allowed;
    try { localStorage.setItem(soundPreference,allowed ? 'on' : 'off'); }
    catch { /* Sound remains usable without local storage. */ }
    if (allowed) wake();
    else if (ctx) ease(output.gain,0,.06);
  }

  function oneShot(freq,volume,seconds,down) {
    const source=ctx.createBufferSource(), gain=ctx.createGain(), filter=ctx.createBiquadFilter();
    const time=ctx.currentTime;
    source.buffer=current;
    source.playbackRate.value=.83+.31*random();
    filter.type='bandpass';
    filter.frequency.setValueAtTime(freq,time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(38,freq*down),time+seconds);
    filter.Q.value=.72;
    gain.gain.setValueAtTime(.0001,time);
    gain.gain.exponentialRampToValueAtTime(volume,time+Math.min(.055,seconds*.24));
    gain.gain.exponentialRampToValueAtTime(.0001,time+seconds);
    source.connect(filter).connect(gain).connect(output);
    source.start(time,.24+3.1*random());
    source.stop(time+seconds+.012);
    source.onended=()=>{ source.disconnect(); filter.disconnect(); gain.disconnect(); };
  }

  function tone(startHz,endHz,volume,seconds,kind) {
    const source=ctx.createOscillator(), gain=ctx.createGain();
    const time=ctx.currentTime;
    source.type=kind;
    source.frequency.setValueAtTime(startHz,time);
    source.frequency.exponentialRampToValueAtTime(endHz,time+seconds);
    gain.gain.setValueAtTime(.0001,time);
    gain.gain.exponentialRampToValueAtTime(volume,time+seconds*.26);
    gain.gain.exponentialRampToValueAtTime(.0001,time+seconds);
    source.connect(gain).connect(output);
    source.start(time);
    source.stop(time+seconds+.009);
    source.onended=()=>{source.disconnect();gain.disconnect();};
  }

  function update(s) {
    if (!ctx || !allowed || ctx.state!=='running') return;
    const t=s.elapsed, submerged=s.wet&&s.y<-.15;
    const silent=s.sleep || s.passage;
    if (t<levelStamp) {
      previous=undefined;
      lastWhale=lastBird=levelStamp=t-4;
      movement=stepClock=0;
    }
    if (t-levelStamp>=.06) {
      const beach=Math.abs(s.z-coast(s.x));
      const cayEdge=Math.abs(Math.hypot((s.x-cay.x)/cay.width,(s.z-cay.z)/cay.length)-.84)*32;
      const surf=1-Math.min(1,Math.min(beach,cayEdge)/28);
      const swell=.63+.21*Math.sin(t*.85)+.13*Math.sin(t*.37+1.6);
      ease(sea.gain,silent ? .012 : submerged ? .022+.018*swell : (.065+.063*surf)*swell,.25);
      ease(waterFilter,submerged ? 181 : 780+.26*surf*1210,.31);
      ease(floor.gain,silent ? 0 : submerged ? .086+.038*swell : .014+.016*surf,.32);
      ease(engineGain.gain,s.boat.aboard && !silent ? .026+.038*Math.min(1,Math.abs(s.boat.speed)/16) : 0,.19);
      ease(engine.frequency,25+1.78*Math.abs(s.boat.speed),.20);
      levelStamp=t;
    }
    if (previous && !silent) {
      const moved=Math.hypot(s.x-previous.x,s.z-previous.z);
      if (submerged!==previous.submerged && moved<3.2) oneShot(submerged ? 740 : 970,.061,.51,.36);
      if (moved<1.6) {
        movement+=moved;
        if (!s.wet && !s.boat.aboard && movement>.92 && t-stepClock>.26) {
          oneShot(227+random()*140,.035,.15,.54);
          movement=0;
          stepClock=t;
        }
      } else movement=0;
      if (s.oysters.liftAt!==previous.liftAt && s.oysters.liftAt!==null) {
        oneShot(560,.042,.46,.39);
      }
      if (submerged && previous.stir<.18 && s.stir>=.18) tone(86,49,.052,.64,'sine');
      if (submerged && s.farm.crownClams>previous.clams) {
        oneShot(840,.048,.3,.38);
        tone(410,670,.021,.34,'sine');
      }
      if (submerged && s.ambushAt!==undefined) {
        const crossed=mark=>previous.time<s.ambushAt+mark && t>=s.ambushAt+mark;
        if (crossed(.2)) {
          oneShot(553,.14,.59,.22);
          tone(118,58,.045,1.53,'sine');
        }
        if (crossed(1.63) || crossed(2.77) || crossed(4.21)) {
          oneShot(332,.38,1.46,.17);
          tone(86,37,.11,1.28,'triangle');
        }
        if (crossed(5.36) || crossed(6.52)) oneShot(213,.31,1.12,.24);
        if (crossed(7.82)) tone(48,142,.091,.87,'triangle');
        if (crossed(8.43)) {
          oneShot(894,.32,2.52,.087);
          tone(149,29,.116,1.57,'triangle');
        }
      }
    }
    if (!silent && submerged && s.reef && Math.abs(s.z-offshore)<45 && t-lastWhale>35) {
      tone(79,48,.025,1.52,'sine');
      lastWhale=t;
    }
    if (!silent && !s.wet && !s.boat.aboard && s.night<.27 && t-lastBird>17 && t>7) {
      tone(1780+random()*320,1320,.009,.32,'sine');
      lastBird=t;
    }
    previous={time:t,x:s.x,z:s.z,submerged,liftAt:s.oysters.liftAt,stir:s.stir,clams:s.farm.crownClams};
  }

  function visibility() {
    if (!ctx) return;
    if (document.hidden) {
      previous=undefined;
      ctx.suspend().catch(()=>{});
    } else if (allowed) wake();
  }

  return { wake,toggle,update,visibility, enabled:()=>allowed, supported:!!Context };
}
