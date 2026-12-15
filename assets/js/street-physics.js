// Deterministic physical integrators shared by the street/gallery renderer and physics test suite.

const GRAVITY = 9.81;

/**
 * Advance a 2-segment constrained Verlet awning strip column (upper hinge -> mid node -> scalloped hem)
 * with horizontal cloth shear coupling and inextensible rod constraints.
 */
export function stepVerletCloth(nodes, gust, ambientTime, stormFactor, seconds) {
  if (!nodes.length) return false;
  if (!seconds) {
    for (const node of nodes) {
      node.z1 = node.pz1 = 0;
      node.y1 = node.py1 = -node.len * 0.5;
      node.z2 = node.pz2 = 0;
      node.y2 = node.py2 = -node.len;
    }
    return true;
  }

  const subSteps = Math.max(1, Math.ceil(seconds * 120));
  const dt = seconds / subSteps;
  const dt2 = dt * dt;
  const damping = Math.exp(-3.4 * dt);

  for (let s = 0; s < subSteps; s++) {
    const t = ambientTime + s * dt;
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const l = node.len * 0.5;
      const windWave = 1.45 + 0.48 * Math.sin(i * 0.24 + t * 4.2 + (node.phase || 0));
      const stormBreeze = stormFactor * 0.55 * (0.65 * Math.sin(i * 0.31 + t * 5.6) + 0.35 * Math.cos(i * 0.19 - t * 3.1));
      const az = gust * windWave + stormBreeze;

      const leftZ1 = nodes[i - 1]?.z1 ?? node.z1;
      const rightZ1 = nodes[i + 1]?.z1 ?? node.z1;
      const leftZ2 = nodes[i - 1]?.z2 ?? node.z2;
      const rightZ2 = nodes[i + 1]?.z2 ?? node.z2;
      const shear1 = 42 * (leftZ1 + rightZ1 - 2 * node.z1);
      const shear2 = 34 * (leftZ2 + rightZ2 - 2 * node.z2);

      // Symplectic Verlet position update (row 1 + row 2)
      const vy1 = (node.y1 - node.py1) * damping;
      const vz1 = (node.z1 - node.pz1) * damping;
      node.py1 = node.y1;
      node.pz1 = node.z1;
      node.y1 += vy1 - GRAVITY * dt2;
      node.z1 += vz1 + (az * 0.72 + shear1) * dt2;

      const vy2 = (node.y2 - node.py2) * damping;
      const vz2 = (node.z2 - node.pz2) * damping;
      node.py2 = node.y2;
      node.pz2 = node.z2;
      node.y2 += vy2 - GRAVITY * dt2;
      node.z2 += vz2 + (az + shear2) * dt2;

      // 3 Gauss-Seidel rod length projections to preserve cloth inextensibility cleanly.
      for (let iter = 0; iter < 3; iter++) {
        const d1 = Math.hypot(node.y1, node.z1) || 1e-6;
        node.y1 *= l / d1;
        node.z1 *= l / d1;

        const dy = node.y2 - node.y1;
        const dz = node.z2 - node.z1;
        const d2 = Math.hypot(dy, dz) || 1e-6;
        const err = (d2 - l) / d2;
        node.y1 += dy * err * 0.35;
        node.z1 += dz * err * 0.35;
        node.y2 -= dy * err * 0.65;
        node.z2 -= dz * err * 0.65;

        const reD1 = Math.hypot(node.y1, node.z1) || 1e-6;
        node.y1 *= l / reD1;
        node.z1 *= l / reD1;
      }

      // Prevent back-wall clipping past shop signage with low restitution.
      const limit = node.len * 0.68;
      if (Math.abs(node.z2) > limit) {
        node.z2 = Math.sign(node.z2) * limit;
        node.pz2 = node.z2 + (node.z2 - node.pz2) * 0.16;
      }
      if (Math.abs(node.z1) > limit * 0.55) {
        node.z1 = Math.sign(node.z1) * limit * 0.55;
      }
    }
  }

  let active = false;
  for (const node of nodes) {
    const energy =
      Math.abs(node.z1) +
      Math.abs(node.z2) +
      Math.abs(node.z1 - node.pz1) +
      Math.abs(node.z2 - node.pz2);
    if (!gust && !stormFactor && energy < 0.0005) {
      node.z1 = node.pz1 = 0;
      node.y1 = node.py1 = -node.len * 0.5;
      node.z2 = node.pz2 = 0;
      node.y2 = node.py2 = -node.len;
    } else if (energy > 0) {
      active = true;
    }
  }
  return active;
}

/**
 * Advance a 2-axis damped spherical pendulum lantern under gravity, camera gust, and storm vortex swirl.
 */
