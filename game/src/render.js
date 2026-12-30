import {
  CANVAS_H,
  CANVAS_W,
  COLORS,
  HUD_BOTTOM_H,
  HUD_BOTTOM_Y,
  HUD_TOP_H,
  PHYSICS,
  SHEET,
  STONE_RADIUS,
  STONES_PER_TEAM,
  TEAM_META,
  WEIGHT_ZONES,
} from './config.js';
import { computeHouseStandings } from './match.js';
import { getWeightZone, predictTrajectory } from './physics.js';
import { UI_RECTS } from './input.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawHammerIcon(ctx, cx, cy, size = 11, color = '#fbbf24') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.45);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  // Handle
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.15);
  ctx.lineTo(0, size * 0.65);
  ctx.stroke();
  // Head
  ctx.fillRect(-size * 0.45, -size * 0.45, size * 0.9, size * 0.36);
  ctx.restore();
}

function drawStone(ctx, x, y, team, angle, options = {}) {
  const meta = TEAM_META[team];
  const { ghost = false, rank = null, highlight = false, speed = 0, turn = 1 } = options;

  ctx.save();
  ctx.translate(x, y);
  if (ghost) ctx.globalAlpha = 0.48;

  // Motion speed streaks for fast sliding stones (take-outs & deliveries)
  if (speed > 130 && !ghost) {
    const inv = 1 / speed;
    const ux = options.vx ? options.vx * inv : 1;
    const uy = options.vy ? options.vy * inv : 0;
    const nx = -uy;
    const ny = ux;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    for (const offset of [-9, 0, 9]) {
      const len = offset === 0 ? 32 : 22;
      ctx.beginPath();
      ctx.moveTo(-ux * (STONE_RADIUS + 4) + nx * offset, -uy * (STONE_RADIUS + 4) + ny * offset);
      ctx.lineTo(-ux * (STONE_RADIUS + 4 + len) + nx * offset, -uy * (STONE_RADIUS + 4 + len) + ny * offset);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Soft drop shadow
  if (!ghost) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.beginPath();
    ctx.arc(2, 3, STONE_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }

  // Granite outer body
  const graniteGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, STONE_RADIUS);
  graniteGrad.addColorStop(0, '#cbd5e1');
  graniteGrad.addColorStop(0.7, '#64748b');
  graniteGrad.addColorStop(1, '#334155');
  ctx.fillStyle = graniteGrad;
  ctx.beginPath();
  ctx.arc(0, 0, STONE_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  // Team striking band
  ctx.strokeStyle = meta.primary;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(0, 0, STONE_RADIUS - 3.6, 0, Math.PI * 2);
  ctx.stroke();

  // Inner cap
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(0, 0, STONE_RADIUS - 6.8, 0, Math.PI * 2);
  ctx.fill();

  // Specular rim sheen
  ctx.strokeStyle = highlight ? '#ffffff' : 'rgba(255,255,255,0.38)';
  ctx.lineWidth = highlight ? 2 : 1;
  ctx.beginPath();
  ctx.arc(0, 0, STONE_RADIUS - 0.8, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating handle
  ctx.save();
  ctx.rotate(angle);
  ctx.fillStyle = meta.handle;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1;
  roundRect(ctx, -3, -8.5, 6, 13, 2.5);
  ctx.fill();
  ctx.stroke();
  // Grip pommel
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(0, 4.2, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Spin direction arc when stone is actively sliding
  if (speed > 25 && !ghost) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (turn > 0) {
      ctx.arc(0, 0, STONE_RADIUS + 4, -0.7, 0.6);
    } else {
      ctx.arc(0, 0, STONE_RADIUS + 4, Math.PI - 0.6, Math.PI + 0.7);
    }
    ctx.stroke();
  }

  // House counting rank badge (#1, #2...)
  if (rank !== null) {
    ctx.fillStyle = meta.primary;
    ctx.beginPath();
    ctx.arc(12, -12, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 9px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(rank), 12, -11.5);
  }

  ctx.restore();
}

function drawSweepTrails(ctx, trails) {
  if (trails.length === 0) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  ctx.clip();

  // Soft polished ribbon
  if (trails.length >= 2) {
    for (let i = 1; i < trails.length; i++) {
      const a = trails[i - 1];
      const b = trails[i];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      if (dist > 45) continue;
      const alpha = Math.max(0, Math.min(0.62, b.life * 0.62));
      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Inner bright core
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  // Diagonal broom scrub hash marks & ice flecks
  for (let i = 0; i < trails.length; i++) {
    const t = trails[i];
    const alpha = Math.max(0, Math.min(0.85, t.life));
    const ux = t.ux ?? 1;
    const uy = t.uy ?? 0;
    const nx = -uy;
    const ny = ux;
    const sway = Math.sin(i * 1.15) * 10;

    ctx.strokeStyle = `rgba(224, 242, 254, ${alpha * 0.85})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(t.x - nx * 13 + ux * 2, t.y - ny * 13 + uy * 2);
    ctx.lineTo(t.x + nx * 13 - ux * 2, t.y + ny * 13 - uy * 2);
    ctx.stroke();

    // Frost crystal flecks
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
    ctx.beginPath();
    ctx.arc(t.x + nx * sway, t.y + ny * sway, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawActiveSweepers(ctx, stone, timeSec, team) {
  if (!stone || !stone.inPlay) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  const ux = speed > 1 ? stone.vx / speed : 1;
  const uy = speed > 1 ? stone.vy / speed : 0;
  const nx = -uy;
  const ny = ux;
  const meta = TEAM_META[team];

  const aheadX = stone.x + ux * (STONE_RADIUS + 18);
  const aheadY = stone.y + uy * (STONE_RADIUS + 18);

  const scrub = Math.sin(timeSec * 28) * 11;

  for (const side of [-1, 1]) {
    const bx = aheadX + nx * (side * 15 + scrub * 0.65);
    const by = aheadY + ny * (side * 15 + scrub * 0.65);

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);

    // Sweeper brush pad with ice-spray highlight
    ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    roundRect(ctx, -12, -4.5, 24, 9, 3);
    ctx.fill();
    ctx.fillStyle = meta.primary;
    roundRect(ctx, -10, -2.5, 20, 5, 2);
    ctx.fill();

    // Carbon/wood broom handle extending outward
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(side * 6, side * 26);
    ctx.stroke();

    // Sweeper gloves/silhouette dot at end of broom
    ctx.fillStyle = meta.primary;
    ctx.beginPath();
    ctx.arc(side * 6, side * 26, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.restore();
  }

  // "SWEEPING!" subtle ice pill above stone
  ctx.save();
  ctx.fillStyle = 'rgba(14, 165, 233, 0.92)';
  roundRect(ctx, stone.x - 42, stone.y - 42, 84, 18, 9);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 10px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SWEEPING!', stone.x, stone.y - 33);
  ctx.restore();
}

function drawImpacts(ctx, impacts) {
  for (const imp of impacts) {
    const progress = 1 - imp.life;
    const r = 10 + progress * 36;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 247, 237, ${imp.life * 0.85})`;
    ctx.lineWidth = 3 * imp.life;
    ctx.beginPath();
    ctx.arc(imp.x, imp.y, r, 0, Math.PI * 2);
    ctx.stroke();

    for (const p of imp.sparks) {
      ctx.fillStyle = `rgba(253, 224, 71, ${imp.life})`;
      ctx.beginPath();
      ctx.arc(imp.x + p.vx * progress, imp.y + p.vy * progress, 2.4 * imp.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawAimGuide(ctx, state) {
  if (state.match.phase !== 'AIM') return;
  const { aimAngle, aimSpeed, aimTurn, stones, match } = state;

  // Draw stone resting in the hack
  drawStone(ctx, SHEET.hackX, SHEET.centerY, match.currentTurn, aimTurn > 0 ? -0.45 : 0.45, {
    highlight: true,
  });

  // Straight initial tangent line
  ctx.save();
  ctx.setLineDash([5, 7]);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(SHEET.hackX, SHEET.centerY);
  ctx.lineTo(
    SHEET.hackX + Math.cos(aimAngle) * 320,
    SHEET.centerY + Math.sin(aimAngle) * 320
  );
  ctx.stroke();
  ctx.restore();

  // Curved predicted path
  const pred = predictTrajectory(aimAngle, aimSpeed, aimTurn, stones, false);
  const pts = pred.points;
  if (pts.length > 1) {
    ctx.save();
    const zone = getWeightZone(aimSpeed);
    const pathColor =
      zone === 'GUARD' ? 'rgba(14, 165, 233, 0.82)' : zone === 'DRAW' ? 'rgba(22, 163, 74, 0.85)' : 'rgba(234, 88, 12, 0.88)';
    ctx.strokeStyle = pathColor;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Target marker or impact ring
  if (pred.hitStone) {
    ctx.save();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pred.hitStone.x, pred.hitStone.y, STONE_RADIUS + 6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pred.endX, pred.endY, STONE_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (!pred.outOfBounds) {
    drawStone(ctx, pred.endX, pred.endY, match.currentTurn, aimTurn > 0 ? -0.45 : 0.45, {
      ghost: true,
    });
    if (!pred.crossedFarHog) {
      ctx.save();
      ctx.fillStyle = 'rgba(220, 38, 38, 0.9)';
      roundRect(ctx, pred.endX - 48, pred.endY - 36, 96, 18, 6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 9px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SHORT OF HOG', pred.endX, pred.endY - 27);
      ctx.restore();
    }
  }
}

function drawTopHud(ctx, state, isMuted) {
  const { match } = state;

  ctx.fillStyle = COLORS.hudBg;
  ctx.fillRect(0, 0, CANVAS_W, HUD_TOP_H);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, HUD_TOP_H);
  ctx.lineTo(CANVAS_W, HUD_TOP_H);
  ctx.stroke();

  // Left brand + End status
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('PEBBLE & GRANITE', 20, 22);

  const endLabel =
    match.currentEnd > match.totalEnds
      ? `EXTRA END ${match.currentEnd}`
      : `END ${match.currentEnd} OF ${match.totalEnds}`;
  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 12px "Trebuchet MS", sans-serif';
  ctx.fillText(endLabel, 20, 44);

  const turnMeta = TEAM_META[match.currentTurn];
  let statusText = `${turnMeta.short} TO THROW`;
  if (match.phase === 'SLIDING') {
    const activeTeam = state.activeStone ? TEAM_META[state.activeStone.team].short : turnMeta.short;
    statusText = state.isAnySweeping ? `${activeTeam} · SWEEPING` : `${activeTeam} · SLIDING`;
  } else if (match.phase === 'AI_THINK') {
    statusText = state.aiIntentLabel ? `GOLD · ${state.aiIntentLabel}` : 'GOLD THINKING...';
  } else if (match.phase === 'END_SUMMARY') {
    statusText = 'END COMPLETE';
  } else if (match.phase === 'MATCH_OVER') {
    statusText = 'FINAL RESULT';
  }
  ctx.fillStyle = turnMeta.light;
  ctx.font = '700 11px "Trebuchet MS", sans-serif';
  ctx.fillText(statusText, 20, 62);

  // Center End-by-End Curling Scoreboard
  const cols = Math.max(match.totalEnds, match.scores[0].length, match.currentEnd);
  const tableX = 278;
  const tableY = 15;
  const teamColW = 68;
  const hamColW = 26;
  const endColW = 32;
  const totColW = 44;
  const pipsColW = 118;
  const tableW = teamColW + hamColW + cols * endColW + totColW + pipsColW;
  const rowH = 24;

  // Table background
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  roundRect(ctx, tableX, tableY, tableW, 52, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
  ctx.stroke();

  // Column headers subtle strip at very top of table
  ctx.font = '700 9px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  for (let e = 0; e < cols; e++) {
    const cx = tableX + teamColW + hamColW + e * endColW + endColW / 2;
    ctx.fillText(e < match.totalEnds ? String(e + 1) : 'EX', cx, tableY - 6);
  }
  ctx.fillText('TOT', tableX + teamColW + hamColW + cols * endColW + totColW / 2, tableY - 6);

  // Row divider
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.beginPath();
  ctx.moveTo(tableX, tableY + rowH + 2);
  ctx.lineTo(tableX + tableW, tableY + rowH + 2);
  ctx.stroke();

  for (let t = 0; t < 2; t++) {
    const meta = TEAM_META[t];
    const ry = tableY + 2 + t * (rowH + 2);
    const isActiveTurn = match.currentTurn === t && (match.phase === 'AIM' || match.phase === 'AI_THINK');

    // Team badge
    ctx.fillStyle = isActiveTurn ? meta.primary : meta.dark;
    roundRect(ctx, tableX + 4, ry + 3, teamColW - 8, rowH - 6, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(meta.short, tableX + teamColW / 2, ry + rowH / 2);

    // Hammer indicator cell
    const hamX = tableX + teamColW + hamColW / 2;
    if (match.hammerTeam === t) {
      drawHammerIcon(ctx, hamX, ry + rowH / 2, 11, '#fbbf24');
    }

    // End score cells
    for (let e = 0; e < cols; e++) {
      const ex = tableX + teamColW + hamColW + e * endColW;
      const isCurrent = e + 1 === match.currentEnd && match.phase !== 'MATCH_OVER';
      if (isCurrent) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.fillRect(ex + 1, ry + 2, endColW - 2, rowH - 4);
      }
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.beginPath();
      ctx.moveTo(ex, tableY + 2);
      ctx.lineTo(ex, tableY + 50);
      ctx.stroke();

      const val = match.scores[t][e];
      if (val !== undefined) {
        ctx.fillStyle = val > 0 ? '#ffffff' : '#64748b';
        ctx.font = val > 0 ? '800 12px "Trebuchet MS", sans-serif' : '600 11px "Trebuchet MS", sans-serif';
        ctx.fillText(String(val), ex + endColW / 2, ry + rowH / 2);
      } else if (isCurrent) {
        ctx.fillStyle = '#38bdf8';
        ctx.font = '700 10px "Trebuchet MS", sans-serif';
        ctx.fillText('•', ex + endColW / 2, ry + rowH / 2);
      }
    }

    // Total column
    const totX = tableX + teamColW + hamColW + cols * endColW;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(totX, ry + 2, totColW, rowH - 4);
    ctx.fillStyle = meta.light;
    ctx.font = '800 15px "Trebuchet MS", sans-serif';
    ctx.fillText(String(match.totals[t]), totX + totColW / 2, ry + rowH / 2);

    // Remaining stones pips
    const left = match.stonesRemaining[t];
    const pipStartX = totX + totColW + 12;
    for (let p = 0; p < STONES_PER_TEAM; p++) {
      const px = pipStartX + p * 13;
      const py = ry + rowH / 2;
      ctx.beginPath();
      ctx.arc(px, py, 4.3, 0, Math.PI * 2);
      if (p < left) {
        ctx.fillStyle = meta.primary;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.fill();
      }
    }
  }

  // Right utility buttons
  const drawPill = (rect, label, active = false) => {
    ctx.fillStyle = active ? '#0284c7' : '#1e293b';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);
  };

  drawPill(UI_RECTS.btnEnds, `${match.totalEnds} ENDS`, false);
  drawPill(UI_RECTS.btnMute, isMuted ? 'SOUND OFF' : 'SOUND ON', !isMuted);
  drawPill(UI_RECTS.btnNew, 'NEW MATCH', false);

  // Hammer legend note beneath right buttons
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  const hammerHolder = TEAM_META[match.hammerTeam].short;
  ctx.fillText(`HAMMER: ${hammerHolder}`, CANVAS_W - 18, 56);
}

function drawBottomHud(ctx, state) {
  ctx.fillStyle = COLORS.hudBg;
  ctx.fillRect(0, HUD_BOTTOM_Y, CANVAS_W, HUD_BOTTOM_H);
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, HUD_BOTTOM_Y);
  ctx.lineTo(CANVAS_W, HUD_BOTTOM_Y);
  ctx.stroke();

  // Turn selector buttons
  const drawTurnBtn = (rect, label, sub, selected) => {
    ctx.fillStyle = selected ? '#0369a1' : '#1e293b';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 6);
    ctx.fill();
    ctx.strokeStyle = selected ? '#38bdf8' : 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + 15);
    ctx.fillStyle = selected ? '#bae6fd' : '#94a3b8';
    ctx.font = '700 10px "Trebuchet MS", sans-serif';
    ctx.fillText(sub, rect.x + rect.w / 2, rect.y + 32);
  };

  drawTurnBtn(UI_RECTS.btnOutTurn, 'OUT-TURN ↺', 'CURLS LEFT [A]', state.aimTurn < 0);
  drawTurnBtn(UI_RECTS.btnInTurn, 'IN-TURN ↻', 'CURLS RIGHT [D]', state.aimTurn > 0);

  // Weight / Power Meter
  const bar = UI_RECTS.weightBar;
  const norm = (state.aimSpeed - PHYSICS.minSpeed) / (PHYSICS.maxSpeed - PHYSICS.minSpeed);
  const clamped = Math.max(0, Math.min(1, norm));
  const zoneLabel = getWeightZone(state.aimSpeed);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '800 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`SHOT WEIGHT: ${zoneLabel}`, bar.x, HUD_BOTTOM_Y + 14);

  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(state.aimSpeed)} px/s`, bar.x + bar.w, HUD_BOTTOM_Y + 14);

  // Zoned meter background
  ctx.save();
  roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 5);
  ctx.clip();
  for (const z of WEIGHT_ZONES) {
    const startT = (z.min - PHYSICS.minSpeed) / (PHYSICS.maxSpeed - PHYSICS.minSpeed);
    const endT = (z.max - PHYSICS.minSpeed) / (PHYSICS.maxSpeed - PHYSICS.minSpeed);
    ctx.fillStyle = z.color;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(bar.x + startT * bar.w, bar.y, (endT - startT) * bar.w, bar.h);
  }
  ctx.globalAlpha = 1;
  // Active fill
  const activeColor = zoneLabel === 'GUARD' ? '#38bdf8' : zoneLabel === 'DRAW' ? '#22c55e' : '#f97316';
  ctx.fillStyle = activeColor;
  ctx.fillRect(bar.x, bar.y, clamped * bar.w, bar.h);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 5);
  ctx.stroke();

  // Zone ticks and labels under bar
  ctx.font = '700 9px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  for (const z of WEIGHT_ZONES) {
    const mid = ((z.min + z.max) * 0.5 - PHYSICS.minSpeed) / (PHYSICS.maxSpeed - PHYSICS.minSpeed);
    ctx.fillStyle = z.label === zoneLabel ? '#ffffff' : '#94a3b8';
    ctx.fillText(z.label, bar.x + mid * bar.w, bar.y + bar.h + 11);
  }

  // Needle marker
  const needleX = bar.x + clamped * bar.w;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(needleX - 2, bar.y - 3, 4, bar.h + 6);

  // Sweep Button
  const swBtn = UI_RECTS.btnSweep;
  const sweepingNow = state.isAnySweeping;
  ctx.fillStyle = sweepingNow ? '#0ea5e9' : '#1e293b';
  roundRect(ctx, swBtn.x, swBtn.y, swBtn.w, swBtn.h, 6);
  ctx.fill();
  ctx.strokeStyle = sweepingNow ? '#e0f2fe' : 'rgba(148, 163, 184, 0.32)';
  ctx.lineWidth = sweepingNow ? 2 : 1;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(sweepingNow ? 'SWEEPING ICE!' : 'SWEEP BROOM', swBtn.x + swBtn.w / 2, swBtn.y + 15);
  ctx.fillStyle = sweepingNow ? '#e0f2fe' : '#94a3b8';
  ctx.font = '700 10px "Trebuchet MS", sans-serif';
  ctx.fillText('HOLD SPACE / CLICK', swBtn.x + swBtn.w / 2, swBtn.y + 32);

  // Live House Count + Controls hint on far right
  const standings = computeHouseStandings(state.stones);
  const countText =
    standings.shotTeam === null
      ? 'HOUSE: NO STONES'
      : `HOUSE: ${TEAM_META[standings.shotTeam].short} SITS ${standings.count}`;
  ctx.fillStyle = standings.shotTeam === null ? '#94a3b8' : TEAM_META[standings.shotTeam].light;
  ctx.font = '800 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(countText, CANVAS_W - 22, HUD_BOTTOM_Y + 24);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 10px "Trebuchet MS", sans-serif';
  ctx.fillText('Aim: Mouse/W·S  Throw: Click/Space  Weight: ←·→', CANVAS_W - 22, HUD_BOTTOM_Y + 46);
}

function drawToast(ctx, toast) {
  if (!toast || toast.life <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, toast.life * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  roundRect(ctx, CANVAS_W / 2 - 170, SHEET.top + 14, 340, 28, 14);
  ctx.fill();
  ctx.strokeStyle = toast.color || '#38bdf8';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(toast.text, CANVAS_W / 2, SHEET.top + 28);
  ctx.restore();
}

function drawScoreboardModal(ctx, state) {
  const { match } = state;
  if (match.phase !== 'END_SUMMARY' && match.phase !== 'MATCH_OVER') return;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 12, 20, 0.66)';
  ctx.fillRect(0, HUD_TOP_H, CANVAS_W, HUD_BOTTOM_Y - HUD_TOP_H);

  const mw = 680;
  const mh = 340;
  const mx = (CANVAS_W - mw) / 2;
  const my = (CANVAS_H - mh) / 2 - 6;

  // Timber & slate modal card
  ctx.fillStyle = '#131d2d';
  roundRect(ctx, mx, my, mw, mh, 12);
  ctx.fill();
  ctx.strokeStyle = '#6b4a33';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  roundRect(ctx, mx + 6, my + 6, mw - 12, mh - 12, 8);
  ctx.stroke();

  // Headline
  let title = '';
  let subtitle = '';
  if (match.phase === 'MATCH_OVER') {
    const winMeta = TEAM_META[match.winner];
    title = `${winMeta.name} WINS ${match.totals[0]} – ${match.totals[1]}!`;
    subtitle = `FJORD HALL CHAMPIONSHIP · ${match.scores[0].length} ENDS PLAYED`;
  } else {
    const res = match.lastEndResult;
    if (res && !res.blank) {
      const winMeta = TEAM_META[res.winner];
      title = `END ${res.end} COMPLETE · ${winMeta.short} SCORES ${res.points}`;
      subtitle = `HAMMER PASSES TO ${TEAM_META[match.hammerTeam].name} FOR END ${match.currentEnd + 1}`;
    } else {
      title = `END ${match.currentEnd} BLANKED (0 – 0)`;
      subtitle = `${TEAM_META[match.hammerTeam].name} RETAINS HAMMER`;
    }
    if (match.currentEnd >= match.totalEnds && match.totals[0] === match.totals[1]) {
      subtitle = `TIED ${match.totals[0]}–${match.totals[1]} · EXTRA END DECIDER NEXT!`;
    }
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 22px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, CANVAS_W / 2, my + 42);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 12px "Trebuchet MS", sans-serif';
  ctx.fillText(subtitle, CANVAS_W / 2, my + 70);

  // Full End-by-End Table
  const cols = Math.max(match.totalEnds, match.scores[0].length);
  const tx = mx + 36;
  const ty = my + 104;
  const nameW = 128;
  const totW = 70;
  const endW = Math.floor((mw - 72 - nameW - totW) / cols);
  const rowH = 44;

  // Header row
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, tx, ty, nameW + cols * endW + totW, 28, 4);
  ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '800 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('RINK / TEAM', tx + 12, ty + 14);
  ctx.textAlign = 'center';
  for (let e = 0; e < cols; e++) {
    ctx.fillText(e < match.totalEnds ? `END ${e + 1}` : 'EX', tx + nameW + e * endW + endW / 2, ty + 14);
  }
  ctx.fillText('TOTAL', tx + nameW + cols * endW + totW / 2, ty + 14);

  for (let t = 0; t < 2; t++) {
    const meta = TEAM_META[t];
    const ry = ty + 32 + t * (rowH + 6);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
    roundRect(ctx, tx, ry, nameW + cols * endW + totW, rowH, 5);
    ctx.fill();

    // Color bar
    ctx.fillStyle = meta.primary;
    roundRect(ctx, tx + 6, ry + 7, 8, rowH - 14, 3);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(meta.name, tx + 22, ry + rowH / 2);

    if (match.hammerTeam === t) {
      drawHammerIcon(ctx, tx + nameW - 16, ry + rowH / 2, 11, '#fbbf24');
    }

    ctx.textAlign = 'center';
    for (let e = 0; e < cols; e++) {
      const cx = tx + nameW + e * endW + endW / 2;
      const val = match.scores[t][e];
      if (val !== undefined) {
        if (val > 0) {
          ctx.fillStyle = meta.dark;
          roundRect(ctx, tx + nameW + e * endW + 4, ry + 7, endW - 8, rowH - 14, 4);
          ctx.fill();
        }
        ctx.fillStyle = val > 0 ? '#ffffff' : '#64748b';
        ctx.font = val > 0 ? '800 16px "Trebuchet MS", sans-serif' : '700 13px "Trebuchet MS", sans-serif';
        ctx.fillText(String(val), cx, ry + rowH / 2);
      } else {
        ctx.fillStyle = '#334155';
        ctx.font = '700 13px "Trebuchet MS", sans-serif';
        ctx.fillText('–', cx, ry + rowH / 2);
      }
    }

    // Total
    const totX = tx + nameW + cols * endW;
    ctx.fillStyle = meta.light;
    ctx.font = '800 20px "Trebuchet MS", sans-serif';
    ctx.fillText(String(match.totals[t]), totX + totW / 2, ry + rowH / 2);
  }

  // Continue / Play Again button
  const btn = UI_RECTS.btnContinue;
  ctx.fillStyle = '#0284c7';
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
  ctx.fill();
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  const btnLabel = match.phase === 'MATCH_OVER' ? 'PLAY NEW MATCH' : `START END ${match.currentEnd + 1}`;
  ctx.fillText(btnLabel, btn.x + btn.w / 2, btn.y + btn.h / 2);

  ctx.restore();
}

export function renderFrame(ctx, staticRink, state, isMuted) {
  ctx.drawImage(staticRink, 0, 0);

  drawSweepTrails(ctx, state.sweepTrails);

  // Determine house counting ranks for badges
  const standings = computeHouseStandings(state.stones);
  const rankMap = new Map();
  if (state.showMeasureRanks || state.match.phase === 'END_SUMMARY' || state.match.phase === 'MATCH_OVER') {
    standings.counting.forEach((entry, idx) => {
      if (idx < standings.count) {
        rankMap.set(entry.stone.id, idx + 1);
      }
    });
  }

  // Draw stones
  for (const s of state.stones) {
    if (!s.inPlay) continue;
    drawStone(ctx, s.x, s.y, s.team, s.angle, {
      rank: rankMap.get(s.id) ?? null,
      highlight: s === state.activeStone,
      speed: Math.hypot(s.vx, s.vy),
      vx: s.vx,
      vy: s.vy,
      turn: s.turn,
    });
  }

  // Draw sweeping brooms ahead of active sliding stone
  if (state.activeStone && state.activeStone.inPlay && state.isAnySweeping) {
    drawActiveSweepers(ctx, state.activeStone, state.timeSec, state.activeStone.team);
  }

  drawAimGuide(ctx, state);
  drawImpacts(ctx, state.impacts);
  drawToast(ctx, state.toast);

  drawTopHud(ctx, state, isMuted);
  drawBottomHud(ctx, state);
  drawScoreboardModal(ctx, state);
}
