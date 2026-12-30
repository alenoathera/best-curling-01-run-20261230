import { PHYSICS, SHEET, TEAMS } from './config.js';
import { createStone } from './physics.js';
import { createSeededRng } from './sheet.js';

export function parseShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seedRaw = Number(params.get('seed'));
  const seed = Number.isFinite(seedRaw) && seedRaw > 0 ? Math.floor(seedRaw) : 7;
  return { shot, seed };
}

export function applyShotPreset(shotName, seed, state) {
  const rng = createSeededRng(seed);
  state.frozenShot = true;
  state.stones = [];
  state.sweepTrails = [];
  state.impacts = [];
  state.showMeasureRanks = false;

  if (shotName === 'cover') {
    const m = state.match;
    m.totalEnds = 8;
    m.currentEnd = 5;
    m.hammerTeam = TEAMS.RED;
    m.currentTurn = TEAMS.RED;
    m.stonesRemaining = [2, 2];
    m.scores = [
      [0, 2, 0, 2],
      [1, 0, 2, 0],
    ];
    m.totals = [4, 3];
    m.phase = 'SLIDING';

    state.stones.push(
      createStone(TEAMS.GOLD, SHEET.teeX - 24, SHEET.centerY - 34, 0, 0, 1),
      createStone(TEAMS.RED, SHEET.teeX + 16, SHEET.centerY + 18, 0, 0, -1),
      createStone(TEAMS.RED, SHEET.farHogX + 54, SHEET.centerY - 8, 0, 0, 1),
      createStone(TEAMS.GOLD, SHEET.teeX + 58, SHEET.centerY - 84, 0, 0, -1),
      createStone(TEAMS.RED, SHEET.teeX - 102, SHEET.centerY + 86, 0, 0, 1),
      createStone(TEAMS.GOLD, SHEET.teeX + 82, SHEET.centerY + 108, 0, 0, -1),
      createStone(TEAMS.GOLD, SHEET.teeX - 52, SHEET.centerY - 122, 0, 0, 1)
    );

    const shooter = createStone(TEAMS.RED, 646, SHEET.centerY + 42, 370, -28, -1);
    shooter.angle = -0.8;
    state.stones.push(shooter);
    state.activeStone = shooter;
    state.isAnySweeping = true;
    state.aimTurn = -1;
    state.aimSpeed = 590;
    state.showMeasureRanks = true;

    // Build curved sweep trail behind the sliding shooter
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      const tx = 368 + t * (624 - 368);
      const ty = SHEET.centerY + 62 - Math.sin(t * Math.PI * 0.65) * 20;
      state.sweepTrails.push({
        x: tx,
        y: ty,
        ux: 0.99,
        uy: -0.09,
        life: 0.28 + t * 0.72,
      });
    }
    return;
  }

  if (shotName === 'aim') {
    const m = state.match;
    m.totalEnds = 8;
    m.currentEnd = 2;
    m.hammerTeam = TEAMS.GOLD;
    m.currentTurn = TEAMS.RED;
    m.stonesRemaining = [6, 5];
    m.scores = [[1], [0]];
    m.totals = [1, 0];
    m.phase = 'AIM';

    state.stones.push(
      createStone(TEAMS.GOLD, SHEET.farHogX + 54, SHEET.centerY + 12, 0, 0, 1),
      createStone(TEAMS.RED, SHEET.teeX + 46, SHEET.centerY - 78, 0, 0, -1),
      createStone(TEAMS.GOLD, SHEET.teeX - 22, SHEET.centerY - 32, 0, 0, 1),
      createStone(TEAMS.RED, SHEET.teeX - 88, SHEET.centerY + 94, 0, 0, 1)
    );

    state.aimAngle = 0.088;
    state.aimSpeed = 594;
    state.aimTurn = -1;
    state.isAnySweeping = false;
    return;
  }

  if (shotName === 'takeout') {
    const m = state.match;
    m.totalEnds = 8;
    m.currentEnd = 6;
    m.hammerTeam = TEAMS.RED;
    m.currentTurn = TEAMS.RED;
    m.stonesRemaining = [1, 1];
    m.scores = [
      [0, 2, 0, 2, 0],
      [1, 0, 2, 0, 1],
    ];
    m.totals = [4, 4];
    m.phase = 'SLIDING';

    const hitTarget = createStone(TEAMS.GOLD, SHEET.teeX + 94, SHEET.centerY - 56, 330, -145, 1);
    hitTarget.hasCollided = true;
    const shooter = createStone(TEAMS.RED, SHEET.teeX + 10, SHEET.centerY + 18, 70, 38, 1);
    shooter.hasCollided = true;

    state.stones.push(
      createStone(TEAMS.RED, SHEET.teeX - 38, SHEET.centerY + 52, 0, 0, -1),
      createStone(TEAMS.RED, SHEET.farHogX + 48, SHEET.centerY + 24, 0, 0, 1),
      createStone(TEAMS.GOLD, SHEET.teeX - 66, SHEET.centerY - 110, 0, 0, -1),
      createStone(TEAMS.GOLD, SHEET.teeX + 48, SHEET.centerY + 118, 0, 0, 1),
      hitTarget,
      shooter
    );
    state.activeStone = shooter;
    state.isAnySweeping = false;
    state.aimSpeed = 845;
    state.aimTurn = 1;
    state.showMeasureRanks = true;

    const sparks = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rng() * 0.25;
      const spd = 48 + rng() * 55;
      sparks.push({ vx: Math.cos(a) * spd, vy: Math.sin(a) * spd });
    }
    state.impacts.push({
      x: SHEET.teeX - 8,
      y: SHEET.centerY - 12,
      life: 0.72,
      sparks,
    });
    state.toast = {
      text: 'CLEAN TAKE-OUT! · RED COUNTS 2',
      color: '#f97316',
      life: 2.5,
    };
    return;
  }

  if (shotName === 'scoreboard') {
    const m = state.match;
    m.totalEnds = 8;
    m.currentEnd = 8;
    m.hammerTeam = TEAMS.RED;
    m.currentTurn = TEAMS.RED;
    m.stonesRemaining = [0, 0];
    m.scores = [
      [0, 2, 0, 1, 2, 0, 1, 1],
      [1, 0, 2, 0, 0, 2, 0, 0],
    ];
    m.totals = [7, 5];
    m.phase = 'MATCH_OVER';
    m.winner = TEAMS.RED;
    m.lastEndResult = {
      end: 8,
      winner: TEAMS.RED,
      points: 1,
      blank: false,
      hammerTeam: TEAMS.RED,
    };

    state.stones.push(
      createStone(TEAMS.RED, SHEET.teeX - 10, SHEET.centerY + 8, 0, 0, 1),
      createStone(TEAMS.GOLD, SHEET.teeX + 34, SHEET.centerY - 26, 0, 0, -1),
      createStone(TEAMS.RED, SHEET.teeX - 56, SHEET.centerY - 62, 0, 0, 1),
      createStone(TEAMS.GOLD, SHEET.teeX + 78, SHEET.centerY + 64, 0, 0, -1)
    );
    state.showMeasureRanks = true;
    state.aimSpeed = PHYSICS.defaultSpeed;
  }
}
