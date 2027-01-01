import { available, durations, listLot, settleLot, shuckClam, wares, won } from './auction.js';

const itemIds=Object.keys(wares);
const art={barnacles:'shell',caviar:'pearl',fungus:'kelp',platter:'fish',roast:'meat',
  pearl:'pearl',clam:'clam',razor:'shell',meat:'meat',gold:'gold',bream:'fish',cured:'fish',crab:'crab',
  oyster:'shell',mussel:'shell',dulse:'red',dryDulse:'red',kelp:'kelp',dryKelp:'kelp'};
const icon=id=>'./auction.svg#'+art[id];
const coins=n=>n+(n===1 ? ' coin' : ' coins');
const termName=minutes=>minutes<60 ? minutes+' min' : minutes<1440 ? minutes/60+' hr' : minutes===1440 ? '1 day' : minutes/1440+' days';
function time(minutes) {
  const total=Math.ceil(minutes),days=Math.floor(total/1440),hours=Math.floor(total%1440/60);
  if (days) return days+'d'+(hours ? ' '+hours+'h' : '');
  if (hours) return hours+'h'+(total%60 ? ' '+total%60+'m' : '');
  return total+'m';
}

export function createAuction({getState,saveCamp,clearInput,bindButton}) {
  const panel=document.getElementById('auction-panel'),open=document.getElementById('auction-open');
  const el=id=>document.getElementById('market-'+id);
  const shelf=el('shelf'), form=el('listing'), count=el('count'), min=el('min');
  const auto=el('auto');
  let selection, duration, customMin, lastMinute, inventory;
  const selectedLot=()=>getState().auction.lots.find(l=>l.number===selection);

  function row(id,key,detail) {
    const button=document.createElement('button');
    button.innerHTML='<svg aria-hidden="true"><use href="'+icon(id)+'"></use></svg><span>'+wares[id].name+'</span><small></small>';
    button.lastElementChild.textContent=detail;
    button.setAttribute('aria-pressed',String(selection===key));
    button.onclick=()=>select(key);
    shelf.append(button);
    return button;
  }
  function heading(text) {
    const label=document.createElement('h4');
    label.textContent=text;
    shelf.append(label);
  }
  const counts=s=>s.auction.round+","+itemIds.map(id=>available(s,id)).join(',');
  function drawShelf(s) {
    inventory=counts(s);
    const scroll=shelf.scrollTop;
    const stock=itemIds.filter(id=>available(s,id)>0);
    const lots=s.auction.lots;
    shelf.replaceChildren();
    if (lots.length) heading('Your lots');
    for (const lot of lots) {
      const button=row(lot.id,lot.number,'');
      button.dataset.lot=lot.number;
    }
    if (stock.length) heading('In stock');
    for (const id of stock) row(id,id,'×'+available(s,id));
    shelf.hidden=!shelf.childElementCount;
    shelf.scrollTop=scroll;
  }
  function quote() {
    const item=wares[selection];
    const valid=count.validity.valid;
    const guide=valid ? Math.round(item.price*count.valueAsNumber) : 0;
    el('value').textContent=valid ? 'Estimated lot value · '+coins(guide) : 'Up to '+count.max+' in stock';
    el('price').hidden=min.disabled=!auto.checked;
    if (!customMin && valid) min.value=guide;
    for (const button of form.querySelectorAll('[data-change]')) {
      const field=el(button.dataset.change);
      button.disabled=button.dataset.step==='-1' ? field.valueAsNumber<=+field.min : field.valueAsNumber>=+field.max;
    }
    for (const button of el('terms').children) button.setAttribute('aria-pressed',String(+button.value===duration));
    el('advice').textContent= !min.validity.valid || !valid ? 'Enter a whole number within range.' :
      auto.checked ? 'Game time · At close, sell only if the lot meets your minimum.' :
      'Game time · Accept a bid before close or get your lot back.';
    el('start').disabled=!valid || !min.validity.valid;
    el('start').textContent='List for '+termName(duration)+(auto.checked ? ' · Min. '+coins(min.valueAsNumber) : '');
  }
  function drawBids(lot) {
    const price=lot.bids.at(-1)?.price ?? 0;
    const sold=won(lot);
    el('high').textContent=lot.left ? (price ? 'Top bid · '+coins(price) : 'Awaiting bids') :
      sold ? 'Paid · '+coins(sold) : 'Returned to stock';
    el('reserve').textContent=lot.reserve!=null ? 'Auto ≥ '+lot.reserve+' · '+(price>=lot.reserve ? 'Met' : 'Unmet') :
      lot.left ? 'Manual sale' : 'Expired';
    el('progress').max=lot.duration;
    el('progress').value=lot.duration-lot.left;
    el('clock').textContent=lot.left ? time(lot.left)+' left of '+time(lot.duration)+' · Game time' : 'Closed after '+time(lot.duration);
    el('total').textContent=lot.bids.length+(lot.bids.length===1 ? ' bid' : ' bids');
    const offers=el('offers');
    offers.replaceChildren();
    for (const bid of lot.bids.slice(-3).reverse()) {
      const line=document.createElement('div'), amount=document.createElement('b');
      line.className='market-line';
      line.textContent=bid.name;
      amount.textContent=coins(bid.price);
      line.append(amount);
      offers.append(line);
    }
    if (!price) offers.textContent='Bidding continues while you farm or sleep. You can withdraw until the first bid.';
    const action=el('settle');
    action.dataset.bid=price;
    action.textContent=lot.left ? (price ? 'Accept '+coins(price)+' now' : 'Withdraw lot') : 'Dismiss result';
  }
  function update(force=false) {
    const s=getState();
    const minute=Math.floor(s.elapsed);
    if (!force && minute===lastMinute) return;
    lastMinute=minute;
    // Crew can find pearls and a running dryer can consume stock while browsing.
    if (inventory!==counts(s)) {
      if (!selection || (!form.hidden && !available(s,selection))) return select(null,'Farm stock changed.');
      drawShelf(s);
      if (!form.hidden) {
        count.max=available(s,selection);
        quote();
      }
    }
    el('balance').textContent=coins(s.farm.coins);
    for (const lot of s.auction.lots) {
      const row=shelf.querySelector('[data-lot="'+lot.number+'"]');
      row.lastElementChild.textContent='×'+lot.quantity+' · '+(lot.left ? time(lot.left) : won(lot) ? 'Paid' : 'Returned');
    }
    if (typeof selection==='number') drawBids(selectedLot());
  }
  function select(key,message='') {
    const s=getState();
    selection=key ?? s.auction.lots.find(l=>!l.left)?.number ?? s.auction.lots[0]?.number ?? itemIds.find(id=>available(s,id));
    const lot=selectedLot();
    const id=lot?.id ?? selection;
    drawShelf(s);
    el('receipt').hidden=!message;
    el('receipt').textContent=message;
    el('name').textContent=id ? wares[id].name : 'Nothing to list yet';
    el('art').setAttribute('href',icon(id ?? 'pearl'));
    el('empty').hidden=!!id;
    form.hidden=!id || !!lot;
    el('open-clam').hidden=!!lot || id!=='clam';
    el('bidding').hidden=!lot;
    if (lot) el('value').textContent='Lot '+lot.number+' · Qty '+lot.quantity+' · Est. '+coins(Math.round(wares[id].price*lot.quantity));
    else if (id) {
      count.max=available(s,id);
      count.value=1;
      auto.checked=false;
      customMin=false;
      quote();
    } else el('value').textContent='Pearls, rare catches and surplus stock';
    update(true);
    el('detail').scrollTop=0;
    const active=shelf.querySelector('[aria-pressed=true]');
    if (active) {
      if (active.offsetTop+active.offsetHeight<=shelf.clientHeight) shelf.scrollTop=0;
      else if (active.offsetTop<shelf.scrollTop) shelf.scrollTop=active.offsetTop;
      else if (active.offsetTop+active.offsetHeight>shelf.scrollTop+shelf.clientHeight)
        shelf.scrollTop=active.offsetTop+active.offsetHeight-shelf.clientHeight;
    }
  }

  for (const term of durations) {
    const button=document.createElement('button');
    button.type='button';
    button.value=term;
    button.textContent=termName(term);
    button.onclick=()=>{ duration=term; quote(); };
    el('terms').append(button);
  }
  for (const button of form.querySelectorAll('[data-change]')) button.onclick=()=>{
    const field=el(button.dataset.change);
    if (field===min) customMin=true;
    field.stepUp(+button.dataset.step);
    quote();
  };
  count.oninput=quote;
  min.oninput=()=>{ customMin=true; quote(); };
  auto.onchange=quote;
  el('all').onclick=()=>{ count.value=count.max; quote(); };
  el('open-clam').onclick=()=>{
    const s=getState();
    if (!shuckClam(s)) return;
    saveCamp(s);
    select('pearl','Found a tide pearl and 1 portion of crown clam meat.');
  };
  form.onsubmit=event=>{
    event.preventDefault();
    const s=getState();
    const lot=listLot(s,selection,count.valueAsNumber,auto.checked ? min.valueAsNumber : null,duration);
    if (!lot) return select(null,'Stock changed. Check the quantity and try again.');
    saveCamp(s);
    select(lot.number);
  };
  el('settle').onclick=()=>{
    const s=getState();
    const closed=selectedLot()?.settled;
    const message=settleLot(s,selection,+el('settle').dataset.bid);
    if (!message) return update(true);
    if (!closed) {
      s.notice=message;
      s.noticeTime=3.6;
    }
    saveCamp(s);
    select(null,closed ? '' : message);
  };
  bindButton(open,()=>{
    clearInput();
    duration=durations[0];
    panel.showModal();
    select();
  });
  // On narrow screens the synthetic click after opening can land on Close.
  bindButton(el('close'),()=>panel.close());
  panel.addEventListener('close',()=>{ clearInput(); open.focus(); });
  return {panel,open,update};
}
