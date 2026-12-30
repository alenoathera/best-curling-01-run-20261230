import { planAiShot } from './ai.js';
import { createSoundEngine } from './audio.js';
import { PHYSICS, SHEET, TEAMS, TEAM_META } from './config.js';
import { attachInput } from './input.js';
import { advanceTurnInEnd, createMatchState, finishCurrentEnd, startNextEnd } from './match.js';
import { createStone, stepPhysics } from './physics.js';
import { renderFrame } from './render.js';
import { buildStaticRinkCanvas, createSeededRng } from './sheet.js';
import { applyShotPreset, parseShotParams } from './shots.js';

const canvas = document.getElementById('curling-canvas');
const ctx = canvas.getContext('2d');
const sound = createSoundEngine();
const { shot, seed } = parseShotParams();
const rng = createSeededRng(seed);
const staticRink = buildStaticRinkCanvas(seed);

const state = {
  match: createMatchState(8),
  stones: [],
  activeStone: null,
  aimAngle: 0,
  aimSpeed: PHYSICS.defaultSpeed,
  aimTurn: 1,
  playerSweeping: false,
  aiSweeping: false,
  isAnySweeping: false,
  aiTimer: 0,
  aiIntentLabel: '',
  sweepTrails: [],
  impacts: [],
  toast: null,
  showMeasureRanks: false,
  pointer: { x: SHEET.teeX, y: SHEET.centerY },
  timeSec: 0,
  frozenShot: false,
};

function showToast(text, color = '#38bdf8') {
  state.toast = { text, color, life: 2.2 };
}

function resetMatch(totalEnds = state.match.totalEnds) {
  state.frozenShot = false;
  state.match = createMatchState(totalEnds);
  state.stones = [];
  state.activeStone = null;
  state.sweepTrails = [];
  state.impacts = [];
  state.toast = null;
  state.showMeasureRanks = false;
  state.aiTimer = 0.75;
  state.aiIntentLabel = '';
  state.aimAngle = 0;
  state.aimSpeed = PHYSICS.defaultSpeed;
}

function throwStone(angle, speed, turn, aiSweeps = false) {
  const { match } = state;
  const team = match.currentTurn;
  if (match.stonesRemaining[team] <= 0) return;

  match.stonesRemaining[team] -= 1;
  const vx = Math.cos(angle) * speed;
  const vy = Math.sin(angle) * speed;
  const stone = createStone(team, SHEET.hackX, SHEET.centerY, vx, vy, turn);
  state.stones.push(stone);
  state.activeStone = stone;
  state.aiSweeping = aiSweeps;
  match.phase = 'SLIDING';
  sound.playRelease();
}

function handlePhysicsEvents(events) {
  for (const ev of events) {
    if (ev.type === 'collision') {
      sound.playCollision(ev.impactSpeed);
      const sparks = [];
      const count = Math.min(14, 5 + Math.floor(ev.impactSpeed / 70));
      for (let i = 0; i < count; i++) {
        const a = rng() * Math.PI * 2;
        const spd = 25 + rng() * Math.min(85, ev.impactSpeed * 0.2);
        sparks.push({ vx: Math.cos(a) * spd, vy: Math.sin(a) * spd });
      }
      state.impacts.push({ x: ev.x, y: ev.y, life: 1, sparks });
    } else if (ev.type === 'removed') {
      const teamShort = TEAM_META[ev.stone.team].short;
      showToast(`${teamShort} STONE: ${ev.reason}`, '#ef4444');
    }
  }
}

const input = attachInput(canvas, state, {
  onThrow() {
    if (state.frozenShot) return;
    if (state.match.phase !== 'AIM') return;
    throwStone(state.aimAngle, state.aimSpeed, state.aimTurn, false);
  },
  onContinue() {
    if (state.frozenShot) {
      resetMatch(state.match.totalEnds);
      return;
    }
    if (state.match.phase === 'END_SUMMARY') {
      state.stones = [];
      state.activeStone = null;
      state.sweepTrails = [];
      state.showMeasureRanks = false;
      startNextEnd(state.match);
      state.aiTimer = 0.75;
    } else if (state.match.phase === 'MATCH_OVER') {
      resetMatch(state.match.totalEnds);
    }
  },
  onToggleEnds() {
    const nextEnds = state.match.totalEnds === 8 ? 4 : 8;
    resetMatch(nextEnds);
    showToast(`MATCH LENGTH: ${nextEnds} ENDS`, '#38bdf8');
  },
  onToggleMute() {
    const muted = sound.toggleMute();
    showToast(muted ? 'AUDIO MUTED' : 'AUDIO ENABLED', '#94a3b8');
  },
  onNewMatch() {
    resetMatch(state.match.totalEnds);
    showToast('NEW MATCH STARTED', '#22c55e');
  },
});

if (shot) {
  applyShotPreset(shot, seed, state);
} else {
  state.aiTimer = 0.75;
}

let lastMs = performance.now();

function tick(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  if (!state.frozenShot) {
    state.timeSec += dt;
    input.pollContinuousInput(dt);

    if (state.match.phase === 'AI_THINK') {
      state.aiTimer -= dt;
      if (state.aiTimer <= 0) {
        const plan = planAiShot(state.stones, state.match, rng);
        state.aiIntentLabel = plan.intentLabel;
        state.aimTurn = plan.turn;
        state.aimSpeed = plan.speed;
        showToast(`GOLD AI: ${plan.intentLabel}`, '#eab308');
        throwStone(plan.angle, plan.speed, plan.turn, plan.shouldSweep);
      }
    } else if (state.match.phase === 'SLIDING') {
      const active = state.activeStone;
      const activeTeam = active ? active.team : state.match.currentTurn;
      state.isAnySweeping =
        activeTeam === TEAMS.RED
          ? state.playerSweeping
          : Boolean(state.aiSweeping && active && active.x > SHEET.nearHogX && active.x < SHEET.teeX);

      if (state.isAnySweeping && active && active.inPlay) {
        const spd = Math.hypot(active.vx, active.vy);
        if (spd > 20) {
          sound.playSweepTick(nowMs);
          state.sweepTrails.push({
            x: active.x + (active.vx / spd) * 14,
            y: active.y + (active.vy / spd) * 14,
            ux: active.vx / spd,
            uy: active.vy / spd,
            life: 1.0,
          });
        }
      }

      const events = [];
      const stillMoving = stepPhysics(state.stones, active, state.isAnySweeping, PHYSICS.dt, events);
      handlePhysicsEvents(events);

      if (!stillMoving) {
        state.isAnySweeping = false;
        state.aiSweeping = false;
        state.activeStone = null;
        if (!advanceTurnInEnd(state.match)) {
          state.showMeasureRanks = true;
          finishCurrentEnd(state.match, state.stones);
          sound.playEndChime();
        } else if (state.match.phase === 'AI_THINK') {
          state.aiTimer = 0.7;
          state.aiIntentLabel = '';
        }
      }
    }

    // Decay transient visual effects
    for (let i = state.sweepTrails.length - 1; i >= 0; i--) {
      state.sweepTrails[i].life -= dt * 0.14;
      if (state.sweepTrails[i].life <= 0) state.sweepTrails.splice(i, 1);
    }
    for (let i = state.impacts.length - 1; i >= 0; i--) {
      state.impacts[i].life -= dt * 1.9;
      if (state.impacts[i].life <= 0) state.impacts.splice(i, 1);
    }
    if (state.toast) {
      state.toast.life -= dt;
      if (state.toast.life <= 0) state.toast = null;
    }
  }

  renderFrame(ctx, staticRink, state, sound.isMuted());
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