export function stepSphericalPendulum(p, gust, crossWind, seconds) {
  if (!seconds) {
    p.angle = p.speed = p.tilt = p.tiltSpeed = 0;
    return false;
  }
  const subSteps = Math.max(1, Math.ceil(seconds * 120));
  const dt = seconds / subSteps;
  const effLen = Math.max(0.45, p.length * 0.92);
  const maxAngle = Math.asin(Math.min(0.95, 0.34 / p.length));

  for (let i = 0; i < subSteps; i++) {
    const torqueZ = 0.82 * gust * Math.cos(p.angle) - GRAVITY * Math.sin(p.angle);
    p.speed += (torqueZ / effLen - 2.65 * p.speed) * dt;
    p.angle += p.speed * dt;
    if (Math.abs(p.angle) > maxAngle) {
      p.angle = Math.sign(p.angle) * maxAngle;
      p.speed *= -0.22;
    }

    const torqueX = 0.45 * crossWind * Math.cos(p.tilt || 0) - GRAVITY * Math.sin(p.tilt || 0);
    p.tiltSpeed = (p.tiltSpeed || 0) + (torqueX / effLen - 2.85 * (p.tiltSpeed || 0)) * dt;
    p.tilt = (p.tilt || 0) + p.tiltSpeed * dt;
    if (Math.abs(p.tilt) > maxAngle * 0.8) {
      p.tilt = Math.sign(p.tilt) * maxAngle * 0.8;
      p.tiltSpeed *= -0.22;
    }
  }

  const moving =
    Math.abs(p.angle) + Math.abs(p.speed) + Math.abs(p.tilt || 0) + Math.abs(p.tiltSpeed || 0) >= 0.0009 ||
    Boolean(gust) ||
    Boolean(crossWind);
  if (!moving) {
    p.angle = p.speed = p.tilt = p.tiltSpeed = 0;
  }
  return moving;
}

/**
 * Exact quadratic air-drag vertical kinematics from yTop down with terminal velocity vTerm.
 * y(t) = yTop - (vTerm^2 / g) * ln(cosh(g * t / vTerm))
 */
export function dragLimitedFall(yTop, fallTime, vTerm) {
  const gt = GRAVITY * Math.max(0, fallTime);
  const ratio = gt / vTerm;
  // Numerically stable ln(cosh(x)) = x + ln(1 + exp(-2x)) - ln(2)
  const lnCosh = ratio > 18 ? ratio - Math.LN2 : Math.log(Math.cosh(ratio));
  const drop = (vTerm * vTerm / GRAVITY) * lnCosh;
  const speed = vTerm * Math.tanh(ratio);
  return { y: yTop - drop, speed };
}

/**
 * Canopy awning slab plane: drops inside z in [0.42, 1.66] strike the sloping awning roof
 * instead of passing through to the dry doorstep behind it.
 */
export function canopyRoofHeightAtZ(z) {
  if (z < 0.42 || z > 1.66) return -1;
  return 4.18 - (z - 0.42) * 0.42;
}

/**
 * Twin-chain rigid-body hanging signboard oscillator (pitch around horizontal chain axle + roll tilt).
 */
export function stepHangingSign(sign, gust, crossWind, seconds) {
  if (!seconds) {
    sign.pitch = sign.pitchVel = sign.roll = sign.rollVel = 0;
    return false;
  }
  const subSteps = Math.max(1, Math.ceil(seconds * 120));
  const dt = seconds / subSteps;
  const effLen = Math.max(0.28, sign.length || 0.34);
  const maxPitch = 0.42;
  const maxRoll = 0.24;

  for (let i = 0; i < subSteps; i++) {
    const torquePitch = 0.78 * crossWind * Math.cos(sign.pitch) - GRAVITY * Math.sin(sign.pitch);
    sign.pitchVel += (torquePitch / effLen - 3.6 * sign.pitchVel) * dt;
    sign.pitch += sign.pitchVel * dt;
    if (Math.abs(sign.pitch) > maxPitch) {
      sign.pitch = Math.sign(sign.pitch) * maxPitch;
      sign.pitchVel *= -0.2;
    }

    const torqueRoll = 0.58 * gust * Math.cos(sign.roll) - GRAVITY * Math.sin(sign.roll);
    sign.rollVel += (torqueRoll / (effLen * 1.4) - 4.1 * sign.rollVel) * dt;
    sign.roll += sign.rollVel * dt;
    if (Math.abs(sign.roll) > maxRoll) {
      sign.roll = Math.sign(sign.roll) * maxRoll;
      sign.rollVel *= -0.18;
    }
  }

  const moving =
    Math.abs(sign.pitch) + Math.abs(sign.pitchVel) + Math.abs(sign.roll) + Math.abs(sign.rollVel) >= 0.0008 ||
    Boolean(gust) ||
    Boolean(crossWind);
  if (!moving) {
    sign.pitch = sign.pitchVel = sign.roll = sign.rollVel = 0;
  }
  return moving;
}

/**
 * Rigid-body floor impact & micro-roll integrator for desk props with restitution and coulomb friction.
 */
export function stepPropBody(body, gravity, restitution, friction, dt) {
  if (!dt || dt <= 0) return false;
  const sub = Math.max(1, Math.ceil(dt * 120));
  const h = dt / sub;
  const minBounceVel = Math.max(1.5, gravity * h * 2.5);
  for (let s = 0; s < sub; s++) {
    const resting = body.z <= body.restZ && body.vz <= 0;
    if (!resting) {
      body.vz -= gravity * h;
      body.z += body.vz * h;
    }
    if (body.z <= body.restZ) {
      body.z = body.restZ;
      if (body.vz < -minBounceVel) {
        body.vz = -body.vz * restitution;
        body.vx *= 1 - friction * 0.35;
        body.vy *= 1 - friction * 0.35;
      } else {
        body.vz = 0;
        const drag = Math.exp(-friction * 8.5 * h);
        body.vx *= drag;
        body.vy *= drag;
      }
    }
    body.x += body.vx * h;
    body.y += body.vy * h;
  }
  const active =
    Math.abs(body.z - body.restZ) > 0.04 ||
    Math.abs(body.vz) > 0.08 ||
    Math.abs(body.vx) + Math.abs(body.vy) > 0.08;
  if (!active) {
    body.z = body.restZ;
    body.vz = body.vx = body.vy = 0;
  }
  return active;
}

