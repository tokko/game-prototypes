// Quality tiers and budgets of TECH.md 3.
const tier = (values) => Object.freeze(values);

export const TIERS = Object.freeze({
  high: tier({
    name: 'high', scale: 1, maxDpr: 1, maxLongSide: null, msaa: 4, post: 'full', antialias: false,
    drawCalls: 450, triangles: 2000000, partyLod: [0, 0, 0], enemies: 14, enemyLod0: 4,
    terrainTris: 80000, grass: { count: 90000, radius: 60 }, particles: 12000, cards: 400,
    decals: { game: 26, looks: 48 }, overdraw: 12, ribbons: 40, pointLights: 2,
    shadow: { size: 2048, range: 60 }, textureMB: 320, heapMB: 160,
  }),
  medium: tier({
    name: 'medium', scale: 0.85, maxDpr: 1, maxLongSide: null, msaa: 4, post: 'reduced', antialias: false,
    drawCalls: 350, triangles: 1200000, partyLod: [0, 1, 1], enemies: 12, enemyLod0: 0,
    terrainTris: 60000, grass: { count: 45000, radius: 45 }, particles: 8000, cards: 260,
    decals: { game: 26, looks: 32 }, overdraw: 8, ribbons: 32, pointLights: 1,
    shadow: { size: 2048, range: 60 }, textureMB: 220, heapMB: 160,
  }),
  low: tier({
    name: 'low', scale: 1, maxDpr: 1.5, maxLongSide: 1280, msaa: 0, post: 'none', antialias: true,
    drawCalls: 150, triangles: 250000, partyLod: [1, 2, 2], enemies: 10, enemyLod0: 0,
    terrainTris: 35000, grass: { count: 12000, radius: 25 }, particles: 4000, cards: 120,
    decals: { game: 26, looks: 12 }, overdraw: 4, ribbons: 16, pointLights: 0,
    shadow: { size: 1024, range: 30 }, textureMB: 110, heapMB: 120,
  }),
});

const WEAK_GPU = /Intel|UHD|Iris|Vega|Mali|Adreno|SwiftShader/;

/** `params` is a URLSearchParams or a plain object; `?tier=` fixes the tier. */
export function pickTier(params, env = globalThis) {
  const asked = params?.get ? params.get('tier') : params?.tier;
  if (TIERS[asked]) return asked;
  if (!env.document) return 'high';
  const gl = env.document.createElement('canvas').getContext('webgl2');
  if (!gl) return 'low';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (maxTexture < 8192) return 'low';
  if (env.matchMedia?.('(pointer: coarse)').matches) {
    return Math.min(env.screen.width, env.screen.height) < 600 ? 'low' : 'medium';
  }
  return WEAK_GPU.test(gpu) ? 'medium' : 'high';
}
