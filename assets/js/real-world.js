// Real-world optical & physical scene builders: beveled unit blocks, Rayleigh sky dome,
// wet heightfield puddle ripples + frost accumulation shaders, volumetric lamp cones,
// and recessed 3D craft shop interior dioramas.
import * as T from '../vendor/three/three.module.min.js';

let cachedChamferGeo = null;

/**
 * Cached 1-chamfer unit box [-0.5..0.5]^3 (~44 triangles, cloned in < 0.02ms per studio)
 * so architectural edges catch natural specular highlights at full frame rate.
 */
export function createBeveledBoxGeometry(radius = 0.028) {
  if (!cachedChamferGeo) {
    const half = 0.5 - radius;
    const shape = new T.Shape();
    shape.moveTo(-half, -0.5);
    shape.lineTo(half, -0.5);
    shape.lineTo(0.5, -half);
    shape.lineTo(0.5, half);
    shape.lineTo(half, 0.5);
    shape.lineTo(-half, 0.5);
    shape.lineTo(-0.5, half);
    shape.lineTo(-0.5, -half);
    shape.lineTo(-half, -0.5);

    cachedChamferGeo = new T.ExtrudeGeometry(shape, {
      depth: 1 - radius * 2,
      bevelEnabled: true,
      bevelSegments: 1,
      curveSegments: 1,
      steps: 1,
      bevelSize: radius,
      bevelThickness: radius,
    });
    cachedChamferGeo.center();
  }
  return cachedChamferGeo.clone();
}

/**
 * Rayleigh/Mie physical sky dome coupled directly to directional sun coordinates and fog horizon.
 */
