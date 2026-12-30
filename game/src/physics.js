import { PHYSICS, SHEET, STONE_RADIUS } from './config.js';

let nextStoneId = 1;

export function createStone(team, x, y, vx = 0, vy = 0, turn = 1) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx,
    vy,
    turn,
    angle: turn > 0 ? -0.4 : 0.4,
    inPlay: true,
    crossedFarHog: x - STONE_RADIUS >= SHEET.farHogX,
    hasCollided: false,
    removedReason: null,
  };
}

function advanceSingleStone(stone, isSwept, dt) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed <= PHYSICS.stopSpeed) {
    stone.vx = 0;
    stone.vy = 0;
    return 0;
  }

  const ux = stone.vx / speed;
  const uy = stone.vy / speed;

  // Friction deceleration (slightly higher at very low speed for authentic curling bite)
  const rawDecel = PHYSICS.baseDecel + PHYSICS.biteDecel * Math.exp(-speed / PHYSICS.biteSpeedScale);
  const decel = rawDecel * (isSwept ? PHYSICS.sweepFrictionFactor : 1);
  const nextSpeed = Math.max(0, speed - decel * dt);

  if (nextSpeed <= PHYSICS.stopSpeed) {
    stone.vx = 0;
    stone.vy = 0;
    return 0;
  }

  // Lateral curl perpendicular to current travel vector (+1 = In-Turn CW curls right/+y)
  const nx = -uy;
  const ny = ux;
  const curlWeight = 0.45 + 0.85 * Math.exp(-speed / 260);
  const curlMag =
    stone.turn *
    PHYSICS.curlAccel *
    curlWeight *
    (isSwept ? PHYSICS.sweepCurlFactor : 1);

  let vx = ux * nextSpeed + nx * curlMag * dt;
  let vy = uy * nextSpeed + ny * curlMag * dt;

  // Renormalize to nextSpeed so lateral curl curves direction without adding kinetic energy
  const renorm = Math.hypot(vx, vy) || 1;
  vx = (vx / renorm) * nextSpeed;
  vy = (vy / renorm) * nextSpeed;

  stone.vx = vx;
  stone.vy = vy;
  stone.x += vx * dt;
  stone.y += vy * dt;

  stone.angle += stone.turn * PHYSICS.spinRate * (0.28 + 0.72 * Math.min(1, nextSpeed / 420)) * dt;

  if (!stone.crossedFarHog && stone.x - STONE_RADIUS >= SHEET.farHogX) {
    stone.crossedFarHog = true;
  }

  return nextSpeed;
}

