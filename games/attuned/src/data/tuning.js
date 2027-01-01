// Every rule number that does not belong to one spell, status or actor (TECH.md 14 to 22).
// Seconds, metres, m/s; keys ending in Deg are degrees.
export const tuning = Object.freeze({
  combat: {
    staggerDur: 0.8, poiseReset: 3, heavyHit: 15, mobilityImmune: 0.2, mobilityCancelFrom: 0.6,
    reviveFrac: 0.3, downControlDelay: 0.6, castBuffer: 0.2, maxHitRounds: 4, maxHits: 128,
    aiInterval: 6, softPush: 4, friction: 12, leashReturn: 45,
  },
  move: {
    swim: 2.5, maxSlopeDeg: 44, step: 0.35, gravity: 20, slideIterations: 3, maxWade: 0.5,
    edgeSoft: 6, followDistance: 3.5, companionTeleport: 35, pathCell: 2, pathExpansions: 4000,
  },
  ward: {
    manaPerPoint: 2, lockAfterBreak: 1.2, leakPerS: 2, leakAfter: 6, stripMult: 2,
  },
  bulwark: {
    radius: 2.6, arcDeg: 100, height: 3, dur: 1.2, perfect: 0.18, returnSpeed: 1.2, cd: 2.2,
    range: 14, manaPerPoint: 0.25, plates: 7,
  },
  shift: {
    drain: 0.1, ready: 0.25, frontEnd: 0.55, end: 0.7, minGap: 0.35,
  },
  afterglow: { dur: 1.2 },
  cadence: { max: 5, fade: 6, mana: 6, speedPerStep: 0.06, freeSigil: 'strike' },
  reaction: {
    lock: 0.4, shatter: 3, shatterChilled: 1.5, shatterCracked: 1.5, soakEvery: 0.5,
    electrifyWarn: 0.3, forkRange: 6, chainReach: 6,
  },
  ritual: {
    plant: 1.2, inscribe: 0.45, inscribeMana: 16, leave: 0.6, maxSigils: 5,
    sizeStep: 0.12, ashenSize: 0.6,
    damageBase: 45, damagePerStrike: 40, damagePerOther: 14,
    areaRef: 120, areaMin: 0.55, areaMax: 1.7,
    bindBase: 0.8, bindPer: 0.7, bindPull: 4,
    dwellPer: 8, dwellDamage: 0.12, dwellDamageStep: 0.04,
    echoGap: 0.8, echoDamage: 0.6, echoReach: 4,
    inkPerSigil: 10, reach: 40,
    gatherBase: 1.2, gatherPer: 0.325, breath: 0.12, strikeTail: 0.6, cooldown: 14,
    healBase: 25, healPerStrike: 15, mendDur: 5, mendPerBind: 2, meadowHeal: 4, meadowPer: 8, echoHeal: 0.6,
    reviveFrac: 0.3, wallGap: 3, targetAbove: 3, targetBelow: 2,
    ashen: { plant: 2, inscribe: 0.9, gather: 3, drawSpeed: 8, sigils: 3 },
    backlash: { r: 4, knockdown: 0.8 },
    forms: {
      pillar: { rBase: 2.5, rPer: 0.5 },
      rift: { half: 3, run: 0.4 },
      wave: { sweep: 12, perEcho: 4, run: 0.8 },
      chain: { r: 3.5, gap: 0.15 },
      vortex: { pull: 0.6 },
    },
  },
  stroke: {
    minStep: 0.1, resample: 0.5, pillarMax: 1.5, snapFrac: 0.08, snapMin: 1.5, snapMax: 3,
    fieldMin: 6, fieldTurnMinDeg: 225, fieldTurnMaxDeg: 450,
    riftDevFrac: 0.08, riftDevMin: 0.5, riftStraight: 0.85,
    vortexTurnDeg: 500, vortexCorrelation: 0.7,
    cornerDeg: 55, cornerWindow: 2.5, waveMinTurnDeg: 20,
    announce: 0.15, rayStep: 0.5, rayRefine: 6, cancelTime: 0.25, cancelLength: 1.5,
  },
  coin: { start: 'life', strong: 1.4, healCutPerWither: 0.08 },
  hold: {
    pourMax: 2, eclipseQueued: 3, stillpointQueued: 1.5,
  },
  camera: {
    roam: { distance: 7.5, pitchDeg: -12, fovDeg: 55, pivot: 1.5, ahead: 1, shoulder: 0.9 },
    fight: { distance: 10, pitchDeg: -20, fovDeg: 50, blend: 0.8, within: 25 },
    wheel: [[3.5, -8], [7.5, -12], [10, -20], [16, -38], [24, -62]],
    ritual: { distance: 20, ahead: 2.5, pitchDeg: -38, fovDeg: 42, pan: 30, wheel: [[12, -30, 46], [20, -38, 42], [34, -62, 42]] },
    witness: { back: 10, up: 4.5, fovDeg: 62, raise: 0.35 },
    phone: { distance: 0.85, fovAddDeg: 7, anchorX: 0.46, anchorY: 0.52 },
    landmarkPullDeg: 8, landmarkWithinDeg: 25, landmarkRateDeg: 3, landmarkAfter: 2,
    ground: 1.2, spring: 0.25, shakeMaxDeg: 0.6,
    feel: { freeze: 0.06, catchUp: 0.05, slowFactor: 0.3, slowDur: 0.25 },
  },
  assist: {
    ray: 1.2, phoneConeDeg: 60, phoneDrag: 72, stickDead: 10, tapHold: 0.15, holdMove: 10,
    twoFingerGap: 0.08, twoFingerDur: 0.2, pillarPress: 0.25,
  },
  ai: {
    score: 0.1, keep: 0.4, tellsOnPlayer: { melee: 2, ranged: 2 }, tellsOnParty: { melee: 3, ranged: 3 },
    offscreenTell: 0.3, aimLineRadius: 1.2, reservePrime: 3,
  },
  pause: { maxOrders: 3, orderWait: 1 },
  save: { key: 'attuned.save.v1', badKey: 'attuned.save.bad', version: 1, maxBytes: 4096 },
});
