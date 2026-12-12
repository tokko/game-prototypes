const COLORS = {
  violet: 0xa66ce3,
  violetCore: 0xcbb5ec,
  cyan: 0x66f3ff,
  amber: 0xffb847,
  gold: 0xe7ad59,
  red: 0xd95054,
  smoke: 0xd8d4d0,
};

const clamp01 = value => Math.max(0, Math.min(1, value));

function makeMaterial(THREE, color, options = {}) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: options.opacity !== undefined,
    opacity: options.opacity ?? 1,
    depthWrite: options.opacity === undefined,
    blending: options.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: options.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    toneMapped: false,
  });
}

function attach(scene, object) {
  scene.add(object);
  return object;
}

function worldPosition(object, target, fallback) {
  if (object?.getWorldPosition) return object.getWorldPosition(target);
  return target.copy(fallback);
}

function facingVector(THREE, state) {
  const yaw = state?.facing ?? 0;
  return new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
}

function makeSpell(THREE, scene) {
  const group = new THREE.Group();
  const spellViolet = 0x9954df;
  const spellCore = 0xb78ae8;
  const core = new THREE.Mesh(new THREE.SphereGeometry(.067, 18, 14), makeMaterial(THREE, spellCore, { additive: true }));
  const shell = new THREE.Mesh(new THREE.SphereGeometry(.105, 20, 16), makeMaterial(THREE, spellViolet, { opacity: .32 }));
  group.add(shell, core);

  const ribbons = [];
  for (let index = 0; index < 3; index += 1) {
    const points = [];
    const turns = Math.PI * 1.25;
    for (let step = 0; step <= 26; step += 1) {
      const progress = step / 26;
      const angle = progress * turns + index * Math.PI * 2 / 3;
      const radius = .09 + progress * .025;
      points.push(new THREE.Vector3(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius,
        (progress - .5) * .14,
      ));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const ribbon = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, index === 0 ? .006 : .0035, 4, false),
      makeMaterial(THREE, index === 1 ? COLORS.cyan : spellViolet, { opacity: .68 }));
    group.add(ribbon);
    ribbons.push(ribbon);
  }

  const sparks = new THREE.Group();
  for (let index = 0; index < 3; index += 1) {
    const angle = Math.PI * 2 * index / 3;
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(.012, 0),
      makeMaterial(THREE, index % 2 ? COLORS.violetCore : COLORS.cyan, { additive: true }));
    spark.userData.angle = angle;
    sparks.add(spark);
  }
  group.add(sparks);
  attach(scene, group);
  group.visible = false;
  return { group, ribbons, sparks };
}

