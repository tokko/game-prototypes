// Shared shapes of ARCHITECTURE.md, for editors and readers. No code.

/** @typedef {{ x: number, z: number }} Point */

/**
 * @typedef {{ type: 'disc', x: number, z: number, r: number }
 *   | { type: 'ring', x: number, z: number, r: number, r0: number }
 *   | { type: 'sector', x: number, z: number, r: number, yaw: number, half: number, r0?: number }
 *   | { type: 'capsule', ax: number, az: number, bx: number, bz: number, r: number }
 *   | { type: 'poly', pts: number[] }
 *   | { type: 'multi', items: Shape[] }} Shape
 */

/** @typedef {1 | 2 | 3 | 4 | 'sig'} Slot */
/** @typedef {'frost' | 'fire' | 'storm' | 'stone' | 'void' | 'tide' | 'lifedeath'} Element */

/**
 * @typedef {object} Snapshot
 * @property {number} tick
 * @property {number} time
 * @property {boolean} paused
 * @property {number} seed
 * @property {'roam' | 'fight' | 'ritual' | 'defeat' | 'ending'} mode
 * @property {string} region
 * @property {number} controlled
 * @property {ActorView[]} actors         party in fixed order wolf, minotaur, naga, heron, then enemies
 * @property {ProjectileView[]} projectiles
 * @property {ZoneView[]} zones
 * @property {BeamView[]} beams
 * @property {BulwarkView[]} bulwarks
 * @property {RitualView[]} rituals
 * @property {SolidView[]} solids
 * @property {{ id: string, x: number, y: number, z: number, broken: boolean, brokenAt: number }[]} anchors
 * @property {{ id: string, x: number, y: number, z: number, lit: boolean }[]} waystones
 * @property {Threat[]} threats
 * @property {{ step: string, text: string, target: Point | null }} quest
 * @property {Set<string>} discovered     reaction ids
 * @property {{ id: string, text: string } | null} interact
 */

/**
 * @typedef {object} Threat
 * @property {number} id
 * @property {'tell' | 'footprint' | 'projectile'} kind
 * @property {Shape} shape
 * @property {number} t0
 * @property {number} until
 * @property {number} actorId
 * @property {boolean} heavy
 */

/**
 * @typedef {object} ActorView
 * @property {number} id
 * @property {string} kind
 * @property {'party' | 'ashen'} side
 * @property {string} name
 * @property {number} [phase]             Magister 1 to 3
 * @property {number} x
 * @property {number} y
 * @property {number} z
 * @property {number} px                  p* = previous tick
 * @property {number} py
 * @property {number} pz
 * @property {number} yaw
 * @property {number} pyaw
 * @property {number} moveYaw
 * @property {number} speed
 * @property {boolean} airborne
 * @property {number} water
 * @property {number} r
 * @property {number} h
 * @property {boolean} alive
 * @property {boolean} down
 * @property {number} hp
 * @property {number} hpMax
 * @property {number} mana
 * @property {number} manaMax
 * @property {number} poise
 * @property {number} poiseMax
 * @property {Element | null} element
 * @property {{ from: Element, to: Element, t0: number, readyAt: number, until: number } | null} shift
 * @property {{ element: Element, until: number } | null} afterglow
 * @property {{ steps: number, until: number }} cadence
 * @property {'life' | 'death' | null} coin
 * @property {{ v: number, max: number, element: Element | null, committing: boolean, lockUntil: number, leaking: boolean }} ward
 * @property {Act | null} act
 * @property {HoldView | null} hold
 * @property {number} ritual              id of the ritual that plants the actor, 0 = none
 * @property {'tactical' | 'strategic'} stance
 * @property {{ id: string, stacks: number, t0: number, until: number, owner: number }[]} statuses  oldest first
 * @property {Record<string, { readyAt: number, dur: number }>} cd
 * @property {{ spell: string, until: number, left: number } | null} again
 * @property {object[]} orders
 * @property {number} targetId
 * @property {boolean} engaged
 * @property {boolean} ai
 * @property {number} immuneUntil
 * @property {boolean} hidden             in a Mirrorpool's mist
 * @property {boolean} swimming
 * @property {number} ritualReadyAt
 */

/**
 * @typedef {object} Act
 * @property {'cast' | 'basic' | 'mobility' | 'stagger' | 'fall' | 'rise' | 'interact'} kind
 * @property {string} spell
 * @property {number} serial
 * @property {'tell' | 'run' | 'hold' | 'recover'} phase
 * @property {number} t0
 * @property {number} releaseAt
 * @property {number} until
 * @property {number} x
 * @property {number} z
 * @property {number} targetId
 * @property {number} k                   0..1 progress of 'hold' or 'run'
 */

/**
 * @typedef {object} HoldView
 * @property {'holder' | 'held'} role
 * @property {number} otherId
 * @property {'strike' | 'wind' | 'hold' | 'release' | 'torn'} phase
 * @property {number} t0
 * @property {number} until
 * @property {number} squeezes
 * @property {number} lastSqueeze
 */

