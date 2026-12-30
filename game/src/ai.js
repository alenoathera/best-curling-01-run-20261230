import { PHYSICS, SHEET, STONE_RADIUS, TEAMS } from './config.js';
import { computeHouseStandings } from './match.js';
import { predictTrajectory, speedForDistance } from './physics.js';
import { distanceToButton } from './sheet.js';

function solveDrawShot(targetX, targetY, stones, preferClear = true) {
  const dist = Math.hypot(targetX - SHEET.hackX, targetY - SHEET.centerY);
  const baseSpeed = Math.min(PHYSICS.maxSpeed, Math.max(PHYSICS.minSpeed, speedForDistance(dist)));
  const directAngle = Math.atan2(targetY - SHEET.centerY, targetX - SHEET.hackX);

  let best = null;
  for (const turn of [1, -1]) {
    for (let angleOffset = -0.14; angleOffset <= 0.14; angleOffset += 0.014) {
      const angle = Math.max(-PHYSICS.maxAimAngle, Math.min(PHYSICS.maxAimAngle, directAngle + angleOffset));
      for (let speedDelta = -22; speedDelta <= 22; speedDelta += 11) {
        const speed = Math.min(675, Math.max(455, baseSpeed + speedDelta));
        const pred = predictTrajectory(angle, speed, turn, stones, false);
        if (pred.outOfBounds || !pred.crossedFarHog) continue;
        if (preferClear && pred.hitStone) continue;

        const err = Math.hypot(pred.endX - targetX, pred.endY - targetY);
        if (!best || err < best.err) {
          best = { angle, speed, turn, err, hit: pred.hitStone };
        }
      }
    }
  }
  return best;
}

function solveTakeoutShot(targetStone, stones) {
  const directAngle = Math.atan2(targetStone.y - SHEET.centerY, targetStone.x - SHEET.hackX);
  let best = null;

  for (const turn of [1, -1]) {
    for (let angleOffset = -0.09; angleOffset <= 0.09; angleOffset += 0.008) {
      const angle = Math.max(-PHYSICS.maxAimAngle, Math.min(PHYSICS.maxAimAngle, directAngle + angleOffset));
      for (const speed of [780, 845, 910]) {
        const pred = predictTrajectory(angle, speed, turn, stones, false);
        if (pred.hitStone === targetStone) {
          const score = Math.abs(angleOffset) * 10 + (speed === 845 ? 0 : 1);
          if (!best || score < best.score) {
            best = { angle, speed, turn, score };
          }
        }
      }
    }
  }
  return best;
}

export function planAiShot(stones, match, rng = Math.random) {
  const aiTeam = TEAMS.GOLD;
  const playerTeam = TEAMS.RED;
  const hasHammer = match.hammerTeam === aiTeam;
  const standings = computeHouseStandings(stones);
  const aiLeft = match.stonesRemaining[aiTeam];
  const activeStones = stones.filter((s) => s.inPlay);

  const playerHouseStones = standings.counting.filter((e) => e.stone.team === playerTeam);
  const aiHouseStones = standings.counting.filter((e) => e.stone.team === aiTeam);

  let chosen = null;
  let intentLabel = 'DRAW TO BUTTON';

  // 1. Last stone or trailing in the house: look for a clean take-out on player's shot stone
  if (playerHouseStones.length > 0 && (standings.shotTeam === playerTeam || aiLeft <= 3)) {
    const target = playerHouseStones[0].stone;
    if (aiLeft === 1 && hasHammer && standings.shotTeam === playerTeam) {
      // Decide between blasting shot stone or drawing closer to the pin
      const takeout = solveTakeoutShot(target, activeStones);
      if (takeout) {
        chosen = takeout;
        intentLabel = 'HAMMER TAKE-OUT';
      }
    } else if (playerHouseStones.length >= 2 || distanceToButton(target.x, target.y) < SHEET.houseR4 + 24) {
      const takeout = solveTakeoutShot(target, activeStones);
      if (takeout) {
        chosen = takeout;
        intentLabel = 'TAKE-OUT';
      }
    }
  }

  // 2. Early end without hammer: throw a center guard if sheet is open
  if (!chosen && !hasHammer && aiLeft >= 6 && activeStones.length <= 2) {
    const guardY = (rng() - 0.5) * 32;
    const guard = solveDrawShot(SHEET.farHogX + 58, SHEET.centerY + guardY, activeStones, true);
    if (guard && guard.err < 35) {
      chosen = guard;
      intentLabel = 'CENTER GUARD';
    }
  }

  // 3. If AI already sits shot stone without hammer, put up a guard in front of it
  if (!chosen && !hasHammer && standings.shotTeam === aiTeam && aiHouseStones.length > 0 && aiLeft >= 3) {
    const bestAi = aiHouseStones[0].stone;
    const guardX = Math.max(SHEET.farHogX + 46, Math.min(SHEET.teeX - SHEET.houseR12 - 22, bestAi.x - 165));
    const guard = solveDrawShot(guardX, bestAi.y, activeStones, true);
    if (guard && guard.err < 40) {
      chosen = guard;
      intentLabel = 'PROTECTIVE GUARD';
    }
  }

  // 4. Draw into the 4-foot / button (curl around guards if needed)
  if (!chosen) {
    const targets = [
      { x: SHEET.teeX - 10, y: SHEET.centerY },
      { x: SHEET.teeX - 24, y: SHEET.centerY - 34 },
      { x: SHEET.teeX - 24, y: SHEET.centerY + 34 },
      { x: SHEET.teeX + 20, y: SHEET.centerY - 22 },
      { x: SHEET.teeX + 20, y: SHEET.centerY + 22 },
      { x: SHEET.teeX - 45, y: SHEET.centerY - 68 },
      { x: SHEET.teeX - 45, y: SHEET.centerY + 68 },
    ];
    for (const t of targets) {
      const candidate = solveDrawShot(t.x, t.y, activeStones, true);
      if (candidate && (!chosen || candidate.err < chosen.err)) {
        chosen = candidate;
        intentLabel = 'DRAW TO HOUSE';
        if (candidate.err < 18) break;
      }
    }
  }

  // 5. Fallback: any reasonable draw or hit
  if (!chosen) {
    const fallback = solveDrawShot(SHEET.teeX, SHEET.centerY, activeStones, false);
    if (fallback) {
      chosen = fallback;
    } else {
      chosen = {
        angle: (rng() - 0.5) * 0.04,
        speed: 575,
        turn: rng() > 0.5 ? 1 : -1,
      };
    }
    intentLabel = 'DRAW SHOT';
  }

  // Subtle natural delivery dispersion
  const angleJitter = (rng() - 0.5) * 0.012;
  const speedJitter = (rng() - 0.5) * 18;

  return {
    angle: Math.max(-PHYSICS.maxAimAngle, Math.min(PHYSICS.maxAimAngle, chosen.angle + angleJitter)),
    speed: Math.max(PHYSICS.minSpeed, Math.min(PHYSICS.maxSpeed, chosen.speed + speedJitter)),
    turn: chosen.turn,
    intentLabel,
    shouldSweep: rng() < 0.45 && chosen.speed < 660,
  };
}