function makeWard(THREE, scene) {
  const group = new THREE.Group();
  const rows = 14;
  const columns = 32;
  const radialSegments = 10;
  const positions = [];
  const indices = [];
  const rings = radialSegments + 1;
  for (let radial = 0; radial < rings; radial += 1) {
    const radius = radial / radialSegments;
    for (let point = 0; point < columns; point += 1) {
      const angle = point / columns * Math.PI * 2;
      const x = Math.cos(angle) * .55 * radius;
      const y = Math.sin(angle) * .87 * radius;
      positions.push(x, y, .16 * (1 - (x / .55) ** 2) * radius);
      if (radial < radialSegments) {
        const start = radial * columns + point;
        const next = radial * columns + (point + 1) % columns;
        const outer = start + columns;
        const outerNext = next + columns;
        indices.push(start, outer, next, next, outer, outerNext);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const panel = new THREE.Mesh(geometry, makeMaterial(THREE, COLORS.violet, { opacity: .085, doubleSided: true }));
  group.add(panel);

  const edgePoints = [];
  for (let point = 0; point <= columns; point += 1) {
    const angle = point / columns * Math.PI * 2;
    const x = Math.cos(angle) * .55;
    edgePoints.push(new THREE.Vector3(x, Math.sin(angle) * .87, .16 * (1 - (x / .55) ** 2)));
  }
  const edge = new THREE.Line(new THREE.BufferGeometry().setFromPoints(edgePoints),
    makeMaterial(THREE, 0x8b51c9, { opacity: .68 }));
  group.add(edge);

  const runePoints = [];
  for (let point = 0; point < columns; point += 1) {
    if (point % 8 === 0) continue;
    const angle = point / columns * Math.PI * 2;
    const x = Math.cos(angle) * .47;
    runePoints.push(new THREE.Vector3(x, Math.sin(angle) * .75, .16 * (1 - (x / .55) ** 2) * .92));
  }
  const rune = new THREE.Points(new THREE.BufferGeometry().setFromPoints(runePoints),
    new THREE.PointsMaterial({ color: COLORS.violetCore, size: .018, transparent: true, opacity: .42, sizeAttenuation: true }));
  group.add(rune);

  attach(scene, group);
  group.visible = false;
  return group;
}

function makeProjectile(THREE, scene, projectile) {
  const group = new THREE.Group();
  const rune = projectile.rune;
  const color = rune === 'spark' ? 0xffd363 : rune === 'force' ? 0xa995ff : rune === 'frost' ? 0xc9f5ff
    : projectile.kind === 'counter' ? COLORS.cyan : projectile.kind === 'pistol' ? COLORS.gold : COLORS.amber;
  const shape = rune === 'spark' ? new THREE.ConeGeometry(.035, .28, 5)
    : rune === 'force' ? new THREE.TorusGeometry(.16, .021, 6, 18).rotateX(Math.PI / 2)
      : rune === 'frost' ? new THREE.OctahedronGeometry(.12, 0).scale(.67, 1.75, .67)
        : new THREE.SphereGeometry(projectile.kind === 'pistol' ? .034 : .105, 14, 10);
  const core = new THREE.Mesh(shape,
    makeMaterial(THREE, color, { additive: true }));
  if (!rune && projectile.kind !== 'pistol') {
    group.add(new THREE.Mesh(new THREE.SphereGeometry(projectile.kind === 'spell' ? .17 : .125, 14, 10),
      makeMaterial(THREE, color, { opacity: .23, additive: true })));
  }
  group.add(core);

  const trailMaterial = makeMaterial(THREE, color, { opacity: .42, additive: true });
  const trail = new THREE.Mesh(new THREE.CylinderGeometry(.008, projectile.kind === 'cantrip' ? .025 : .045, 1, 7, 1, true), trailMaterial);
  group.add(trail);
  attach(scene, group);
  return { group, core, trail, rune };
}

function pointEffect(THREE, scene, type, point) {
  const group = new THREE.Group();
  const origin = new THREE.Vector3(point?.x ?? 0, point?.y ?? 1.15, point?.z ?? 0);
  group.position.copy(origin);
  const effects = [];
  const duration = type === 'sever' ? 1.4 : type === 'pistol' ? .95 : type === 'parry' ? .32 : .52;

  if (type === 'pistol') {
    const flash = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 9), makeMaterial(THREE, COLORS.gold, { additive: true }));
    flash.scale.set(1.25, .8, 1.7);
    group.add(flash);
    effects.push({ mesh: flash, from: 1, to: .01 });
    for (let index = 0; index < 6; index += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(.08 + index % 2 * .025, 10, 8),
        makeMaterial(THREE, COLORS.smoke, { opacity: .3 }));
      const angle = index * Math.PI / 3;
      puff.position.set(Math.cos(angle) * .05, .03 + index * .025, Math.sin(angle) * .05);
      group.add(puff);
      effects.push({ mesh: puff, from: 1, to: .01, smoke: true, angle });
    }
  } else if (type === 'parry') {
    const star = new THREE.Shape();
    for (let index = 0; index < 14; index += 1) {
      const angle = index * Math.PI / 7 + .18;
      const radius = index % 2 ? .018 : .062 + (index % 3) * .009;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (index === 0) star.moveTo(x, y);
      else star.lineTo(x, y);
    }
    star.closePath();
    const flash = new THREE.Mesh(new THREE.ShapeGeometry(star),
      makeMaterial(THREE, 0xffd29a, { opacity: .9, additive: true, doubleSided: true }));
    group.add(flash);
    effects.push({ mesh: flash, from: 1, to: .35, scale: true, fadeDuration: .18, opacity: .9 });
    for (let index = 0; index < 11; index += 1) {
      const angle = index * Math.PI * 2 / 11 + Math.sin(index * 2.7) * .16;
      const length = .028 + (index * 7 % 5) * .009;
      const radius = .055 + (index * 3 % 4) * .017;
      const streak = new THREE.Mesh(new THREE.CylinderGeometry(0, .0035, length, 4),
        makeMaterial(THREE, index % 3 ? 0xffb66f : 0xffddad, { opacity: .72, additive: true }));
      streak.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, .006);
      streak.rotation.z = angle - Math.PI / 2;
      group.add(streak);
      const speed = .12 + (index % 4) * .045;
      effects.push({ mesh: streak, velocity: new THREE.Vector3(Math.cos(angle) * speed, Math.sin(angle) * speed, 0),
        fadeDuration: .23 + (index % 3) * .04, opacity: .72 });
    }
  } else if (type === 'block') {
    const color = COLORS.violet;
    for (let index = 0; index < 4; index += 1) {
      const material = makeMaterial(THREE, color, { opacity: .86, additive: true });
      const streak = new THREE.Mesh(new THREE.CylinderGeometry(.004, .011, .11 + index % 2 * .035, 5), material);
      const angle = Math.PI * 2 * index / 4 + Math.PI / 4;
      streak.position.set(Math.cos(angle) * .045, Math.sin(angle) * .045, 0);
      streak.rotation.z = Math.PI / 2 + angle;
      group.add(streak);
      effects.push({ mesh: streak, from: 1, to: .02, velocity: new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0) });
    }
  } else {
    const color = type === 'intercept' ? COLORS.cyan
      : type === 'ward-hit' ? COLORS.violetCore
        : type === 'hit' || type === 'sever' || type === 'execute' ? COLORS.red
          : COLORS.amber;
    const wardHit = type === 'ward-hit';
    const intercept = type === 'intercept';
    const ringCount = wardHit ? 3 : intercept ? 1 : 0;
    for (let index = 0; index < ringCount; index += 1) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(wardHit ? .09 + index * .045 : .09, .008, 4, 32),
        makeMaterial(THREE, color, { opacity: wardHit ? .48 : .72, additive: true }));
      group.add(ring);
      effects.push({ mesh: ring, from: 1, to: wardHit ? 2.4 + index * .3 : 3.7, scale: true });
    }
    const count = wardHit ? 2 : type === 'sever' ? 11 : type === 'intercept' ? 8 : 5;
    for (let index = 0; index < count; index += 1) {
      const angle = Math.PI * 2 * index / count;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(type === 'sever' ? .035 : .025, 0),
        makeMaterial(THREE, color, { additive: true }));
      group.add(shard);
      effects.push({ mesh: shard, velocity: new THREE.Vector3(Math.cos(angle), .4 + index % 3 * .25, Math.sin(angle)), from: 1, to: .02 });
    }
  }
  attach(scene, group);
  return { group, effects, elapsed: 0, duration, type };
}

