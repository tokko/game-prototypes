import { roster, hireBlock, staffOrder, waitReason } from './roster.js';
import { bunkPrice, pantryOffer, useCrew } from './crew.js';

export function createRoster({getState,bindButton,saveCamp}) {
  const el=id=>document.getElementById('staff-'+id);
  const tabs=new Map(), actions=new Map();
  let selected='freja';
  function choose(id) {
    selected=id;
    const person=roster[id];
    el('name').textContent=person.name+' · '+person.age;
    el('role').textContent=person.role+' / '+person.station;
    el('portrait').src='./assets/crew/'+id+'.png';
    el('portrait').alt=person.name;
    el('quote').textContent='“'+person.quote+'”';
    el('work').textContent=person.work;
    el('tasks').replaceChildren();
    actions.clear();
    if (person.tasks) {
      for (const [task,label] of Object.entries({...person.tasks,'':'Pause'})) {
        const button=document.createElement('button');
        button.type='button';
        button.textContent=label;
        bindButton(button,()=>command(id,task));
        actions.set(task,button);
        el('tasks').append(button);
      }
    }
    update(getState());
  }

  function command(id,task) {
    const s=getState();
    if (staffOrder(s,id,task)) {
      saveCamp(s);
      update(s);
    }
  }

  for (const [id,person] of Object.entries(roster)) {
    const tab=document.createElement('button');
    tab.type='button';
    tab.dataset.staff=id;
    const frame=document.createElement('span'), image=new Image();
    frame.append(image);
    image.alt='';
    frame.className='staff-face';
    tab.append(frame,person.name);
    tabs.set(id,tab);
    el('tabs').append(tab);
    bindButton(tab,()=>choose(id));
  }
  bindButton(el('hire'),()=>command(selected,'hire'));
  bindButton(el('advance'),()=>command('claire','advance'));
  bindButton(el('stock'),()=>{
    const s=getState();
    if (s.crew.hired && !s.wet && !s.boat.aboard && s.z>=-90 && useCrew(s,'crewStores')) {
      saveCamp(s);
      update(s);
    }
  });
  function update(s) {
    const c=s.crew;
    el('panel').hidden=!s.dock.sales;
    if (!s.dock.sales) return;
    if (!el('portrait').hasAttribute('src')) {
      for (const [id,tab] of tabs) tab.querySelector('img').src='./assets/crew/'+id+'.png';
      return choose('freja');
    }
    for (const [id,button] of tabs) {
      const hire=id==='freja' ? c.hired : c.team[id];
      button.setAttribute('aria-pressed',String(selected===id));
      button.dataset.state=!hire ? 'available' : (id==='freja' ? c.shift : hire.active) ? 'working' : 'hired';
    }
    const job=c.team[selected], person=roster[selected];
    const first=selected==='freja';
    const hired=first ? c.hired : !!job;
    el('hire').hidden=first || hired;
    el('tasks').hidden=!job;
    el('advance').hidden=selected!=='claire' || !job;
    el('advance').disabled=!!s.dock.advance || s.wet || s.boat.aboard || s.z< -90;
    el('advance').textContent=s.dock.advance ? 'Advance drawn · Next box pays 18 coins'
      : 'Borrow 12 coins · Repay 12 from next box';
    el('hire').disabled=!!hireBlock(s,selected);
    el('hire').textContent='Hire '+person.name+' with bunk · '+bunkPrice+' coins';
    let status='';
    if (first) {
      if (!c.hired) status=c.housed ? 'Meet Freja at the crew board to hire her.' : 'Build the diver bunk for 9 coins, then meet Freja at the board.';
    } else if (!job) status=hireBlock(s,selected);
    else {
      for (const [task,button] of actions) button.setAttribute('aria-pressed',String(job.next===task));
      status=job.active ? person.tasks[job.active]+' · '+Math.ceil(job.left-1e-8)+' s'
        +(job.next!==job.active ? ' · Next '+(person.tasks[job.next] || 'pause') : '') : waitReason(s,job.next) || 'Starting';
      status+=' · '+job.shifts+' completed';
    }
    el('status').hidden=!status;
    el('status').textContent=status;
    el('cost').hidden=first;
    el('cost').textContent=person.seconds+' s per shift · 2 coins, 1 meal, 1 water';
    el('pantry').hidden=!c.hired;
    const offer=pantryOffer(c);
    el('stock').hidden=!offer || s.wet || s.boat.aboard || s.z< -90;
    if (offer) {
      el('stock').textContent='Stock '+offer.label+' · '+offer.price+' coins';
      el('stock').disabled=s.farm.coins<offer.price;
    }
    el('count').textContent=(Number(c.hired)+Object.keys(c.team).length)+' / 6 hired';
    document.getElementById('crew-panel').hidden=!first || !hired;
  }
  return update;
}
