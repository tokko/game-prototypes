// The shore cast is active until the fish clears the water or the line is retrieved.
export function tackle() {
  return {stage:'aim',time:0,power:.15,wait:0,tension:.26,progress:0,turns:0};
}

export const fishingTitle = {
  aim:'Time your cast', flight:'Casting', wait:'Watch the float', bite:'Bite! Set the hook',
  fight:'Bring it in', lift:'Landing the catch',
};

export function fishingHint(f) {
  switch (f.stage) {
    case 'aim': return 'Cast in the gold band for a quicker bite.';
    case 'flight': return 'Watch where the float lands.';
    case 'wait': return 'Hook when the float dives.';
    case 'bite': return 'Hook now, before the fish gets away!';
    case 'fight': return f.tension>.72 ? 'Ease off! Let the line relax.' : 'Hold to reel. Release before the line snaps.';
    case 'lift': return 'Lifting the fish clear of the water.';
  }
}

export function lineActions(f) {
  const options=[];
  if (f.stage==='aim') options.push({id:'cast',label:'Cast!'});
  if (f.stage==='bite') options.push({id:'hook',label:'Hook!'});
  if (f.stage==='fight') options.push({id:'reel',label:f.tension>.72 ? 'Ease off' : 'Hold to reel'});
  if (f.stage==='aim'||f.stage==='wait') options.push({id:'retrieve',label:'Cancel'});
  return options;
}

export function fishStep(f, input, dt, bait) {
  f.time+=dt;
  const enter=stage=>{ f.stage=stage; f.time=0; };
  if (input.action==='retrieve' && (f.stage==='aim'||f.stage==='wait')) return 'cancel';
  switch (f.stage) {
    case 'aim':
      f.power=.5-.5*Math.cos(f.time*2.7);
      if (input.action==='cast') {
        f.wait=(f.power>=.62 && f.power<=.88 ? 2.6 : 4.7)+(bait==='worm' ? .68 : 0);
        enter('flight');
      }
      break;
    case 'flight':
      if (f.time>=.84) enter('wait');
      break;
    case 'wait':
      if (f.time>=f.wait) enter('bite');
      break;
    case 'bite':
      if (input.action==='hook') enter('fight');
      else if (f.time>=3.25) return 'miss';
      break;
    case 'fight': {
      const pull=.5+.5*Math.sin(f.time*(bait==='worm' ? 3.2 : 2.55)-1.4);
      if (input.reeling) {
        f.tension+=dt*(.24+.32*pull);
        f.progress+=dt*(.30-.10*pull);
        f.turns+=dt*2.6;
      } else {
        f.tension=Math.max(.08,f.tension-dt*.72);
        f.progress=Math.max(0,f.progress-dt*.035*pull);
      }
      if (f.tension>=1) return 'snap';
      if (f.progress>=1) { f.progress=1; enter('lift'); }
      else if (f.time>32) return 'miss';
      break;
    }
    case 'lift':
      if (f.time>2.65) return 'landed';
      break;
  }
}