/** Combat-specific, disposable presentation effects that follow live actor sockets. */
export function createCombatEffects(THREE, scene) {
  const spell = makeSpell(THREE, scene);
  const ward = makeWard(THREE, scene);
  const projectiles = new Map();
  const transients = new Map();
  let elapsed = 0;
  let lastFrame = -1;

  function actorSocket(actors, id, name) {
    const actor = actors?.[id];
    if (!actor) return null;
    return actor.parts?.[name] ?? (name === 'leftPalm' ? actor.parts?.handLeft : null);
  }

  function updateHeldSpell(world, actors) {
    const fighter = world.fighters.hero;
    spell.group.visible = Boolean(fighter.heldSpell && fighter.status === 'active' && fighter.capacity.cast > 0 && fighter.action.kind !== 'execution');
    if (!spell.group.visible) return;
    const palm = actorSocket(actors, 'hero', 'leftPalm');
    const fallback = new THREE.Vector3(fighter.position.x - .32, 1.2, fighter.position.z - .48);
    worldPosition(palm, spell.group.position, fallback);
    const forward = facingVector(THREE, fighter);
    spell.group.position.addScaledVector(forward, .19).add(new THREE.Vector3(0, .095, 0));
    const runeCount = fighter.heldSpell.runes?.length ?? 0;
    spell.group.scale.setScalar(runeCount >= 3 ? .9 : .46 + Math.max(0, runeCount - 1) * .16);
    spell.group.rotation.y = fighter.facing ?? 0;
    spell.group.rotation.z = Math.sin(elapsed * 1.4) * .06;
    spell.sparks.children.forEach((spark, index) => {
      const angle = spark.userData.angle + elapsed * (index % 2 ? -1.2 : 1.15);
      const radius = .18 + .025 * Math.sin(elapsed * 2 + index);
      spark.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, .015 * Math.sin(elapsed * 4 + index));
    });
  }

  function updateWard(world, actors) {
    const fighter = world.fighters.hero;
    ward.visible = Boolean(fighter.wardActive);
    if (!ward.visible) return;
    const palm = actorSocket(actors, 'hero', 'leftPalm');
    const fallback = new THREE.Vector3(fighter.position.x, 1.15, fighter.position.z);
    worldPosition(palm, ward.position, fallback);
    ward.position.addScaledVector(facingVector(THREE, fighter), .56);
    ward.position.y -= .03;
    ward.rotation.y = fighter.facing ?? 0;
  }

  function updateProjectiles(world) {
    const active = new Set();
    for (const projectile of world.projectiles) {
      active.add(projectile.id);
      let visual = projectiles.get(projectile.id);
      if (!visual) {
        visual = makeProjectile(THREE, scene, projectile);
        projectiles.set(projectile.id, visual);
      }
      const position = new THREE.Vector3(projectile.position.x, projectile.position.y, projectile.position.z);
      visual.group.position.copy(position);
      const previous = new THREE.Vector3(projectile.previousPosition.x, projectile.previousPosition.y, projectile.previousPosition.z);
      const direction = position.clone().sub(previous);
      const distance = direction.length();
      visual.trail.visible = distance > .001;
      if (distance > .001) {
        visual.trail.position.copy(previous).sub(position).multiplyScalar(.5);
        visual.trail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
        if (visual.rune) visual.core.quaternion.copy(visual.trail.quaternion);
        visual.trail.scale.y = Math.max(distance * 2.6, .08);
      }
    }
    for (const [id, visual] of projectiles) {
      if (active.has(id)) continue;
      scene.remove(visual.group);
      visual.group.traverse(child => {
        child.geometry?.dispose();
        child.material?.dispose();
      });
      projectiles.delete(id);
    }
  }

  function processEvent(world, actors, event) {
    if (transients.has(event.id)) return;
    if (event.type === 'parry' || event.type === 'block' || event.type === 'ward-hit'
      || event.type === 'intercept' || event.type === 'hit' || event.type === 'sever' || event.type === 'execute') {
      const contact = event.type === 'parry'
        ? actorSocket(actors, event.fighterId, 'bladeContact')
        : event.type === 'execute' ? actors[event.targetId]?.bones?.Head : null;
      const position = contact?.getWorldPosition
        ? contact.getWorldPosition(new THREE.Vector3())
        : event.point;
      transients.set(event.id, pointEffect(THREE, scene, event.type, position));
      return;
    }
    if (event.type === 'pistol' && event.kind === 'fire') {
      const muzzle = actorSocket(actors, event.fighterId, 'muzzle');
      const fallback = new THREE.Vector3(event.point?.x ?? 0, event.point?.y ?? 1.2, event.point?.z ?? 0);
      const position = worldPosition(muzzle, new THREE.Vector3(), fallback);
      transients.set(event.id, pointEffect(THREE, scene, 'pistol', position));
    }
  }

  function updateTransients(world, actors, dt) {
    const frame = world.frame;
    if (frame !== lastFrame) {
      lastFrame = frame;
      for (const event of world.events) processEvent(world, actors, event);
    }
    for (const [id, effect] of transients) {
      effect.elapsed += dt;
      const progress = clamp01(effect.elapsed / effect.duration);
      for (const item of effect.effects) {
        if (item.scale) {
          const size = item.from + (item.to - item.from) * progress;
          item.mesh.scale.setScalar(size);
        } else if (item.velocity) {
          item.mesh.position.addScaledVector(item.velocity, dt * (item.smoke ? .2 : 1.2));
        }
        if (item.fadeDuration) {
          item.mesh.material.opacity = item.opacity * (1 - clamp01(effect.elapsed / item.fadeDuration)) ** 1.3;
        } else if (item.smoke) {
          const puffScale = 1 + progress * 2.2;
          item.mesh.scale.setScalar(puffScale);
          item.mesh.material.opacity = .3 * (1 - progress);
        } else if (item.mesh.material.opacity < 1) {
          item.mesh.material.opacity = item.from + (.02 - item.from) * progress;
        }
      }
      if (progress >= 1) {
        scene.remove(effect.group);
        effect.group.traverse(child => {
          child.geometry?.dispose();
          child.material?.dispose();
        });
        transients.delete(id);
      }
    }
  }

  function reset() {
    spell.group.visible = false;
    ward.visible = false;
    for (const visual of projectiles.values()) {
      scene.remove(visual.group);
      visual.group.traverse(child => {
        child.geometry?.dispose();
        child.material?.dispose();
      });
    }
    projectiles.clear();
    for (const effect of transients.values()) {
      scene.remove(effect.group);
      effect.group.traverse(child => {
        child.geometry?.dispose();
        child.material?.dispose();
      });
    }
    transients.clear();
    elapsed = 0;
    lastFrame = -1;
  }

  return {
    update(world, actors, dt) {
      elapsed += dt;
      updateHeldSpell(world, actors);
      updateWard(world, actors);
      updateProjectiles(world);
      updateTransients(world, actors, dt);
    },
    reset,
  };
}
