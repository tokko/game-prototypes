import type { Facing, RenderFrame, Siphon, Spell, UnitOrder } from '../contracts';
import { assetUrl } from './assets';

export const spells: readonly { id: Spell; name: string; mark: string; hint: string }[] = [
  { id: 'gravehand', name: 'Gravehand', mark: '⌁', hint: 'Spoil a nearby enemy’s footing' },
  { id: 'funeral-glass', name: 'Funeral Glass', mark: '◇', hint: 'Raise a brittle frontal ward' },
  { id: 'last-duty', name: 'Last Duty', mark: '†', hint: 'Raise a fallen enemy for one action' },
  { id: 'collector', name: 'The Collector', mark: '◈', hint: 'Bind a soul that finds its own victim' },
  { id: 'unfaithful-shadow', name: 'Unfaithful Shadow', mark: '☾', hint: 'Send a soul to spoil an enemy’s attack' },
  { id: 'pallbearers', name: 'Pallbearers', mark: '⋈', hint: 'Bind spirits that pull an enemy out of formation' },
  { id: 'mourning-veil', name: 'Mourning Veil', mark: '≋', hint: 'Move with a bank of choking fog' },
  { id: 'bell-beneath', name: 'The Bell Beneath', mark: '⊙', hint: 'Place a delayed impact on the battlefield' },
  { id: 'black-needle', name: 'Black Needle', mark: '↗', hint: 'Prepare a precision cast on an exposed enemy' },
  { id: 'fireball', name: 'Fireball', mark: '✦', hint: 'Wind up and hurl an ember that bursts on contact' },
  { id: 'fog-cloud', name: 'Fog Cloud', mark: '≋', hint: 'Conceal a fixed patch of the field' },
  { id: 'earth-wall', name: 'Earth Wall', mark: '▰', hint: 'Raise physical cover across the line of aim' },
  { id: 'sun-strike', name: 'Sun Strike', mark: '☼', hint: 'Plant a circle, charge and invoke the strike' },
  { id: 'grave-muster', name: 'Grave Muster', mark: '♰', hint: 'Sustain a circle that raises available corpses' },
  { id: 'death-cloud', name: 'Death Cloud', mark: '▒', hint: 'Charge a moving bank of deadly ash' },
];

export const rosters: readonly { label: string; key: string; spells: readonly Spell[] }[] = [
  { label: 'Necromancy', key: 'Z', spells: ['gravehand','funeral-glass','last-duty','collector','unfaithful-shadow','pallbearers','mourning-veil'] },
  { label: 'Field Sorcery', key: 'X', spells: ['fireball','fog-cloud','earth-wall'] },
  { label: 'Rituals', key: 'C', spells: ['bell-beneath','black-needle','sun-strike','grave-muster','death-cloud'] },
];

function spellName(id: Spell) { return spells.find((candidate) => candidate.id === id)!.name; }
export const stagedRituals: readonly Spell[] = ['sun-strike','grave-muster','death-cloud'];

export function ritualControls(frame: RenderFrame, selected: Spell) {
  const prepared = frame.magic.rituals.filter((ritual) => stagedRituals.includes(ritual.spell));
  return prepared.find((ritual) => ritual.spell === selected) ?? prepared.find((ritual) => ritual.phase === 'ready') ?? prepared.at(-1);
}

const orderNames: Record<UnitOrder, string> = {
  hold: 'Hold', 'fire-at-will': 'Fire at will', bombard: 'Sustained bombardment', follow: 'Follow wizard', charge: 'Charge', rally: 'Rally',
  tighten: 'Tighten spacing', spread: 'Spread out', line: 'Form line', column: 'Form column', volley: 'Fire volley', advance: 'Advance ten feet',
  retreat: 'Retreat ten feet', salvo: 'Fire one salvo', wheel: 'Wheel',
};

