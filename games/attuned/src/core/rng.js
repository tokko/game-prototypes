// mulberry32. `state` is the whole generator: save it to replay, set it to resume.
function hashName(name, seed) {
  let h = (2166136261 ^ seed) >>> 0;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function makeRng(seed = 1) {
  let a = seed >>> 0;
  function next() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (n) => Math.floor(next() * n),
    pick: (array) => array[Math.floor(next() * array.length)],
    fork: (name) => makeRng(hashName(name, a)),
    get state() { return a; },
    set state(value) { a = value >>> 0; },
  };
}
