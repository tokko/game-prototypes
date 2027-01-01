import * as THREE from 'three';

const byId = id => document.getElementById(id);

export function createUi(onRestart) {
  const radial = byId('spell-radial');
  const radialElements = [...radial.querySelectorAll('.element')];
  const trail = byId('gesture-trail');
  const outcome = byId('outcome');
  const feedbackNode = byId('cast-feedback');
  let feedbackUntil = 0;
  let prepared = false;

  byId('restart').addEventListener('click', onRestart);

  function feedback(text, kind = 'hint', seconds = 2.8) {
    feedbackNode.textContent = text;
    feedbackNode.dataset.kind = kind;
    feedbackUntil = performance.now() + seconds * 1000;
  }

  function update(snapshot) {
    const player = snapshot.player;
    const hpFraction = Math.max(0, player.hp / player.maxHp);
    const manaFraction = Math.max(0, player.mana / player.maxMana);
    byId('health-fill').style.width = `${hpFraction * 100}%`;
    byId('health-value').textContent = `${Math.ceil(player.hp)}/${player.maxHp}`;
    byId('mana-fill').style.width = `${manaFraction * 100}%`;
    byId('mana-value').textContent = `${Math.floor(player.mana)}`;
    byId('phase-label').textContent = snapshot.phase.toUpperCase();
    const seconds = Math.max(0, Math.ceil(snapshot.secondsToDawn));
    byId('clock-label').textContent = snapshot.phase === 'dusk' ? 'PORTAL RISING' : snapshot.phase === 'dawn' ? 'FIRST LIGHT' : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} TO DAWN`;
    byId('cycle').style.setProperty('--phase-progress', `${Math.max(0, Math.min(100, snapshot.phaseProgress * 100))}%`);
    prepared = player.preparedSpell === 'ice';
    byId('spell-state').textContent = prepared ? 'ICE PREPARED' : 'NO SPELL PREPARED';
    byId('spell-name').textContent = prepared ? 'ICE BOLT / ICE WALL' : 'SWORD & STEEL';
    const objective = snapshot.phase === 'dusk'
      ? 'The pass is quiet.<br>Gather yourself before sunfall.'
      : snapshot.phase === 'night'
        ? 'The portal is open.<br>Collect each soul before dawn.'
        : 'The light returns.<br>Watch the ice give way.';
    byId('objective').innerHTML = objective;
    if (snapshot.outcome === 'dead' || snapshot.outcome === 'survived') {
      outcome.hidden = false;
      const survived = snapshot.outcome === 'survived';
      byId('outcome-kicker').textContent = survived ? 'DAWN' : 'THE PASS HAS FALLEN';
      byId('outcome-title').textContent = survived ? 'THE PASS HOLDS' : 'THE NIGHT TAKES YOU';
      byId('outcome-message').textContent = survived
        ? `You collected ${snapshot.stats.soulsCollected} ${snapshot.stats.soulsCollected === 1 ? 'soul' : 'souls'} and harvested ${snapshot.stats.manaCollected} mana. Remaining souls faded at first light.`
        : `You survived ${Math.floor(snapshot.time)} seconds and recovered ${snapshot.stats.soulsCollected} souls.`;
      outcome.dataset.outcome = snapshot.outcome;
    } else outcome.hidden = true;
    if (performance.now() > feedbackUntil) feedbackNode.dataset.kind = '';
  }

  function handleEvents(events) {
    for (const event of events) {
      if (event.type === 'soulCollected') feedback(`Soul claimed · +${event.value} mana`, 'success');
      else if (event.type === 'wallBuilt') feedback('Ice wall raised', 'success');
      else if (event.type === 'sword' && event.reason) feedback(event.reason, 'hint');
      else if (event.type === 'hit' && event.entityId?.startsWith('beast-')) feedback(`Beast hit · ${event.value} damage`, 'success');
      else if (event.type === 'demonKilled') feedback('Beast slain. Collect its soul.', 'success');
      else if (event.type === 'cast' && event.entityId?.startsWith('bolt-') && event.value > 0) feedback(`Ice bolt launched · −${event.value} mana`, 'success');
      else if (event.type === 'rejected') feedback(event.reason ?? 'The spell cannot take hold there.', 'error');
      else if (event.type === 'sunfall') feedback('The portal opens. Hold the pass.', 'error', 4);
      else if (event.type === 'dawn') feedback('Dawn. The remaining souls are lost.', 'hint', 4);
    }
  }

  function showRadial(x, y, selected) {
    radial.hidden = false;
    const half = 160;
    const px = Math.max(half + 10, Math.min(window.innerWidth - half - 10, x));
    const py = Math.max(half + 26, Math.min(window.innerHeight - half - 20, y));
    radial.style.left = `${px}px`;
    radial.style.top = `${py}px`;
    radialElements.forEach(element => element.classList.toggle('selected', selected.has(element.dataset.element)));
    radial.classList.toggle('complete', selected.has('water') && selected.has('cold'));
    radial.querySelector('.radial-prompt').textContent = radial.classList.contains('complete')
      ? 'WATER + COLD · RELEASE TO PREPARE ICE'
      : 'SWEEP THROUGH BOTH ELEMENTS';
    return { x: px, y: py };
  }

  function hideRadial() { radial.hidden = true; }

  function showTrail(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    trail.style.display = 'block';
    trail.style.left = `${x1}px`;
    trail.style.top = `${y1}px`;
    trail.style.width = `${Math.hypot(dx, dy)}px`;
    trail.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
  }

  function showTrailFromWorld(points, camera, canvas) {
    if (points.length < 2) return;
    const start = new THREE.Vector3(points[0].x, 0.08, points[0].z);
    const end = new THREE.Vector3(points[points.length - 1].x, 0.08, points[points.length - 1].z);
    start.project(camera);
    end.project(camera);
    const bounds = canvas.getBoundingClientRect();
    showTrail(bounds.left + (start.x + 1) * bounds.width / 2, bounds.top + (1 - start.y) * bounds.height / 2,
      bounds.left + (end.x + 1) * bounds.width / 2, bounds.top + (1 - end.y) * bounds.height / 2);
  }

  function setPreview(preview) {
    if (!preview) return;
    feedback(preview.valid ? `Ice wall · ${preview.cost} mana` : preview.reason, preview.valid ? 'success' : 'error', 0.1);
  }

  return {
    update,
    handleEvents,
    showRadial,
    hideRadial,
    showTrail,
    showTrailFromWorld,
    setPreview,
    hideTrail() { trail.style.display = 'none'; },
    feedback,
    isPrepared() { return prepared; }
  };
}