export function stepPhysics(stones, activeStone, isSweeping, dt, events = []) {
  const activeMoving = [];

  for (const s of stones) {
    if (!s.inPlay) continue;
    const swept = Boolean(isSweeping && s === activeStone && Math.hypot(s.vx, s.vy) > PHYSICS.stopSpeed);
    const nextSpeed = advanceSingleStone(s, swept, dt);
    if (nextSpeed > 0) {
      activeMoving.push(s);
    }
  }

  // Resolve elastic stone-stone collisions
  const minDist = STONE_RADIUS * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.inPlay) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.inPlay) continue;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= minDist || dist === 0) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;

      // Separate equally so stones never overlap
      a.x -= nx * (overlap * 0.5 + 0.01);
      a.y -= ny * (overlap * 0.5 + 0.01);
      b.x += nx * (overlap * 0.5 + 0.01);
      b.y += ny * (overlap * 0.5 + 0.01);

      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const velAlongNormal = rvx * nx + rvy * ny;

      if (velAlongNormal < 0) {
        const impulse = (-(1 + PHYSICS.restitution) * velAlongNormal) / 2;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;

        a.hasCollided = true;
        b.hasCollided = true;
        a.crossedFarHog = true;
        b.crossedFarHog = true;

        const impactSpeed = Math.abs(velAlongNormal);
        events.push({
          type: 'collision',
          x: (a.x + b.x) * 0.5,
          y: (a.y + b.y) * 0.5,
          impactSpeed,
        });
      }
    }
  }

  // Enforce out-of-bounds (sideboards and past back line)
  for (const s of stones) {
    if (!s.inPlay) continue;
    if (s.y - STONE_RADIUS <= SHEET.top || s.y + STONE_RADIUS >= SHEET.bottom) {
      s.inPlay = false;
      s.vx = 0;
      s.vy = 0;
      s.removedReason = 'OUT OF BOUNDS';
      events.push({ type: 'removed', stone: s, reason: s.removedReason });
    } else if (s.x - STONE_RADIUS > SHEET.backLineX) {
      s.inPlay = false;
      s.vx = 0;
      s.vy = 0;
      s.removedReason = 'PAST BACK LINE';
      events.push({ type: 'removed', stone: s, reason: s.removedReason });
    } else if (s.x < SHEET.left + STONE_RADIUS) {
      s.inPlay = false;
      s.vx = 0;
      s.vy = 0;
      s.removedReason = 'OUT OF BOUNDS';
      events.push({ type: 'removed', stone: s, reason: s.removedReason });
    }
  }

  // Check if any stone is still sliding
  let anyMoving = false;
  for (const s of stones) {
    if (s.inPlay && Math.hypot(s.vx, s.vy) > PHYSICS.stopSpeed) {
      anyMoving = true;
      break;
    }
  }

  // Hog-line violation check once active stone stops
  if (!anyMoving && activeStone && activeStone.inPlay) {
    if (!activeStone.crossedFarHog && !activeStone.hasCollided) {
      activeStone.inPlay = false;
      activeStone.removedReason = 'HOG LINE VIOLATION';
      events.push({ type: 'removed', stone: activeStone, reason: activeStone.removedReason });
    }
  }

  return anyMoving;
}

export function predictTrajectory(aimAngle, aimSpeed, turn, existingStones = [], isSwept = false) {
  const vx = Math.cos(aimAngle) * aimSpeed;
  const vy = Math.sin(aimAngle) * aimSpeed;
  const sim = {
    x: SHEET.hackX,
    y: SHEET.centerY,
    vx,
    vy,
    turn,
    angle: 0,
    crossedFarHog: false,
  };

  const points = [{ x: sim.x, y: sim.y }];
  const dt = PHYSICS.dt;
  const minDist = STONE_RADIUS * 2;
  let hitStone = null;
  let outOfBounds = false;

  for (let step = 0; step < 360; step++) {
    const speed = advanceSingleStone(sim, isSwept, dt);
    if (step % 3 === 0 || speed === 0) {
      points.push({ x: sim.x, y: sim.y });
    }

    if (sim.y - STONE_RADIUS <= SHEET.top || sim.y + STONE_RADIUS >= SHEET.bottom || sim.x - STONE_RADIUS > SHEET.backLineX) {
      outOfBounds = true;
      break;
    }

    for (const st of existingStones) {
      if (!st.inPlay) continue;
      if (Math.hypot(st.x - sim.x, st.y - sim.y) <= minDist) {
        hitStone = st;
        break;
      }
    }
    if (hitStone || speed === 0) break;
  }

  return {
    points,
    endX: sim.x,
    endY: sim.y,
    hitStone,
    outOfBounds,
    crossedFarHog: sim.crossedFarHog,
  };
}

export function speedForDistance(targetDist) {
  let lo = PHYSICS.minSpeed;
  let hi = PHYSICS.maxSpeed;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) * 0.5;
    const sim = {
      x: SHEET.hackX,
      y: SHEET.centerY,
      vx: mid,
      vy: 0,
      turn: 1,
      angle: 0,
      crossedFarHog: false,
    };
    for (let step = 0; step < 360; step++) {
      if (advanceSingleStone(sim, false, PHYSICS.dt) === 0) break;
    }
    const d = Math.hypot(sim.x - SHEET.hackX, sim.y - SHEET.centerY);
    if (d < targetDist) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * 0.5;
}

export function getWeightZone(speed) {
  if (speed < 525) return 'GUARD';
  if (speed < 675) return 'DRAW';
  return 'TAKE-OUT';
}
