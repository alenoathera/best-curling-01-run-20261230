import { CANVAS_H, CANVAS_W, COLORS, HUD_BOTTOM_Y, HUD_TOP_H, SHEET, STONE_RADIUS } from './config.js';

export function createSeededRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function distanceToButton(x, y) {
  return Math.hypot(x - SHEET.teeX, y - SHEET.centerY);
}

export function isCountingInHouse(stone) {
  if (!stone.inPlay) return false;
  return distanceToButton(stone.x, stone.y) <= SHEET.houseR12 + STONE_RADIUS;
}

function drawArenaSurround(ctx, rng) {
  ctx.fillStyle = COLORS.arenaBg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle dark slate floor tiles outside the boards
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
  ctx.lineWidth = 1;
  for (let x = 0; x < CANVAS_W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, HUD_TOP_H);
    ctx.lineTo(x, HUD_BOTTOM_Y);
    ctx.stroke();
  }

  // Timber arena perimeter behind the sheet
  const boardPad = 14;
  ctx.fillStyle = COLORS.timberDark;
  ctx.fillRect(
    SHEET.left - boardPad,
    SHEET.top - boardPad,
    SHEET.right - SHEET.left + boardPad * 2,
    SHEET.bottom - SHEET.top + boardPad * 2
  );

  // Beveled inner wooden rail
  ctx.strokeStyle = COLORS.timberLight;
  ctx.lineWidth = 3;
  ctx.strokeRect(
    SHEET.left - 4,
    SHEET.top - 4,
    SHEET.right - SHEET.left + 8,
    SHEET.bottom - SHEET.top + 8
  );

  // Top & bottom walkway aprons + banners
  const banners = [
    { x: 185, text: 'FJORD HALL RINK', color: '#1e3a5f' },
    { x: 485, text: 'SHEET B · CHAMPIONSHIP ICE', color: '#7f1d1d' },
    { x: 825, text: 'NORDIC WINTER CLASSIC', color: '#713f12' },
    { x: 1110, text: 'PEBBLE & GRANITE', color: '#1e3a5f' },
  ];

  for (const b of banners) {
    const bw = 188;
    const bh = 22;
    const bx = b.x - bw / 2;
    const byTop = SHEET.top - 42;
    ctx.fillStyle = b.color;
    ctx.fillRect(bx, byTop, bw, bh);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 1, byTop + 1, bw - 2, bh - 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, b.x, byTop + bh / 2);
  }

  // Spectator benches & top-down spectators along top and bottom rails
  const jacketColors = ['#b91c1c', '#d97706', '#2563eb', '#0d9488', '#475569', '#9333ea', '#e11d48', '#0284c7'];
  const hatColors = ['#e2e8f0', '#1e293b', '#f59e0b', '#dc2626', '#94a3b8'];

  const drawSpectatorRow = (yBase, facingDown) => {
    // Bench plank
    ctx.fillStyle = '#3b2618';
    ctx.fillRect(SHEET.left + 20, yBase - 8, SHEET.right - SHEET.left - 40, 16);
    for (let x = SHEET.left + 44; x < SHEET.right - 36; x += 34) {
      if (rng() < 0.16) continue;
      const jitterX = (rng() - 0.5) * 6;
      const jitterY = (rng() - 0.5) * 3;
      const sx = x + jitterX;
      const sy = yBase + jitterY;
      const coat = jacketColors[Math.floor(rng() * jacketColors.length)];
      const hat = hatColors[Math.floor(rng() * hatColors.length)];

      // Shoulders
      ctx.fillStyle = coat;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 10, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Head / knit beanie
      ctx.fillStyle = hat;
      ctx.beginPath();
      ctx.arc(sx, sy + (facingDown ? 2 : -2), 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(sx - 1.5, sy + (facingDown ? 1 : -3), 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawSpectatorRow(SHEET.bottom + 36, false);
  // Sparse coaches / fans behind top banners
  for (let x = 90; x < 1210; x += 68) {
    if (rng() < 0.32) continue;
    const coat = jacketColors[Math.floor(rng() * jacketColors.length)];
    const hat = hatColors[Math.floor(rng() * hatColors.length)];
    const sy = SHEET.top - 54;
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.ellipse(x, sy, 9.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hat;
    ctx.beginPath();
    ctx.arc(x, sy + 1.5, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Yardage / ring markers along bottom board rail
  const boardMarkers = [
    { x: SHEET.hackX, label: 'HACK' },
    { x: SHEET.nearHogX, label: 'NEAR HOG' },
    { x: SHEET.farHogX, label: 'HOG' },
    { x: SHEET.teeX, label: 'TEE' },
    { x: SHEET.backLineX, label: 'BACK' },
  ];
  ctx.font = '700 9px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const m of boardMarkers) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(m.x - 28, SHEET.bottom + 3, 56, 14);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(m.label, m.x, SHEET.bottom + 10);
  }
}

function drawIceAndPebbles(ctx, rng) {
  const w = SHEET.right - SHEET.left;
  const h = SHEET.bottom - SHEET.top;

  // Base ice gradient (slightly cooler near rails)
  const iceGrad = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  iceGrad.addColorStop(0, COLORS.iceEdge);
  iceGrad.addColorStop(0.08, COLORS.iceBase);
  iceGrad.addColorStop(0.5, '#f4f9fd');
  iceGrad.addColorStop(0.92, COLORS.iceBase);
  iceGrad.addColorStop(1, COLORS.iceEdge);
  ctx.fillStyle = iceGrad;
  ctx.fillRect(SHEET.left, SHEET.top, w, h);

  // Overhead arena pendant lamp soft pools along center line
  const lampXs = [210, 480, 750, 1020];
  for (const lx of lampXs) {
    const glow = ctx.createRadialGradient(lx, SHEET.centerY, 10, lx, SHEET.centerY, 195);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
    glow.addColorStop(0.6, 'rgba(241, 248, 255, 0.12)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(SHEET.left, SHEET.top, w, h);
  }

  // Procedural ice pebble droplets (subtle micro-texture across the sheet)
  for (let i = 0; i < 4200; i++) {
    const px = SHEET.left + rng() * w;
    const py = SHEET.top + rng() * h;
    const pr = 0.6 + rng() * 1.15;
    const bright = rng() > 0.45;
    ctx.fillStyle = bright ? 'rgba(255, 255, 255, 0.55)' : 'rgba(148, 185, 214, 0.24)';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint longitudinal ice resurfacer / broom lanes
  ctx.strokeStyle = 'rgba(186, 214, 236, 0.18)';
  ctx.lineWidth = 1;
  for (let y = SHEET.top + 24; y < SHEET.bottom; y += 28) {
    ctx.beginPath();
    ctx.moveTo(SHEET.left, y);
    ctx.lineTo(SHEET.right, y);
    ctx.stroke();
  }
}

function drawHouseAndLines(ctx) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  ctx.clip();

  // Far House concentric rings (12-foot blue, 8-foot white, 4-foot red, button white)
  const drawRing = (r, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(SHEET.teeX, SHEET.centerY, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };

  drawRing(SHEET.houseR12, COLORS.houseOuter);
  drawRing(SHEET.houseR8, COLORS.houseMid);
  drawRing(SHEET.houseR4, COLORS.houseInner);
  drawRing(SHEET.buttonR, COLORS.houseButton);

  // Subtle ring labels inside top edge of house
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '700 10px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('12', SHEET.teeX, SHEET.centerY - SHEET.houseR12 + 16);
  ctx.fillStyle = 'rgba(30, 58, 95, 0.72)';
  ctx.fillText('8', SHEET.teeX, SHEET.centerY - SHEET.houseR8 + 15);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('4', SHEET.teeX, SHEET.centerY - SHEET.houseR4 + 14);

  // Near Back Line
  ctx.strokeStyle = 'rgba(30, 64, 175, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.nearBackX, SHEET.top);
  ctx.lineTo(SHEET.nearBackX, SHEET.bottom);
  ctx.stroke();

  // Hog Lines (thick curling red bands)
  for (const hx of [SHEET.nearHogX, SHEET.farHogX]) {
    ctx.fillStyle = 'rgba(217, 45, 32, 0.78)';
    ctx.fillRect(hx - 4, SHEET.top, 8, SHEET.bottom - SHEET.top);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '700 9px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(hx, SHEET.top + 30);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('HOG LINE', 0, 0);
    ctx.restore();
  }

  // Guard Zone subtle tinting between Far Hog and 12-ft edge
  ctx.fillStyle = 'rgba(56, 189, 248, 0.04)';
  ctx.fillRect(SHEET.farHogX + 4, SHEET.top, SHEET.teeX - SHEET.houseR12 - SHEET.farHogX - 4, SHEET.bottom - SHEET.top);

  // Tee Line
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.teeX, SHEET.top);
  ctx.lineTo(SHEET.teeX, SHEET.bottom);
  ctx.stroke();

  // Back Line (tangent to back of 12-foot ring)
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.backLineX, SHEET.top);
  ctx.lineTo(SHEET.backLineX, SHEET.bottom);
  ctx.stroke();

  // Center Line (from near backline to far backline)
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(SHEET.nearBackX, SHEET.centerY);
  ctx.lineTo(SHEET.backLineX, SHEET.centerY);
  ctx.stroke();

  // Button crosshair pin
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(SHEET.teeX, SHEET.centerY, 3, 0, Math.PI * 2);
  ctx.fill();

  // Delivery Hack blocks at left end
  const drawHackFoot = (hy) => {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(SHEET.hackX - 18, hy - 7, 16, 14);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(SHEET.hackX - 15, hy - 5, 10, 10);
  };
  drawHackFoot(SHEET.centerY - 14);
  drawHackFoot(SHEET.centerY + 14);

  // Inner edge shadow along boards
  const topShadow = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.top + 12);
  topShadow.addColorStop(0, 'rgba(15, 23, 42, 0.28)');
  topShadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, 12);

  const botShadow = ctx.createLinearGradient(0, SHEET.bottom - 12, 0, SHEET.bottom);
  botShadow.addColorStop(0, 'rgba(15, 23, 42, 0)');
  botShadow.addColorStop(1, 'rgba(15, 23, 42, 0.25)');
  ctx.fillStyle = botShadow;
  ctx.fillRect(SHEET.left, SHEET.bottom - 12, SHEET.right - SHEET.left, 12);

  ctx.restore();
}

export function buildStaticRinkCanvas(seed = 7) {
  const offscreen = document.createElement('canvas');
  offscreen.width = CANVAS_W;
  offscreen.height = CANVAS_H;
  const ctx = offscreen.getContext('2d');
  const rng = createSeededRng(seed * 97 + 13);

  drawArenaSurround(ctx, rng);
  drawIceAndPebbles(ctx, rng);
  drawHouseAndLines(ctx);

  return offscreen;
}
