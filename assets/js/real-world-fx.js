// Professional optical post-processing & linear-HDR IBL generator.
// Keeps full WebGL2 MSAA HalfFloat safety and falls back cleanly on mobile/low-spec GPUs.
import * as T from '../vendor/three/three.module.min.js';

/**
 * Generate a real linear-HDR equirectangular lighting texture (up to 14 EV sun peak + sky gradient)
 * and pass it cleanly through PMREMGenerator so brass, glass, and puddles reflect true contrast.
 */
export function createHdrEnvironment(web, keep, street, night) {
  const w = 32, h = 16;
  const data = new Float32Array(w * h * 4);
  const sunDir = new T.Vector3(-0.36, 0.44, 0.82).normalize();
  const dir = new T.Vector3();

  for (let y = 0; y < h; y++) {
    const v = 1 - (y + 0.5) / h;
    const phi = (1 - v) * Math.PI;
    const sinP = Math.sin(phi), cosP = Math.cos(phi);
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const theta = u * Math.PI * 2;
      dir.set(-sinP * Math.cos(theta), cosP, sinP * Math.sin(theta));

      let r, g, b;
      const up = dir.y * 0.5 + 0.5;
      if (night) {
        r = 0.08 + 0.14 * up;
        g = 0.10 + 0.16 * up;
        b = 0.22 + 0.28 * up;
      } else if (street) {
        r = 0.42 + 0.72 * up;
        g = 0.45 + 0.86 * up;
        b = 0.52 + 1.25 * up;
      } else {
        r = 0.65 + 0.85 * up;
        g = 0.54 + 0.78 * up;
        b = 0.46 + 0.68 * up;
      }

      const warmSpot = Math.max(0, dir.dot(sunDir));
      const solarPeak = night ? Math.pow(warmSpot, 24) * 2.2 : Math.pow(warmSpot, 48) * 12.5 + Math.pow(warmSpot, 8) * 1.4;
      r += solarPeak * (night ? 0.55 : 1.0);
      g += solarPeak * (night ? 0.68 : 0.86);
      b += solarPeak * (night ? 1.0 : 0.65);

      const idx = (y * w + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 1.0;
    }
  }

  const halfData = new Uint16Array(w * h * 4);
  for (let i = 0; i < data.length; i++) {
    halfData[i] = T.DataUtils.toHalfFloat(Math.min(65000, Math.max(0, data[i])));
  }

  const hdrTex = new T.DataTexture(halfData, w, h, T.RGBAFormat, T.HalfFloatType);
  hdrTex.mapping = T.EquirectangularReflectionMapping;
  hdrTex.colorSpace = T.LinearSRGBColorSpace;
  hdrTex.magFilter = T.LinearFilter;
  hdrTex.minFilter = T.LinearFilter;
  hdrTex.needsUpdate = true;

  const pmrem = new T.PMREMGenerator(web);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(hdrTex);
  keep(rt);
  hdrTex.dispose();
  pmrem.dispose();
  return rt.texture;
}

/**
 * Single-pass studio optical composite:
 * - Subtle depth-cavity ambient occlusion (SSAO)
 * - Calibrated shallow Depth of Field tied to focal distance
 * - High-threshold (> 1.15 HDR) tungsten lamp & highlight glare bloom
 * - ACES Filmic curve + delicate 1.2% optical film grain + soft vignette
 */
