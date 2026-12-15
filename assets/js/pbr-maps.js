// Deterministic procedural PBR maps (tangent-space OpenGL normal, roughness, cavity AO).
// Raw pixel buffers are cached globally across scene opens so re-mounting takes < 0.1ms.
import * as T from '../vendor/three/three.module.min.js';

const bufferCache = new Map();

function prng(seed = 1337) {
  let s = seed | 0 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s & 0x7fffffff) / 2147483647;
  };
}

function dataTexture(keep, data, size, repeat = 1) {
  const tex = keep(new T.DataTexture(data, size, size, T.RGBAFormat));
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.setScalar(repeat);
  tex.colorSpace = T.NoColorSpace;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export function buildPbrTriple(keep, size, heightFn, options = {}) {
  const { cacheKey = '', strength = 2.4, repeat = 1, roughBase = 0.55, roughSpan = 0.28, aoStrength = 0.7 } = options;
  let cached = cacheKey ? bufferCache.get(cacheKey) : null;
  if (!cached) {
    const height = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        height[y * size + x] = heightFn(x / size, y / size, x, y);
      }
    }
    const normalData = new Uint8Array(size * size * 4);
    const roughAoData = new Uint8Array(size * size * 4);
    const sample = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const hL = sample(x - 1, y);
        const hR = sample(x + 1, y);
        const hD = sample(x, y - 1);
        const hU = sample(x, y + 1);
        const dx = (hR - hL) * strength;
        const dy = (hU - hD) * strength;
        const nx = -dx;
        const ny = dy;
        const nz = 1;
        const invLen = 1 / Math.hypot(nx, ny, nz);
        const idx = (y * size + x) * 4;
        normalData[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
        normalData[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
        normalData[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
        normalData[idx + 3] = 255;

        const avgNeighbour = 0.25 * (hL + hR + hD + hU);
        const hC = sample(x, y);
        const cavity = Math.max(0, Math.min(1, 1 - Math.max(0, avgNeighbour - hC) * 4.5 * aoStrength));
        const rough = Math.max(0.05, Math.min(0.98, roughBase + (0.5 - hC) * roughSpan));
        const aoByte = Math.round(cavity * 255);
        const roughByte = Math.round(rough * 255);
        roughAoData[idx] = aoByte;
        roughAoData[idx + 1] = roughByte;
        roughAoData[idx + 2] = aoByte;
        roughAoData[idx + 3] = 255;
      }
    }
    cached = { normalData, roughAoData, size };
    if (cacheKey) bufferCache.set(cacheKey, cached);
  }

  const normalMap = dataTexture(keep, cached.normalData, cached.size, repeat);
  const roughAoMap = dataTexture(keep, cached.roughAoData, cached.size, repeat);
  return { normalMap, roughMap: roughAoMap, aoMap: roughAoMap };
}

export function brushedMetalMaps(keep, seed = 42, repeat = 2) {
  const size = 64;
  return buildPbrTriple(
    keep,
    size,
    (u, _v, x, y) => {
      const rand = prng(seed + y * 13);
      const streak = rand();
      return 0.5 + 0.32 * (streak - 0.5) + 0.08 * Math.sin(u * Math.PI * 10 + streak * 7) + 0.04 * (((x * 13 + y * 7) % 11) / 11 - 0.5);
    },
    { cacheKey: 'metal:' + seed, strength: 1.5, repeat, roughBase: 0.28, roughSpan: 0.16, aoStrength: 0.3 }
  );
}

export function wovenCanvasMaps(keep, repeat = 10) {
  return buildPbrTriple(
    keep,
    64,
    (u, v) => {
      const tu = u * 8;
      const tv = v * 8;
      const over = (Math.floor(tu) + Math.floor(tv)) % 2 === 0;
      const warp = Math.sin((tu - Math.floor(tu)) * Math.PI);
      const weft = Math.sin((tv - Math.floor(tv)) * Math.PI);
      return over ? warp * 0.7 + weft * 0.18 : weft * 0.7 + warp * 0.18;
    },
    { cacheKey: 'weave', strength: 2.1, repeat, roughBase: 0.9, roughSpan: 0.14, aoStrength: 0.85 }
  );
}

export function ceramicGlazeMaps(keep, seed = 91) {
  return buildPbrTriple(
    keep,
    64,
    (u, v, x, y) => {
      const wheelRing = 0.5 + 0.24 * Math.sin(v * Math.PI * 14 + Math.sin(u * Math.PI * 2) * 0.3);
      return wheelRing + 0.08 * (((x * 19 + y * 37 + seed) % 17) / 17 - 0.5);
    },
    { cacheKey: 'glaze:' + seed, strength: 1.25, repeat: 2, roughBase: 0.2, roughSpan: 0.12, aoStrength: 0.4 }
  );
}

export function miniatureBrickMaps(keep, repeat = 1) {
  return buildPbrTriple(
    keep,
    64,
    (u, v) => {
      const row = Math.floor(v * 6);
      const gu = (u * 3 + (row % 2 ? 0.5 : 0)) % 1;
      const gv = (v * 6) % 1;
      if (gu < 0.08 || gu > 0.92 || gv < 0.1 || gv > 0.9) return 0.18;
      return 0.76 + 0.08 * Math.sin(u * 40 + v * 23);
    },
    { cacheKey: 'brick', strength: 2.5, repeat, roughBase: 0.76, roughSpan: 0.22, aoStrength: 0.9 }
  );
}
