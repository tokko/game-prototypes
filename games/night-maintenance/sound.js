// Short mechanical and spatial cues, built locally so there is no streaming latency.
export function createSound() {
  let ac, master, noise, drone, enabled=true;
  function start() {
    if(!window.AudioContext) return;
    if(!ac) {
      ac=new AudioContext();
      master=ac.createGain();master.gain.value=.5;master.connect(ac.destination);
      noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);
      const data=noise.getChannelData(0);
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      drone=ac.createGain();drone.gain.value=.04;drone.connect(master);
      for(let freq of [49.94,50.28,99.93]) {
        const osc=ac.createOscillator();osc.frequency.value=freq;osc.connect(drone);osc.start();
      }
    }
    if(ac.state==='suspended') ac.resume().catch(()=>{});
  }
  function play({id,side=0}) {
    if(!ac||!enabled)return;
    const time=ac.currentTime;
    function note(f,end,len,amp,delay=0,kind='sine',pan=side,attack=.005) {
      const t=time+delay;
      const src=kind==='noise'?ac.createBufferSource():ac.createOscillator();
      const env=ac.createGain(),p=ac.createStereoPanner();
      p.pan.value=pan;
      let pitch=src.frequency;
      if(kind==='noise') {
        src.buffer=noise;
        const filter=ac.createBiquadFilter();filter.type='bandpass';filter.Q.value=1.6;
        src.connect(filter);filter.connect(env);pitch=filter.frequency;
      } else {
        src.type=kind;src.connect(env);
      }
      pitch.setValueAtTime(f,t);pitch.exponentialRampToValueAtTime(end,t+len);
      env.gain.setValueAtTime(.0001,t);env.gain.exponentialRampToValueAtTime(amp,t+attack);
      env.gain.exponentialRampToValueAtTime(.0001,t+len);
      env.connect(p);p.connect(master);src.start(t);src.stop(t+len+.02);
    }
    const hiss=(f,end,len,amp,delay=0,attack=.005)=>note(f,end,len,amp,delay,'noise',side,attack);
    function knock(d) {note(151,57,.34,.57,d);hiss(820,120,.19,.57,d);note(278,168,.21,.17,d)}
    function ring(d){for(const [f,v] of [[985,.21],[1770,.1],[2614,.063],[4028,.04]])note(f,f-4,2.1,v,d)}
    switch(id) {
      case 'cry':
        for(const d of [0,.83]) {
          note(374,273,.82,.12,d,'triangle',side,.41);
          note(754,552,.73,.041,d+.04,'sine',side,.34);
          hiss(968,560,.73,.18,d,.27);
        } break;
      case 'motor':note(36,87,1.9,.34,0,'triangle',side,.23);hiss(240,78,1.84,.5,0,.28);break;
      case 'chime':note(776,776,1.1,.22);note(587,587,1.3,.21,.38);break;
      case 'toy':for(let i=0;i<6;i++)note(540+i*29,420,.42,.072,i*.17,'triangle');break;
      case 'phone':for(const d of [0,.24,.48]) {note(443,440,.17,.12,d);note(480,480,.18,.13,d)}break;
      case 'radio':hiss(3400,1300,.3,.43);note(940,940,.077,.14,.08);break;
      case 'pipe':knock(0);note(side<0?450:640,side<0?397:566,.75,.19);hiss(3000,890,.34,.39);break;
      case 'pail':for(const d of [0,.19]) {note(510,453,.86,.27,d);note(936,885,.62,.12,d);knock(d)}break;
      case 'alarm':ring(0);ring(.19);ring(.39);break;
      case 'bell':ring(0);break;
      case 'knock':knock(.02);knock(.39);break;
      case 'drip':note(390,977,.21,.22);note(750,551,.29,.12,.028);break;
      case 'step':for(const d of [0,.38]) {hiss(263,67,.4,.68,d,.045);hiss(2400,670,.3,.09,d+.01,.03)}break;
      case 'metal':case 'keys':case 'pick':hiss(2200,875,.2,.39);note(1290,820,.38,.09);note(1988,1428,.23,.1,.085);break;
      case 'screw':case 'ratchet': case 'zip':case 'roller':
        for(let i=0;i<(id==='roller'?25:11);i++)hiss(1745+i*79,450,.065,.33,i*(id==='zip'?.019:id==='screw'?.089:.047));
        break;
      case 'snap':hiss(3850,180,.19,.92);note(803,88,.13,.41);break;
      case 'pin':case 'slap':knock(0);hiss(2520,374,.54,.79);note(830,490,.92,.16,.03,'triangle');break;
      case 'creak':hiss(790,370,1.1,.42,.04,.16); note(383,146,1.3,.16,0,'triangle',side,.29);break;
      case 'breath':hiss(380,1400,1.87,.44,0,.53);hiss(2050,370,1.4,.51,.5,.21);break;
      case 'buzz':note(99,101,.65,.13,0,'sawtooth');hiss(2180,390,.54,.18);break;
      case 'sting':note(136,29,1.7,.73);note(52,42,1.4,.55);hiss(1463,140,1.4,.9);note(711,612,1.24,.11,.08,'sawtooth');break;
      case 'cut':note(169,30,.6,.73);hiss(1340,110,.37,.45);break;
      case 'done':note(622,622,.49,.14);note(830,830,.8,.14,.18);break;
    }
  }
  function mix(s,paused) {
    if(!ac)return;
    master.gain.setTargetAtTime(enabled&&!paused?.52:0,ac.currentTime,.045);
    drone.gain.setTargetAtTime(s.blind?.008:s.stage||s.deadline?.082:.04,ac.currentTime,.25);
  }
  return {start,play,mix,get enabled(){return enabled},toggle(){enabled=!enabled}};
}