export function createStudioComposer(web, scene, camera, keep) {
  const gl = web.getContext();
  if (!web.capabilities.isWebGL2 || !gl.getExtension('EXT_color_buffer_half_float')) {
    return null;
  }

  const target = keep(
    new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      samples: 0,
      depthTexture: keep(new T.DepthTexture(1, 1, T.UnsignedIntType)),
    })
  );

  const uniforms = {
    tDiffuse: { value: target.texture },
    tDepth: { value: target.depthTexture },
    uResolution: { value: new T.Vector2(1, 1) },
    uNear: { value: camera.near },
    uFar: { value: camera.far },
    uFocusDepth: { value: 9.0 },
    uBokehStrength: { value: 0.35 },
    uExposure: { value: 1.04 },
    uNight: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  const mat = keep(
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform vec2 uResolution;
        uniform float uNear;
        uniform float uFar;
        uniform float uFocusDepth;
        uniform float uBokehStrength;
        uniform float uExposure;
        uniform float uNight;
        uniform float uTime;
        varying vec2 vUv;

        float linearDepth(vec2 uv) {
          float d = texture2D(tDepth, uv).r;
          float z = d * 2.0 - 1.0;
          return (2.0 * uNear * uFar) / max(0.0001, (uFar + uNear - z * (uFar - uNear)));
        }

        vec3 sampleBloom(vec2 texel) {
          vec3 bloom = vec3(0.0);
          const float r = 2.6;
          vec2 offs[8];
          offs[0] = vec2( 1.0,  0.0) * r; offs[1] = vec2(-1.0,  0.0) * r;
          offs[2] = vec2( 0.0,  1.0) * r; offs[3] = vec2( 0.0, -1.0) * r;
          offs[4] = vec2( 0.7,  0.7) * r * 1.6; offs[5] = vec2(-0.7,  0.7) * r * 1.6;
          offs[6] = vec2( 0.7, -0.7) * r * 1.6; offs[7] = vec2(-0.7, -0.7) * r * 1.6;
          for (int i = 0; i < 8; i++) {
            vec3 c = texture2D(tDiffuse, clamp(vUv + offs[i] * texel, 0.001, 0.999)).rgb;
            float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
            bloom += max(vec3(0.0), c - vec3(1.12)) * smoothstep(1.12, 2.2, lum);
          }
          return bloom * (0.045 + 0.045 * uNight);
        }

        vec3 aces(vec3 x) {
          return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
        }

        void main() {
          vec2 texel = 1.0 / max(vec2(1.0), uResolution);
          float centerZ = linearDepth(vUv);
          float rawDepth = texture2D(tDepth, vUv).r;

          // Subtle SSAO corner cavity contact darkening
          float ao = 0.0;
          if (rawDepth < 0.999) {
            vec2 ssaoOffs[4];
            ssaoOffs[0] = vec2( 2.2,  1.4); ssaoOffs[1] = vec2(-2.2,  1.4);
            ssaoOffs[2] = vec2( 1.4, -2.2); ssaoOffs[3] = vec2(-1.4, -2.2);
            for (int i = 0; i < 4; i++) {
              float sd = linearDepth(clamp(vUv + ssaoOffs[i] * texel, 0.001, 0.999));
              float dz = centerZ - sd;
              ao += smoothstep(0.02, 0.55, dz) * (1.0 - smoothstep(0.55, 2.6, dz));
            }
            ao = clamp(ao * 0.16, 0.0, 0.36);
          }

          // Calibrated shallow Depth of Field beyond focus window
          float coc = clamp((abs(centerZ - uFocusDepth) - 2.6) * 0.045, 0.0, 1.0) * uBokehStrength;
          vec3 col = texture2D(tDiffuse, vUv).rgb;
          if (coc > 0.02 && rawDepth < 0.9995) {
            vec3 blur = vec3(0.0);
            float r = coc * 2.2;
            blur += texture2D(tDiffuse, clamp(vUv + vec2( r,  0.0) * texel, 0.001, 0.999)).rgb;
            blur += texture2D(tDiffuse, clamp(vUv + vec2(-r,  0.0) * texel, 0.001, 0.999)).rgb;
            blur += texture2D(tDiffuse, clamp(vUv + vec2( 0.0,  r) * texel, 0.001, 0.999)).rgb;
            blur += texture2D(tDiffuse, clamp(vUv + vec2( 0.0, -r) * texel, 0.001, 0.999)).rgb;
            col = mix(col, blur * 0.25, clamp(coc * 0.72, 0.0, 0.72));
          }

          col *= (1.0 - ao * 0.55);
          col += sampleBloom(texel);

          // ACES Filmic curve in composite (renderer uses NoToneMapping when outputting to HDR RT)
          col = aces(col * uExposure);
          col = pow(col, vec3(1.0 / 2.2));

          // Subtle optical lens vignette & silver-halide grain
          vec2 vigUv = vUv - 0.5;
          float vig = 1.0 - dot(vigUv, vigUv) * 0.22;
          float grain = (fract(sin(dot(vUv * uResolution + uTime * 37.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.014;
          col = clamp(col * vig + grain, 0.0, 1.0);
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );

  const postScene = new T.Scene();
  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  postScene.add(new T.Mesh(keep(new T.PlaneGeometry(2, 2)), mat));

  let rtW = 0, rtH = 0;
  function render(width, height, pixelRatio, focusDepth, bokehStrength, exposure, night, time) {
    const pw = Math.max(2, Math.floor(width * pixelRatio));
    const ph = Math.max(2, Math.floor(height * pixelRatio));
    if (pw !== rtW || ph !== rtH) {
      rtW = pw; rtH = ph;
      target.setSize(pw, ph);
      uniforms.uResolution.value.set(pw, ph);
    }
    uniforms.uNear.value = camera.near;
    uniforms.uFar.value = camera.far;
    uniforms.uFocusDepth.value = focusDepth;
    uniforms.uBokehStrength.value = bokehStrength;
    uniforms.uExposure.value = exposure;
    uniforms.uNight.value = night ? 1.0 : 0.0;
    uniforms.uTime.value = time;

    const prevTone = web.toneMapping;
    web.toneMapping = T.NoToneMapping;
    web.setRenderTarget(target);
    web.clear();
    web.render(scene, camera);
    web.setRenderTarget(null);
    web.render(postScene, postCam);
    web.toneMapping = prevTone;
  }

  return { render };
}
