import { CANVAS_H, CANVAS_W, HUD_BOTTOM_Y, HUD_TOP_H, PHYSICS, SHEET } from './config.js';
import { speedForDistance } from './physics.js';

export const UI_RECTS = {
  btnEnds: { x: 966, y: 12, w: 92, h: 24 },
  btnMute: { x: 1066, y: 12, w: 86, h: 24 },
  btnNew: { x: 1160, y: 12, w: 104, h: 24 },
  btnOutTurn: { x: 18, y: HUD_BOTTOM_Y + 14, w: 124, h: 44 },
  btnInTurn: { x: 150, y: HUD_BOTTOM_Y + 14, w: 124, h: 44 },
  weightBar: { x: 298, y: HUD_BOTTOM_Y + 26, w: 396, h: 20 },
  btnSweep: { x: 718, y: HUD_BOTTOM_Y + 14, w: 168, h: 44 },
  btnContinue: { x: CANVAS_W / 2 - 115, y: 504, w: 230, h: 44 },
};

function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export function attachInput(canvas, state, handlers) {
  const keys = new Set();
  let pointerDownOnSheet = false;
  let pointerDownSweepBtn = false;

  function toCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * CANVAS_H,
    };
  }

  function updateAimFromPointer(cx, cy) {
    if (state.match.phase !== 'AIM') return;
    if (cy < HUD_TOP_H || cy > HUD_BOTTOM_Y) return;

    const dx = Math.max(85, cx - SHEET.hackX);
    const dy = cy - SHEET.centerY;
    state.aimAngle = Math.max(-PHYSICS.maxAimAngle, Math.min(PHYSICS.maxAimAngle, Math.atan2(dy, dx)));

    const dist = Math.hypot(cx - SHEET.hackX, dy);
    if (cx > SHEET.backLineX + 12) {
      // Smoothly ramp into Take-Out weights beyond the backline
      const extra = Math.min(1, (cx - (SHEET.backLineX + 12)) / 65);
      state.aimSpeed = 685 + extra * (PHYSICS.maxSpeed - 685);
    } else {
      const targetSpeed = speedForDistance(Math.max(420, dist));
      state.aimSpeed = Math.max(PHYSICS.minSpeed, Math.min(PHYSICS.maxSpeed, targetSpeed));
    }
  }

  canvas.addEventListener('pointermove', (e) => {
    const { x, y } = toCanvasCoords(e.clientX, e.clientY);
    state.pointer.x = x;
    state.pointer.y = y;
    updateAimFromPointer(x, y);
  });

  canvas.addEventListener('pointerdown', (e) => {
    const { x, y } = toCanvasCoords(e.clientX, e.clientY);
    state.pointer.x = x;
    state.pointer.y = y;

    if (pointInRect(x, y, UI_RECTS.btnEnds)) {
      handlers.onToggleEnds();
      return;
    }
    if (pointInRect(x, y, UI_RECTS.btnMute)) {
      handlers.onToggleMute();
      return;
    }
    if (pointInRect(x, y, UI_RECTS.btnNew)) {
      handlers.onNewMatch();
      return;
    }

    if (state.match.phase === 'END_SUMMARY' || state.match.phase === 'MATCH_OVER') {
      if (pointInRect(x, y, UI_RECTS.btnContinue)) {
        handlers.onContinue();
      }
      return;
    }

    if (pointInRect(x, y, UI_RECTS.btnOutTurn)) {
      state.aimTurn = -1;
      return;
    }
    if (pointInRect(x, y, UI_RECTS.btnInTurn)) {
      state.aimTurn = 1;
      return;
    }

    if (pointInRect(x, y, UI_RECTS.weightBar) && state.match.phase === 'AIM') {
      const t = Math.max(0, Math.min(1, (x - UI_RECTS.weightBar.x) / UI_RECTS.weightBar.w));
      state.aimSpeed = PHYSICS.minSpeed + t * (PHYSICS.maxSpeed - PHYSICS.minSpeed);
      return;
    }

    if (pointInRect(x, y, UI_RECTS.btnSweep)) {
      pointerDownSweepBtn = true;
      return;
    }

    if (y >= HUD_TOP_H && y <= HUD_BOTTOM_Y) {
      if (state.match.phase === 'AIM') {
        updateAimFromPointer(x, y);
        handlers.onThrow();
      } else if (state.match.phase === 'SLIDING') {
        pointerDownOnSheet = true;
      }
    }
  });

  window.addEventListener('pointerup', () => {
    pointerDownOnSheet = false;
    pointerDownSweepBtn = false;
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (state.match.phase !== 'AIM') return;
      e.preventDefault();
      state.aimSpeed = Math.max(
        PHYSICS.minSpeed,
        Math.min(PHYSICS.maxSpeed, state.aimSpeed - Math.sign(e.deltaY) * 16)
      );
    },
    { passive: false }
  );

  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);

    if (e.code === 'KeyA') state.aimTurn = -1;
    if (e.code === 'KeyD') state.aimTurn = 1;
    if (e.code === 'KeyQ' || e.code === 'KeyE') state.aimTurn = -state.aimTurn;
    if (e.code === 'KeyM') handlers.onToggleMute();
    if (e.code === 'KeyR') handlers.onNewMatch();

    if (e.code === 'Space' || e.code === 'Enter') {
      if (!e.repeat) {
        if (state.match.phase === 'AIM') {
          handlers.onThrow();
        } else if (state.match.phase === 'END_SUMMARY' || state.match.phase === 'MATCH_OVER') {
          handlers.onContinue();
        }
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  return {
    pollContinuousInput(dt) {
      if (state.match.phase === 'AIM') {
        if (keys.has('KeyW') || keys.has('ArrowUp')) {
          state.aimAngle = Math.max(-PHYSICS.maxAimAngle, state.aimAngle - 0.24 * dt);
        }
        if (keys.has('KeyS') || keys.has('ArrowDown')) {
          state.aimAngle = Math.min(PHYSICS.maxAimAngle, state.aimAngle + 0.24 * dt);
        }
        if (keys.has('ArrowLeft') || keys.has('Minus')) {
          state.aimSpeed = Math.max(PHYSICS.minSpeed, state.aimSpeed - 150 * dt);
        }
        if (keys.has('ArrowRight') || keys.has('Equal')) {
          state.aimSpeed = Math.min(PHYSICS.maxSpeed, state.aimSpeed + 150 * dt);
        }
      }

      const playerSliding = state.match.phase === 'SLIDING' && state.activeStone && state.activeStone.team === 0;
      state.playerSweeping = Boolean(
        playerSliding && (keys.has('Space') || pointerDownOnSheet || pointerDownSweepBtn)
      );
    },
  };
}