export function createSkyDome(keep) {
  const uniforms = {
    uTopColor: { value: new T.Color(0x9abbe8) },
    uHorizonColor: { value: new T.Color(0xfcd6b8) },
    uSunColor: { value: new T.Color(0xffe6ba) },
    uSunDir: { value: new T.Vector3(-0.35, 0.42, -0.83).normalize() },
    uScatter: { value: 0.75 },
  };
  const mat = keep(
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      uniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        varying vec3 vWorldDir;
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uScatter;
        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y * 0.92 + 0.08, 0.0, 1.0);
          vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.58));
          float sunDot = max(0.0, dot(d, normalize(uSunDir)));
          float mieHalo = pow(sunDot, 12.0) * 0.34 * uScatter;
          float solarDisc = smoothstep(0.994, 0.9985, sunDot) * 1.15 * uScatter;
          vec3 finalCol = sky + uSunColor * (mieHalo + solarDisc);
          gl_FragColor = vec4(finalCol, 1.0);
        }`,
    })
  );
  const mesh = new T.Mesh(keep(new T.SphereGeometry(95, 28, 18)), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

/**
 * Soft view-dot volumetric light shaft cone for street and gallery lamps.
 */
export function createVolumetricCone(keep, radius = 0.85, height = 2.65) {
  const geo = keep(new T.ConeGeometry(radius, height, 24, 1, true));
  geo.translate(0, -height / 2, 0);
  const uniforms = {
    uColor: { value: new T.Color(0xffd394) },
    uStrength: { value: 0.16 },
  };
  const mat = keep(
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      uniforms,
      vertexShader: `
        varying vec3 vViewPos;
        varying vec3 vViewNormal;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          vViewNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vViewPos;
        varying vec3 vViewNormal;
        varying vec2 vUv;
        uniform vec3 uColor;
        uniform float uStrength;
        void main() {
          float fres = pow(abs(dot(normalize(vViewPos), normalize(vViewNormal))), 1.7);
          float axial = smoothstep(0.0, 0.92, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
          float alpha = fres * axial * uStrength;
          gl_FragColor = vec4(uColor, alpha);
        }`,
    })
  );
  const cone = new T.Mesh(geo, mat);
  cone.frustumCulled = true;
  return { cone, uniforms };
}

/**
 * Inject wet cobblestone puddle mirrors, dynamic concentric rain ripples, and sheltered snow frost
 * onto ground paving (`floor`) without duplicating textures or draw calls.
 */
export function enhanceFloorWeatherShader(floorMat, weatherUniforms, outside) {
  floorMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWetness = weatherUniforms.uWetness;
    shader.uniforms.uFrost = weatherUniforms.uFrost;
    shader.uniforms.uWeatherTime = weatherUniforms.uTime;
    shader.uniforms.uOutdoor = { value: outside ? 1.0 : 0.0 };

    shader.vertexShader =
      `varying vec3 vRwWorldPos;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRwWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader =
      `varying vec3 vRwWorldPos;\nuniform float uWetness;\nuniform float uFrost;\nuniform float uWeatherTime;\nuniform float uOutdoor;\n` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          if (uOutdoor > 0.5) {
            float shelter = smoothstep(1.45, 2.05, vRwWorldPos.z);
            float puddleNoise = sin(vRwWorldPos.x * 1.45 + cos(vRwWorldPos.z * 1.9)) * cos(vRwWorldPos.z * 1.65 - vRwWorldPos.x * 0.4);
            float puddleMask = smoothstep(-0.08, 0.36, puddleNoise) * uWetness * mix(0.25, 1.0, shelter);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.62, uWetness * 0.45 * shelter);
            float frostEdge = smoothstep(0.05, 0.52, sin(vRwWorldPos.x * 2.1) * cos(vRwWorldPos.z * 2.3) + 0.35);
            float snowCover = uFrost * shelter * frostEdge;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 0.99), snowCover * 0.72);
          }`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          if (uOutdoor > 0.5 && uWetness > 0.01) {
            float shelterR = smoothstep(1.45, 2.05, vRwWorldPos.z);
            float puddleN = sin(vRwWorldPos.x * 1.45 + cos(vRwWorldPos.z * 1.9)) * cos(vRwWorldPos.z * 1.65 - vRwWorldPos.x * 0.4);
            float puddle = smoothstep(-0.08, 0.36, puddleN) * uWetness * mix(0.25, 1.0, shelterR);
            roughnessFactor = mix(roughnessFactor, 0.045, puddle);
          }`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          if (uOutdoor > 0.5 && uWetness > 0.05) {
            float sh = smoothstep(1.45, 2.05, vRwWorldPos.z);
            float pn = sin(vRwWorldPos.x * 1.45 + cos(vRwWorldPos.z * 1.9)) * cos(vRwWorldPos.z * 1.65 - vRwWorldPos.x * 0.4);
            float pond = smoothstep(0.02, 0.38, pn) * uWetness * sh;
            if (pond > 0.02) {
              vec2 cell = floor(vRwWorldPos.xz * 0.85);
              vec2 center = (cell + 0.5 + 0.25 * vec2(sin(cell.x * 12.7), cos(cell.y * 19.3))) / 0.85;
              vec2 dv = vRwWorldPos.xz - center;
              float dist = length(dv);
              float phase = fract(uWeatherTime * 0.85 + fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5));
              float wave = sin(dist * 26.0 - phase * 18.0) * exp(-dist * 3.4) * smoothstep(0.0, 0.15, phase) * (1.0 - phase);
              normal = normalize(normal + vec3(dv.x, 0.0, dv.y) * wave * 0.18 * pond);
            }
          }`
        );
  };
  floorMat.needsUpdate = true;
}

/**
 * Accumulate gentle upward-facing frost onto stone and sill architecture during winter snow mode.
 */
export function enhanceArchFrost(mat, weatherUniforms) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFrost = weatherUniforms.uFrost;
    shader.vertexShader =
      `varying vec3 vArchWorldNorm;\nvarying vec3 vArchWorldPos;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vArchWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vArchWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader =
      `varying vec3 vArchWorldNorm;\nvarying vec3 vArchWorldPos;\nuniform float uFrost;\n` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uFrost > 0.01) {
          float topMask = smoothstep(0.62, 0.92, vArchWorldNorm.y);
          float ledge = smoothstep(1.3, 2.2, vArchWorldPos.z + (vArchWorldPos.y > 4.1 ? 1.8 : 0.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.96, 0.99), topMask * ledge * uFrost * 0.68);
        }`
      );
  };
  mat.needsUpdate = true;
}

/**
 * Recessed 3D craft workshop interior behind the storefront glazing so window panes reveal real parallax.
 */
export function buildShopInterior(bay, slot, keep, cubeGeo, brassMat, woodMat, vesselMat, clampTex) {
  const interior = new T.Group();
  interior.position.set(0.45, 0, -0.35);
  bay.add(interior);

  const wallColor = [0x3d232f, 0x1d3834, 0x4b2f27][slot];
  const backMat = keep(new T.MeshStandardMaterial({ color: wallColor, roughness: 0.85 }));
  const roomBack = new T.Mesh(cubeGeo, backMat);
  roomBack.position.set(0, 1.95, -0.55);
  roomBack.scale.set(3.55, 2.95, 0.08);
  roomBack.receiveShadow = true;
  interior.add(roomBack);

  const table = new T.Mesh(cubeGeo, woodMat);
  table.position.set(0, 0.82, -0.18);
  table.scale.set(2.55, 0.09, 0.56);
  interior.add(table);

  const shelf = new T.Mesh(cubeGeo, woodMat);
  shelf.position.set(-0.62, 2.25, -0.45);
  shelf.scale.set(1.45, 0.05, 0.24);
  interior.add(shelf);

  // Miniature framed easel piece inside the recessed shop
  const easelFrame = new T.Mesh(cubeGeo, brassMat);
  easelFrame.position.set(0.55, 1.25, -0.22);
  easelFrame.rotation.set(-0.18, -0.22, 0);
  easelFrame.scale.set(0.54, 0.66, 0.04);
  interior.add(easelFrame);

  if (clampTex) {
    const innerArt = new T.Mesh(
      keep(new T.PlaneGeometry(0.46, 0.58)),
      keep(new T.MeshStandardMaterial({ color: 0xf4dfcf, emissive: 0xffe4bd, emissiveIntensity: 0.12, roughness: 0.5 }))
    );
    innerArt.position.set(0, 0, 0.55);
    easelFrame.add(innerArt);
  }

  // Sculpted mini jars & ceramic bottles on the window table & shelf
  const jarGeo = keep(new T.CylinderGeometry(0.11, 0.14, 0.34, 16));
  for (const [jx, jy, jz, sc] of [[-0.65, 1.03, -0.16, 1.0], [-0.36, 0.99, -0.22, 0.78], [-0.85, 2.41, -0.44, 0.85]]) {
    const jar = new T.Mesh(jarGeo, vesselMat);
    jar.position.set(jx, jy, jz);
    jar.scale.setScalar(sc);
    interior.add(jar);
  }

  // Warm interior bulb hanging inside shop behind glass
  const warmMat = keep(new T.MeshBasicMaterial({ color: 0xffdf9e }));
  const innerBulb = new T.Mesh(keep(new T.SphereGeometry(0.08, 12, 10)), warmMat);
  innerBulb.position.set(0.15, 2.86, -0.25);
  interior.add(innerBulb);

  return { interior, warmMat };
}
