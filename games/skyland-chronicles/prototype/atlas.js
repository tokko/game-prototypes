import {decks,districts} from './world.js';

export function createAtlas(world,travel,board,resetInput){
  const element=id=>document.getElementById(id);
  const panel=element('panel'),content=element('content');
  function open(heading,subheading){
    resetInput();element('heading').textContent=heading;element('subheading').textContent=subheading;
    content.replaceChildren();if(!panel.open)panel.showModal();panel.scrollTop=0;
  }
  function section(title,list,callback){
    const head=document.createElement('h3');head.textContent=title;content.append(head);
    const buttons=document.createElement('div');buttons.className='choices';content.append(buttons);
    for(const entry of list){
      const btn=document.createElement('button'),number=document.createElement('b');
      number.textContent=entry.frame?String(entry.frame).padStart(2,'0'):'✧';
      btn.append(number,entry.label);buttons.append(btn);
      btn.onclick=()=>{panel.close();callback(entry)};
    }
  }
  function atlas(){
    open('Atlas of the Skylands','The first expedition');
    const all=[...world.marks.values()];
    section('Kyra’s journey',all.filter(m=>m.frame).sort((a,b)=>a.frame-b.frame),travel);
    for(const id of [...decks,'island1','island2']){
      const places=all.filter(m=>!m.frame&&m.zone.deck===id);
      if(places.length)section(districts[id],places,travel);
    }
    const p=document.createElement('p');
    p.innerHTML='Walk between locations or choose a destination. The Edge Square and the Pioneer revisit the same pier at different points in the story. <a href="./art/" target="_blank" rel="noopener">Art gallery</a> · <a href="./art/turnarounds/" target="_blank" rel="noopener">Model sheets</a>';
    content.append(p);
  }
  function guide(){
    open('Controls','The Skyland Chronicles');
    const keys=document.body.classList.contains('touch')?[
      ['Left stick','Walk. Tap Run to toggle a faster pace. Tap Jump to jump.'],
      ['Right stick','Look around. You can also drag the scene.'],
      ['Use','Talk, examine, ride the Skyway or enter a chute when prompted.'],
      ['Sword · Shoot · Cast','Attack with your sword, sidearm or magic.'],
      ['Ward','Hold to reflect magic.'],
      ['Atlas','Choose a story location to play.']
    ]:[
      ['W A S D','Walk, with Shift to run. Space jumps.'],
      ['Mouse drag · Arrows','Look around. Scroll to move the camera closer or farther.'],
      ['E','Talk, examine, ride the Skyway or enter a chute.'],
      ['F · Left click','Swing your sword.'],
      ['R · Right click','Fire your sidearm. Hold X to aim.'],
      ['Q · G','Cast an arcane bolt or hold your ward to reflect magic.'],
      ['M','Open the atlas. Each story location is a playable starting point.'],
      ['P · H','Pause for a photo, or toggle the interface during play.'],
      ['K','Save the current view as a PNG without the interface.'],
      ['Esc · ?','Close a panel or open these controls.']
    ];
    content.innerHTML='<div class="keylist">'+keys.map(([key,line])=>'<div>'+key+'</div><div>'+line+'</div>').join('')+'</div><p>Follow the gold paths to the interchange. Amber lifts you up. Turquoise takes you down. The stairs run beside the chutes. Board the Skyway on the south platform.</p>';
  }
  function routes(id){
    open('Choose a destination',districts[id]+'  ·  Skyway');
    const choices=world.train.routes.filter(r=>r.from===id);
    for(const metro of [false,true]){
      const group=choices.filter(r=>r.id.startsWith('subway')===metro).map(r=>({...r,label:districts[r.to]+' · '+r.duration+'s'}));
      if(group.length)section(metro?'Undercity line':'Outer arc',group,board);
    }
  }
  for(const btn of document.querySelectorAll('[data-menu]'))btn.onclick=btn.dataset.menu==='atlas'?atlas:guide;
  element('close').onclick=()=>panel.close();
  panel.addEventListener('close',()=>element('view').focus());
  function print(src,id){
    open('Photograph','The Skyland Chronicles');
    const link=document.createElement('a'),img=document.createElement('img');
    link.download='skylands-'+id+'.png';link.href=src;link.textContent='Save full-resolution PNG';
    img.src=src;img.alt='Photograph of the Skylands';img.style.cssText='display:block;width:100%;margin:16px 0';
    content.append(img,link);
  }
  return {atlas,guide,routes,panel,print};
}