export function createHud(host: HTMLElement) {
  const hud = document.createElement('section');
  hud.className = 'nec-hud';
  hud.innerHTML = `
    <div class="nec-top"><button type="button" data-camera>Ritual view <kbd>Tab</kbd></button><button type="button" data-help>Controls <kbd>H</kbd></button></div>
    <div class="nec-reticle" aria-hidden="true"></div><div class="nec-marker" hidden aria-hidden="true">⌄</div>
    <div class="nec-center" data-hint>Preparing the battlefield…</div>
    <div class="nec-ritual" hidden><span></span><progress max="1"></progress>
      <div class="nec-ritual-actions" hidden><button type="button" data-invoke>Invoke <kbd>Q</kbd></button><button type="button" data-cancel>Cancel <kbd>Esc</kbd></button></div>
    </div>
    <div class="nec-left"><div class="nec-muster-status" hidden><strong></strong><small></small><button type="button" data-end-muster>Release circle <kbd>Esc</kbd></button></div>
      <div class="nec-command" hidden><strong></strong><small></small><button type="button" data-orders>Give orders <kbd>E</kbd></button></div>
      <div class="nec-order-menu" hidden><strong>Give orders</strong><div></div></div>
      <div class="nec-health"><label>Vitality <progress class="nec-vitality" max="1"></progress></label><label>Stamina <progress class="nec-stamina" max="1"></progress></label></div>
    </div>
    <div class="nec-spells"><div class="nec-spell-label"><strong></strong><small></small></div><div class="nec-spell-keys" aria-label="Spells"></div><div class="nec-rosters" aria-label="Spell rosters"></div></div>
    <div class="nec-right"><div class="nec-receipt" aria-live="polite"></div><div class="nec-facing" data-facing="high"><i>‹</i><i>⌃</i><i>›</i><i>⌄</i><span>Guard direction</span></div></div>
    <div class="nec-help" hidden><h1>Necromancer</h1><button type="button" data-close aria-label="Close controls">×</button>
      <dl><dt>WASD / Mouse</dt><dd>Move and look. Click in the field to capture the mouse. Esc releases it.</dd>
      <dt>Arrows / Left click</dt><dd>Choose attack direction and strike. Right click guards, R parries, Space dodges.</dd>
      <dt>E / F</dt><dd>Open orders for the nearby unit or order one infantry volley. Its last order stays in force when you leave.</dd>
      <dt>Z / X / C</dt><dd>Open Necromancy, Field Sorcery or Rituals. Select a spell with its number, then press Q to cast. G changes what the Collector siphons.</dd>
      <dt>Tab / Click</dt><dd>Switch camera and click to choose a ritual site, cloud heading or targeted order. Scroll to zoom. For a charged ritual, wait for Ready, then Invoke with Q or cancel with Esc.</dd></dl>
      <a href="${assetUrl('credits.html')}" target="_blank" rel="noopener">Asset credits</a>
    </div>
    <div class="nec-outcome" hidden><h1></h1><button type="button" data-restart>Fight again</button></div>`;
  host.append(hud);
  const require = <T extends HTMLElement>(selector: string) => hud.querySelector<T>(selector)!;
  const menu = require<HTMLDivElement>('.nec-order-menu');
  const menuItems = require<HTMLDivElement>('.nec-order-menu div');
  const keys = require<HTMLDivElement>('.nec-spell-keys');
  const rosterTabs = require<HTMLDivElement>('.nec-rosters');
  const help = require<HTMLDivElement>('.nec-help');
  const hint = require<HTMLDivElement>('[data-hint]');
  const marker = require<HTMLDivElement>('.nec-marker');
  const command = require<HTMLDivElement>('.nec-command');
  const ritual = require<HTMLDivElement>('.nec-ritual');
  const ritualName = require<HTMLSpanElement>('.nec-ritual span');
  const ritualProgress = require<HTMLProgressElement>('.nec-ritual progress');
  const ritualActions = require<HTMLDivElement>('.nec-ritual-actions');
  const invoke = require<HTMLButtonElement>('[data-invoke]');
  const cancel = require<HTMLButtonElement>('[data-cancel]');
  const musterStatus = require<HTMLDivElement>('.nec-muster-status');
  const endMuster = require<HTMLButtonElement>('[data-end-muster]');
  const outcome = require<HTMLDivElement>('.nec-outcome');
  const camera = require<HTMLButtonElement>('[data-camera]');
  const cooldowns = new Map<Spell, HTMLButtonElement>();
  const spiritReceipts = require<HTMLDivElement>('.nec-receipt');
  let ordersSignature = '';
  let visibleRoster = -1;
  let lastReceipt = { text: '', tick: -1000 };
  const tabs = rosters.map((roster,index) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.dataset.roster = String(index);
    tab.innerHTML = `${roster.label} <kbd>${roster.key}</kbd>`;
    rosterTabs.append(tab);
    return tab;
  });

  const ui = { hud, menu, menuItems, help, hint, marker, keys, rosterTabs, camera, invoke, cancel, endMuster,
    helpButton: require<HTMLButtonElement>('[data-help]'), close: require<HTMLButtonElement>('[data-close]'),
    orderButton: require<HTMLButtonElement>('[data-orders]'), restart: require<HTMLButtonElement>('[data-restart]'),
  };

  function update(frame: RenderFrame, selected: Spell, siphon: Siphon, facing: Facing, locked: boolean, ready: boolean, targetMode: boolean) {
    const tactical = frame.player.camera === 'tactical';
    hud.classList.toggle('tactical', tactical);
    camera.firstChild!.textContent = tactical ? 'Eye level ' : 'Ritual view ';
    hint.hidden = ready && (locked || tactical || !help.hidden || frame.outcome !== 'ongoing');
    if (ready) hint.textContent = 'Click the battlefield to look around';
    const player = frame.actors.find((actor) => actor.id === frame.player.actorId);
    require<HTMLProgressElement>('.nec-vitality').value = player ? player.vitality / player.maxVitality : 0;
    require<HTMLProgressElement>('.nec-stamina').value = frame.melee.stamina / frame.melee.maxStamina;
    const company = frame.companies.find((member) => member.id === frame.command?.companyId);
    command.hidden = company === undefined;
    if (company) {
      require('.nec-command strong').textContent = company.name;
      require('.nec-command small').textContent = `${orderNames[company.order]} · ${company.broken ? 'Broken' : `${Math.round(company.cohesion * 100)}% cohesion`}`;
    } else {
      menu.hidden = true;
    }
    const signature = frame.command?.orders.join(':') ?? '';
    if (signature !== ordersSignature) {
      menuItems.replaceChildren();
      for (const order of frame.command?.orders ?? []) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = orderNames[order];
        button.dataset.order = order;
        menuItems.append(button);
      }
      ordersSignature = signature;
    }
    const activeRoster = rosters.findIndex((roster) => roster.spells.includes(selected));
    if (activeRoster !== visibleRoster) {
      visibleRoster = activeRoster;
      keys.replaceChildren();
      cooldowns.clear();
      tabs.forEach((tab,index) => tab.setAttribute('aria-pressed',String(index === activeRoster)));
      for (const [index,id] of rosters[activeRoster].spells.entries()) {
        const spell = spells.find((candidate) => candidate.id === id)!;
        const button = document.createElement('button');
        button.type = 'button';
        button.title = `${index + 1} ${spell.name} · ${spell.hint}`;
        button.setAttribute('aria-label',spell.name);
        button.dataset.spell = spell.id;
        button.innerHTML = `<kbd>${index + 1}</kbd><span>${spell.mark}</span>`;
        keys.append(button);
        cooldowns.set(id,button);
      }
    }
    for (const [id, button] of cooldowns) {
      button.setAttribute('aria-pressed', String(selected === id));
      button.classList.toggle('cooling', Boolean(frame.magic.cooldowns?.[id]));
    }
    const staged = ritualControls(frame,selected);
    const activeMuster = frame.magic.graveMuster;
    const activeCloud = frame.magic.deathCloud;
    musterStatus.hidden = !activeMuster;
    if (activeMuster) {
      require('.nec-muster-status strong').textContent = `Grave Muster · ${activeMuster.raisedCount}/${activeMuster.maxZombies} zombies`;
      const grace = Math.max(0, Math.ceil((activeMuster.expiresAt - frame.tick) * frame.dt));
      require('.nec-muster-status small').textContent = activeMuster.phase === 'active' ? 'Stay within the tether' : `The raised fade in ${grace}s`;
      endMuster.hidden = activeMuster.phase !== 'active';
      endMuster.querySelector('kbd')!.hidden = selected !== 'grave-muster';
    }
    const selectedRitual = staged?.spell === selected ? staged : undefined;
    require('.nec-spell-label strong').textContent = targetMode ? 'Choose artillery target' : spellName(selected);
    const placement = tactical && (selected === 'bell-beneath' || selected === 'black-needle' || selected === 'fireball' || selected === 'fog-cloud' || selected === 'earth-wall');
    require('.nec-spell-label small').textContent = targetMode ? 'Click to confirm · Esc to cancel' : selected === 'collector'
      ? `Q Cast · G Siphon ${siphon}` : stagedRituals.includes(selected)
        ? selectedRitual?.phase === 'ready' ? 'Q Invoke' : selectedRitual?.phase === 'committed' ? 'Invoked' : selectedRitual ? 'Stay inside the circle'
          : selected === 'grave-muster' && activeMuster && frame.magic.cooldowns?.[selected] ? activeMuster.phase === 'active' ? 'Raising automatically' : 'Fading'
          : selected === 'grave-muster' && activeMuster?.phase === 'active' ? tactical ? 'Click to prepare a replacement' : 'Q Choose replacement site'
          : selected === 'death-cloud' && activeCloud ? 'Advancing'
          : tactical ? selected === 'death-cloud' ? 'Click to aim and charge' : 'Click to set site and charge' : 'Q Choose site in ritual view'
        : placement ? 'Click to place · Q Cast' : 'Q Cast';
    require('.nec-facing').dataset.facing = facing;
    const activeRitual = staged ?? frame.magic.rituals.at(-1);
    const fireball = frame.magic.fireballWindup;
    const field = !activeRitual && activeCloud;
    ritual.hidden = !activeRitual && !fireball && !field;
    ritual.classList.toggle('sun',staged?.spell === 'sun-strike');
    ritual.classList.toggle('grave',staged?.spell === 'grave-muster');
    ritual.classList.toggle('ash',staged?.spell === 'death-cloud' || Boolean(field && field === activeCloud));
    ritualActions.hidden = !staged || staged.phase === 'committed';
    invoke.hidden = staged?.phase !== 'ready';
    invoke.querySelector('kbd')!.hidden = staged?.spell !== selected;
    if (activeRitual) {
      const name = spellName(activeRitual.spell);
      ritualName.textContent = staged ? staged.phase === 'ready' ? `${name} ready` : staged.phase === 'committed' ? `${name} invoked` : `Charging ${name}` : name;
      ritualProgress.value = activeRitual.progress;
    } else if (fireball) {
      ritualName.textContent = 'Preparing Fireball';
      ritualProgress.value = fireball.progress;
    } else if (field) {
      ritualName.textContent = 'Death Cloud advancing';
      ritualProgress.value = (field.expiresAt - frame.tick) / Math.max(1,field.expiresAt - field.startedAt);
    }
    if (frame.tick < lastReceipt.tick) lastReceipt = { text: '', tick: -1000 };
    const message = frame.magic.message || frame.battle.message;
    if (message && message !== lastReceipt.text) lastReceipt = { text: message, tick: frame.tick };
    const glass = frame.cues.some((cue) => cue.kind==='ward-shatter' && cue.targetId===frame.player.actorId && frame.tick-cue.tick<31);
    const active = frame.magic.spirits.length;
    spiritReceipts.textContent = glass ? 'Funeral Glass shattered' : frame.tick-lastReceipt.tick<88
      ? lastReceipt.text : active>0 ? `${active} ${active===1 ? 'soul' : 'souls'} bound` : '';
    outcome.hidden = frame.outcome === 'ongoing';
    if (!outcome.hidden) require('.nec-outcome h1').textContent = frame.outcome === 'victory'
      ? 'The red line is broken' : player?.life === 'dead' ? 'The wizard has fallen' : 'The blue line is broken';
  }

  return { ...ui, update };
}
