// What every effect shader shares: the effect clock, the brush, the ground's heights and one way
// to write a pixel. All modules blend with premultiplied alpha: `add` 0 covers what is behind it,
// 1 only adds light. That keeps light and paint in one draw call and in one order.
import * as THREE from 'three';

const colours = new Map();

/** Linear [r, g, b] of a hex colour. The same array every time: read it, never write it. */
export function rgb(hex) {
  let c = colours.get(hex);
  if (!c) {
    c = new THREE.Color(hex).toArray();
    colours.set(hex, c);
  }
  return c;
}

export const COMMON = /* glsl */ `
uniform float uNow;
uniform sampler2D uStrokes;
float hash1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

export const GROUND = /* glsl */ `
uniform highp sampler2D uHeights;
uniform vec3 uGrid;
float groundAt(vec2 xz) {
  vec2 g = clamp((xz + uGrid.y) / uGrid.x, vec2(0.0), vec2(uGrid.z - 1.001));
  ivec2 i = ivec2(g);
  vec2 f = g - vec2(i);
  float a = texelFetch(uHeights, i, 0).r;
  float b = texelFetch(uHeights, i + ivec2(1, 0), 0).r;
  float c = texelFetch(uHeights, i + ivec2(0, 1), 0).r;
  float d = texelFetch(uHeights, i + ivec2(1, 1), 0).r;
  return f.x + f.y < 1.0 ? a + (b - a) * f.x + (c - a) * f.y
    : d + (c - d) * (1.0 - f.x) + (b - d) * (1.0 - f.y);
}
`;

// attunedDepth fades over 0.3 m in front of the scene. Paint that lies on the ground would
// vanish in that fade, so flat things only take its first centimetres.
export const OUTPUT = /* glsl */ `
void paint(vec3 color, float cover, float add, vec3 at) {
  if (cover < 0.004) discard;
  // The tone curve bleaches what is far over 1. White may be that bright, a pure colour may not.
  float peak = max(color.r, max(color.g, color.b));
  float pure = peak > 0.0 ? 1.0 - min(color.r, min(color.g, color.b)) / peak : 0.0;
  color *= mix(1.0, min(1.0, 1.15 / max(peak, 1e-4)), pure);
  color = mix(attunedFog(color, at), color, add);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * cover, cover * (1.0 - add));
}
float lying() { return clamp(attunedDepth() * 20.0, 0.0, 1.0); }
`;

export function createShared({ render, world, strokes }) {
  const heights = new THREE.DataTexture(world.heights, world.size, world.size, THREE.RedFormat, THREE.FloatType);
  heights.minFilter = heights.magFilter = THREE.NearestFilter;
  heights.needsUpdate = true;
  const uniforms = {
    uNow: { value: 0 },
    uStrokes: { value: strokes },
    uHeights: { value: heights },
    uGrid: { value: new THREE.Vector3(world.cell, (world.size - 1) * world.cell / 2, world.size) },
  };

  /** `vertex` and `fragment` hold declarations and main(). */
  function material({ vertex, fragment, uniforms: own = {}, defines = {}, ground = false, side = THREE.DoubleSide, offset = 0 }) {
    const m = render.makeFx({
      vertex: `${COMMON}${ground ? GROUND : ''}${vertex}`,
      fragment: `${COMMON}${OUTPUT}${fragment}`,
      uniforms: { ...uniforms, ...own },
      blend: 'alpha',
      defines,
    });
    m.premultipliedAlpha = true;
    m.side = side;
    if (offset) {
      m.polygonOffset = true;
      m.polygonOffsetFactor = m.polygonOffsetUnits = offset;
    }
    return m;
  }

  return { uniforms, material };
}

/**
 * Instance data of one module: `vec4s` vec4 attributes named i0, i1, ... in one interleaved buffer.
 * Only what changed is uploaded.
 */
export class Instances {
  constructor(geometry, capacity, vec4s) {
    this.capacity = capacity;
    this.stride = vec4s * 4;
    this.data = new Float32Array(capacity * this.stride);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, this.stride, 1).setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < vec4s; i++) {
      geometry.setAttribute(`i${i}`, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4));
    }
    this.range = { start: 0, count: 0 };
    this.lo = capacity;
    this.hi = -1;
  }

  touch(index) {
    if (index < this.lo) this.lo = index;
    if (index > this.hi) this.hi = index;
  }

  flush() {
    if (this.hi < this.lo) return;
    const { updateRanges } = this.buffer;
    let start = this.lo * this.stride;
    let end = (this.hi + 1) * this.stride;
    // The renderer empties the list when it uploads: what is still in it has not been drawn yet.
    if (updateRanges.length) {
      start = Math.min(start, this.range.start);
      end = Math.max(end, this.range.start + this.range.count);
    }
    this.range.start = start;
    this.range.count = end - start;
    updateRanges.length = 0;
    updateRanges.push(this.range);
    this.buffer.needsUpdate = true;
    this.lo = this.capacity;
    this.hi = -1;
  }
}

/** Mesh for one module, always in the scene, hidden while it draws nothing. */
export function moduleMesh(render, geometry, material, order) {
  geometry.instanceCount = 0;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = order;
  mesh.matrixAutoUpdate = false;
  render.fx.add(mesh);
  const example = new THREE.Mesh(geometry, material);
  example.frustumCulled = false;
  render.hold(example);
  return mesh;
}

/** Shows `count` instances. */
export function show(mesh, count) {
  mesh.geometry.instanceCount = count;
  mesh.visible = count > 0;
}

/** A strip of `length` x `width` quads as an instanced base mesh; position = (along, across, 0). */
export function gridGeometry(length, width) {
  const geometry = new THREE.InstancedBufferGeometry();
  const position = new Float32Array((length + 1) * (width + 1) * 3);
  const index = [];
  for (let i = 0, n = 0; i <= length; i++) {
    for (let j = 0; j <= width; j++) {
      position[n++] = i / length;
      position[n++] = j / width;
      position[n++] = 0;
      if (i === length || j === width) continue;
      const a = i * (width + 1) + j;
      const b = a + width + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}