/**
 * @typedef {{ id: number, spell: string, cast: number, owner: number, side: string, x: number, y: number,
 *   z: number, px: number, py: number, pz: number, vx: number, vy: number, vz: number, r: number,
 *   element: Element, sheath: Element | null, returned: boolean, targetId: number }} ProjectileView
 * @typedef {{ id: number, kind: string, spell: string, cast: number, owner: number, side: string,
 *   shape: Shape, y: number, t0: number, until: number, element: Element, body: string | null,
 *   electrified: boolean }} ZoneView
 * @typedef {{ id: number, spell: string, cast: number, owner: number, ax: number, ay: number, az: number,
 *   bx: number, by: number, bz: number, targetId: number, ramp: number }} BeamView
 * @typedef {{ id: number, owner: number, x: number, y: number, z: number, yaw: number, r: number,
 *   half: number, h: number, t0: number, perfectUntil: number, until: number, absorbed: number,
 *   side: string }} BulwarkView
 * @typedef {{ id: number, kind: 'obelisk' | 'ridge' | 'ice_jaw' | 'monolith', shape: Shape, h: number,
 *   owner: number, t0: number, until: number, colliderId: number }} SolidView
 */

/**
 * @typedef {object} RitualView
 * @property {number} id
 * @property {number} owner
 * @property {string} side
 * @property {number} x
 * @property {number} y
 * @property {number} z
 * @property {number} yaw
 * @property {'planting' | 'inscribing' | 'drawing' | 'gathering' | 'striking' | 'dwelling' | 'leaving'} phase
 * @property {number} t0
 * @property {number} until
 * @property {{ type: string, element: Element, side: 'life' | 'death' | null, t0: number, free: boolean }[]} sigils
 * @property {string | null} cataclysm
 * @property {string | null} dominant
 * @property {string | null} undertone
 * @property {{ used: number, max: number }} ink
 * @property {Float32Array | null} line   the line drawn so far, for both sides
 * @property {number} lineCount
 * @property {string | null} form
 * @property {Footprint | null} footprint
 * @property {{ at: number, done: boolean, shape: Shape }[]} strikes
 */

/**
 * @typedef {object} Footprint
 * @property {string} form
 * @property {Shape} shape
 * @property {Float32Array} points
 * @property {number} area
 * @property {Point} centre
 * @property {{ at: number, shape: Shape }[]} steps
 * @property {1 | -1} outward
 */

/**
 * @typedef {object} Hit
 * @property {number} src
 * @property {number} victim
 * @property {string} spell
 * @property {number} cast
 * @property {'spell' | 'tick' | 'basic'} cls      only 'spell' triggers reactions
 * @property {Element | null} element
 * @property {Element | null} [sheath]
 * @property {('impact' | 'ritual' | 'squeeze')[]} tags
 * @property {number} damage
 * @property {number} heal
 * @property {boolean} cleanse
 * @property {number} poise
 * @property {{ id: string, stacks: number, dur?: number, throughWard?: boolean } | null} prime
 * @property {{ x: number, z: number, up: number } | null} push
 * @property {number} x
 * @property {number} y
 * @property {number} z
 * @property {string | null} [cause]
 * @property {boolean} [echo]
 * @property {boolean} [strong]
 * @property {'life' | 'death'} [side]
 */

/**
 * @typedef {object} UiState
 * @property {'desktop' | 'phone'} layout
 * @property {number} now                 real seconds
 * @property {boolean} hidden
 * @property {{ x: number, y: number, z: number, targetId: number }} aim
 * @property {{ slot: Slot, preview: object } | null} aiming   shown on the ground by vfx/markers
 * @property {number | null} hoverId
 * @property {{ actorId: number, slot: Slot } | null} orderCursor
 * @property {{ points: Float32Array, count: number, form: string | null, ink: number } | null} stroke
 * @property {null | 'title' | 'pause' | 'map' | 'help' | 'settings'} menu
 * @property {Record<string, unknown>} settings
 */

/**
 * @typedef {object} Avatar
 * @property {number} id
 * @property {string} kind
 * @property {object} root                THREE.Group at the feet
 * @property {number} height
 * @property {number} radius
 * @property {Record<string, object>} sockets       THREE.Object3D by name
 * @property {(name: string, out: object) => object} socket    world position; unknown name = chest
 * @property {(out: Float32Array) => number} bonePoints       up to 24 points on the body
 * @property {(clip: string, options?: object) => void} play
 * @property {(layer?: string) => void} stop
 * @property {(clip: string) => boolean} has
 * @property {(seconds: number) => void} freeze      hit stop of this body only
 * @property {(view: ActorView, alpha: number, dt: number) => void} update
 * @property {() => void} dispose
 */

export {};
