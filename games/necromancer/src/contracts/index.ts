export type ActorId = string;
export type CompanyId = string;
export type Team = 'blue' | 'red';
export type CompanyKind = 'infantry' | 'artillery' | 'cavalry';
export type ActorRole = 'wizard' | 'sergeant' | 'infantry' | 'gunner' | 'cavalry' | 'skirmisher' | 'zombie';
export type CameraMode = 'first-person' | 'tactical';
export type Facing = 'left' | 'right' | 'high' | 'thrust';
export type Siphon = 'strength' | 'speed' | 'vitality';

export interface Point {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Pose extends Point {
  /** Radians. Forward is +Z at yaw 0; positive yaw turns toward +X. */
  readonly yaw: number;
}

export interface WallSegment {
  readonly from: Point;
  readonly to: Point;
  readonly width: number;
  readonly height: number;
}

export interface Footprint {
  readonly center: Point;
  readonly width: number;
  readonly depth: number;
  readonly yaw: number;
  readonly height: number;
}

export interface Terrain {
  readonly bounds: { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number };
  readonly walls: readonly WallSegment[];
  readonly chapel: Footprint;
  readonly trees: readonly Point[];
  heightAt(x: number, z: number): number;
  walkable(x: number, z: number, radius?: number): boolean;
  moveCircle(from: Point, dx: number, dz: number, radius: number): Point;
  raycast(from: Point, to: Point): Point | undefined;
  /** World points at actual sight/impact height. Also checks the terrain between them. */
  lineOfSight(from: Point, to: Point): boolean;
}

export interface EarthWallSegment extends WallSegment {
  readonly id: string;
  readonly wallId: string;
  readonly sourceId: ActorId;
  readonly startedAt: number;
  readonly solidAt: number;
  readonly expiresAt: number;
  readonly vitality: number;
  readonly maxVitality: number;
}

export interface FogCloud {
  readonly id: string;
  readonly sourceId: ActorId;
  readonly center: Point;
  readonly radius: number;
  readonly startedAt: number;
  readonly expiresAt: number;
}

export interface BattlefieldTerrain extends Terrain {
  readonly earthWalls: readonly EarthWallSegment[];
  /** Tests visual acquisition only. Physical rays ignore fog. */
  fogBlocksSight(from: Point, to: Point): boolean;
  /** Returns the first active earth section if physical cover is hit before the endpoint. */
  earthWallHit(from: Point, to: Point): { readonly wall: EarthWallSegment; readonly point: Point } | undefined;
}

export type StatusKind = 'rooted' | 'staggered' | 'obscured' | 'weakened' | 'slowed' | 'empowered' | 'hastened' | 'reanimated';
export interface Status {
  readonly kind: StatusKind;
  readonly sourceId: ActorId;
  /** Exclusive end tick. An omitted strength defaults to 1. */
  readonly expiresAt: number;
  readonly strength?: number;
}

export interface Actor {
  readonly id: ActorId;
  readonly team: Team;
  readonly role: ActorRole;
  readonly companyId?: CompanyId;
  readonly pose: Pose;
  readonly radius: number;
  readonly vitality: number;
  readonly maxVitality: number;
  readonly life: 'alive' | 'dead' | 'reanimated';
  readonly statuses: readonly Status[];
  /** Spent remains stay visible; a consumed body has become a separate zombie. */
  readonly corpseState?: 'spent' | 'consumed';
  readonly raised?: {
    readonly corpseId: ActorId;
    readonly casterId: ActorId;
    readonly anchorId: string;
    readonly anchor: Point;
    readonly radius: number;
    readonly expiresAt: number;
  };
}

export type Formation = 'line' | 'column';
export type Spacing = 'tight' | 'spread';
export type StandingOrder = 'hold' | 'fire-at-will' | 'bombard' | 'follow' | 'charge' | 'rally';
export type UnitOrder = StandingOrder | 'tighten' | 'spread' | 'line' | 'column' | 'volley' | 'advance' | 'retreat' | 'salvo' | 'wheel';

export interface Company {
  readonly id: CompanyId;
  readonly name: string;
  readonly team: Team;
  readonly kind: CompanyKind;
  readonly anchor: Pose;
  readonly memberIds: readonly ActorId[];
  readonly leaderId: ActorId;
  readonly cohesion: number;
  readonly formation: Formation;
  readonly spacing: Spacing;
  readonly order: StandingOrder;
  readonly broken: boolean;
  readonly recovering?: boolean;
}

export interface CommandOpportunity {
  readonly companyId: CompanyId;
  readonly recipientId: ActorId;
  readonly distance: number;
  readonly orders: readonly UnitOrder[];
}

export type Spell = 'gravehand' | 'funeral-glass' | 'last-duty' | 'collector' | 'unfaithful-shadow' | 'pallbearers' | 'mourning-veil' | 'bell-beneath' | 'black-needle'
  | 'fireball' | 'fog-cloud' | 'earth-wall' | 'sun-strike' | 'grave-muster' | 'death-cloud';

export interface SpellIntent {
  readonly spell: Spell;
  readonly action?: 'cast' | 'invoke' | 'cancel';
  readonly aim?: Point;
  readonly direction?: Point;
  readonly siphon?: Siphon;
}

export interface UnitIntent {
  readonly companyId: CompanyId;
  readonly order: UnitOrder;
  readonly aim?: Point;
}

export interface MeleeIntent {
  readonly action: 'attack' | 'guard' | 'release-guard' | 'parry' | 'dodge';
  readonly direction: Facing;
}

export interface SoldierMeleeIntent extends MeleeIntent {
  readonly actorId: ActorId;
  readonly targetId?: ActorId;
}

export interface PlayerInput {
  /** Local movement components in [-1, 1]. Look is a delta in radians. */
  readonly moveX: number;
  readonly moveZ: number;
  readonly lookYaw: number;
  readonly lookPitch: number;
  readonly camera?: CameraMode;
  readonly melee?: readonly MeleeIntent[];
  readonly commands?: readonly UnitIntent[];
  readonly spells?: readonly SpellIntent[];
  readonly restart?: boolean;
}

export interface PlayerState {
  readonly actorId: ActorId;
  readonly pose: Pose;
  /** Radians. Positive looks up. */
  readonly pitch: number;
  readonly camera: CameraMode;
}

export interface WorldView {
  readonly tick: number;
  readonly dt: number;
  readonly player: PlayerState;
  readonly terrain: BattlefieldTerrain;
  readonly fogClouds: readonly FogCloud[];
  canRaiseEarthWall(from: Point, to: Point, width: number): boolean;
  readonly actors: readonly Actor[];
  readonly companies: readonly Company[];
  /** Last committed phase for each actor during domain evaluation. */
  readonly actions: readonly ActorAction[];
  readonly command?: CommandOpportunity;
}

export interface Movement {
  readonly actorId: ActorId;
  /** World units to move during this tick. */
  readonly dx: number;
  readonly dz: number;
  readonly yaw?: number;
}

export type ImpactKind = 'melee' | 'musket' | 'artillery' | 'cavalry' | 'spell' | 'reanimated';
export interface Impact {
  readonly kind: 'impact';
  readonly id: string;
  readonly sourceId: ActorId;
  readonly targetId: ActorId;
  readonly impactKind: ImpactKind;
  readonly damage: number;
  readonly origin: Point;
  readonly contact: Point;
  readonly direction?: Facing;
  readonly staggerTicks?: number;
  /** Attached changes apply when the impact lands. */
  readonly statuses?: readonly Status[];
  readonly healSourceFraction?: number;
}

export type ActorEffect = Impact
  | { readonly kind: 'status'; readonly targetId: ActorId; readonly status: Status }
  | { readonly kind: 'vitality'; readonly sourceId: ActorId; readonly targetId: ActorId; readonly amount: number }
  | { readonly kind: 'displace'; readonly sourceId: ActorId; readonly targetId: ActorId; readonly dx: number; readonly dz: number }
  | { readonly kind: 'reanimate'; readonly sourceId: ActorId; readonly targetId: ActorId; readonly expiresAt: number }
  | { readonly kind: 'raise-zombie'; readonly sourceId: ActorId; readonly targetId: ActorId; readonly anchorId: string; readonly anchor: Point; readonly radius: number; readonly expiresAt: number }
  | { readonly kind: 'expire-zombie'; readonly sourceId: ActorId; readonly targetId: ActorId; readonly expiresAt: number };

export type TerrainEffect =
  | { readonly kind: 'place-fog-cloud'; readonly id: string; readonly sourceId: ActorId; readonly center: Point; readonly radius: number; readonly expiresAt: number }
  | ({ readonly kind: 'raise-earth-wall'; readonly id: string; readonly sourceId: ActorId; readonly solidAt: number; readonly expiresAt: number } & WallSegment)
  | { readonly kind: 'damage-earth-wall'; readonly targetId: string; readonly sourceId: ActorId; readonly damage: number; readonly contact: Point };

export type Effect = ActorEffect | TerrainEffect;

export interface Defense {
  readonly id: string;
  readonly targetId: ActorId;
  readonly kind: 'funeral-glass' | 'parry' | 'guard' | 'dodge';
  readonly direction?: Facing;
  readonly yaw?: number;
  /** Half-angle of the defense arc in radians. */
  readonly arc?: number;
  /** Fraction of damage stopped, defaults to 1. */
  readonly strength?: number;
  readonly impacts?: readonly ImpactKind[];
  readonly singleUse?: boolean;
  readonly uses?: number;
  readonly counterStaggerTicks?: number;
}

export interface ImpactOutcome {
  readonly impact: Impact;
  readonly defense?: Defense;
  readonly damage: number;
  readonly killed: boolean;
}

export interface Resolution {
  readonly impacts: readonly ImpactOutcome[];
  readonly casualties: readonly ActorId[];
}

export type ActorPhase = 'idle' | 'moving' | 'aiming' | 'firing' | 'reloading' | 'windup' | 'active' | 'recovery' | 'guard' | 'parry' | 'dodge' | 'staggered' | 'charging' | 'reanimated';

export interface ActorAction {
  readonly actorId: ActorId;
  readonly phase: ActorPhase;
  readonly direction?: Facing;
  readonly progress?: number;
  readonly targetId?: ActorId;
}

export type CueKind = 'musket' | 'cannon' | 'melee-hit' | 'parry' | 'ward-shatter' | 'gravehand' | 'siphon' | 'ritual-toll' | 'ritual-impact' | 'reanimation' | 'death' | 'order'
  | 'fireball-launch' | 'fireball-impact' | 'fog-cloud' | 'earth-wall-rise' | 'earth-wall-break' | 'sun-strike' | 'sun-strike-interrupted'
  | 'grave-muster-raise' | 'grave-muster-fade' | 'death-cloud-release';

export interface EffectCue {
  readonly kind: CueKind;
  readonly tick: number;
  readonly origin: Point;
  readonly target?: Point;
  readonly sourceId?: ActorId;
  readonly targetId?: ActorId;
  readonly spell?: Spell;
  readonly contact?: Point;
  readonly radius?: number;
}

export interface CommittedCue extends EffectCue {
  readonly id: string;
}

export interface BattlePresentation {
  readonly companies: readonly Company[];
  readonly actions: readonly ActorAction[];
  readonly message?: string;
}

export interface MeleePresentation {
  readonly actions: readonly ActorAction[];
  readonly stamina: number;
  readonly maxStamina: number;
}

export interface RitualPresentation {
  readonly spell: 'bell-beneath' | 'black-needle' | 'sun-strike' | 'grave-muster' | 'death-cloud';
  readonly id?: string;
  readonly origin: Point;
  readonly target: Point;
  readonly radius: number;
  readonly progress: number;
  readonly targetId?: ActorId;
  readonly phase?: 'charging' | 'ready' | 'committed';
  readonly startedAt?: number;
  readonly range?: number;
  readonly innerRadius?: number;
}

export interface GraveMusterPresentation {
  readonly id: string;
  readonly origin: Point;
  readonly radius: number;
  readonly phase: 'active' | 'fading';
  readonly startedAt: number;
  readonly expiresAt: number;
  readonly raisedCount: number;
  readonly maxZombies: number;
}

export interface DeathCloudPresentation {
  readonly id: string;
  readonly origin: Point;
  readonly center: Point;
  readonly direction: Point;
  readonly radius: number;
  readonly startedAt: number;
  readonly expiresAt: number;
}

export interface SpiritPresentation {
  readonly id: string;
  readonly spell: 'collector' | 'unfaithful-shadow' | 'pallbearers';
  readonly position: Point;
  readonly targetId?: ActorId;
  readonly target?: Point;
  readonly siphon?: Siphon;
  readonly returnProgress?: number;
}

export interface MagicPresentation {
  readonly rituals: readonly RitualPresentation[];
  readonly spirits: readonly SpiritPresentation[];
  readonly veil?: { readonly center: Point; readonly radius: number; readonly progress: number };
  readonly ward?: { readonly origin: Point; readonly yaw: number; readonly progress: number };
  readonly fireballWindup?: { readonly origin: Point; readonly target: Point; readonly progress: number };
  readonly graveMuster?: GraveMusterPresentation;
  readonly deathCloud?: DeathCloudPresentation;
  readonly projectiles?: readonly {
    readonly id: string;
    readonly spell: 'fireball';
    readonly origin: Point;
    readonly position: Point;
    readonly direction: Point;
    readonly radius: number;
  }[];
  readonly cooldowns?: Readonly<Partial<Record<Spell, number>>>;
  readonly message?: string;
}

export interface DomainStep<Presentation> {
  readonly effects: readonly Effect[];
  readonly defenses: readonly Defense[];
  readonly cues?: readonly EffectCue[];
  readonly presentation: Presentation;
}

export interface Domain<Intent, Presentation> {
  movement?(world: WorldView): readonly Movement[];
  step(world: WorldView, intents: readonly Intent[]): DomainStep<Presentation>;
  afterResolve?(world: WorldView, resolution: Resolution): Presentation | void;
}

export interface BattleDomain extends Domain<UnitIntent, BattlePresentation> {
  /** Derives the single recipient from committed positions and current company state. */
  command(world: WorldView): CommandOpportunity | undefined;
  step(world: WorldView, intents: readonly UnitIntent[]): DomainStep<BattlePresentation> & {
    readonly meleeIntents: readonly SoldierMeleeIntent[];
  };
}

export interface MeleeDomain extends Domain<MeleeIntent, MeleePresentation> {
  step(world: WorldView, intents: readonly MeleeIntent[], soldiers?: readonly SoldierMeleeIntent[]): DomainStep<MeleePresentation>;
}
export type MagicDomain = Domain<SpellIntent, MagicPresentation>;

export interface Scenario {
  readonly terrain: Terrain;
  readonly actors: readonly Actor[];
  readonly companies: readonly Company[];
  readonly player: PlayerState;
}

export interface RenderFrame extends WorldView {
  readonly battle: BattlePresentation;
  readonly melee: MeleePresentation;
  readonly magic: MagicPresentation;
  readonly cues: readonly CommittedCue[];
  readonly outcome: 'ongoing' | 'victory' | 'defeat';
}

export interface View {
  isReady?(): boolean;
  sampleInput(): PlayerInput;
  render(frame: RenderFrame): void;
}

export const TICK_RATE = 30;
export const COMMAND_RANGE = 8;
export const MUSTER_DECAY_GRACE_TICKS = 5 * TICK_RATE;
