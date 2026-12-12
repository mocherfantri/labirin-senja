// All drawing: the dusk board, brick walls, lantern glow, the exit gate,
// shadow guards, the filling map, HUD and the title / end overlays.
import { BOARD, COLORS, LEVELS, PANEL, VIEW } from './config.js';
import { boardGeometry, difficulty, exploredPercent } from './game.js';
import { isMuted } from './audio.js';

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

function drawBackdrop(ctx, game) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, COLORS.skyTop);
  gradient.addColorStop(0.62, '#3c1a45');
  gradient.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Stars and a low dusk sun behind the board frame.
  ctx.fillStyle = 'rgba(255,243,214,0.75)';
  for (let i = 0; i < 70; i++) {
    const x = (i * 173 + 41) % VIEW.width;
    const y = (i * 97 + 13) % 210;
    const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(game.now * 1.4 + i));
    ctx.globalAlpha = twinkle * 0.8;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  const sun = ctx.createRadialGradient(1140, 96, 8, 1140, 96, 150);
  sun.addColorStop(0, 'rgba(255,183,94,0.85)');
  sun.addColorStop(0.35, 'rgba(255,140,90,0.35)');
  sun.addColorStop(1, 'rgba(255,140,90,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(960, 0, 320, 280);

  // Board frame.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  roundRect(ctx, BOARD.x - 12, BOARD.y - 12, BOARD.width + 24, BOARD.height + 24, 18);
  ctx.fillStyle = '#241636';
  ctx.fill();
  ctx.restore();
  roundRect(ctx, BOARD.x - 12, BOARD.y - 12, BOARD.width + 24, BOARD.height + 24, 18);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitleBar(ctx, game) {
  text(ctx, 'LABIRIN SENJA', 28, 34, 34, COLORS.cream, 'left', 900);
  text(ctx, 'Jalan Pulang — kumpulkan kunci emas, capai gerbang keluar', 30, 62, 16, COLORS.muted, 'left', 600);
  const level = game.level;
  text(ctx, `LEVEL ${game.levelIndex + 1}/${LEVELS.length} · ${level.spec.name}`,
    BOARD.x + BOARD.width, 36, 19, COLORS.gold, 'right', 800);
}

function drawMaze(ctx, game) {
  const level = game.level;
  const { tile, originX, originY } = boardGeometry(level);
  const tiles = level.tiles;

  ctx.save();
  if (game.shake > 0) {
    const amount = game.shake * 14;
    ctx.translate((Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount);
  }

  for (let y = 0; y < tiles.height; y++) {
    for (let x = 0; x < tiles.width; x++) {
      const px = originX + x * tile;
      const py = originY + y * tile;
      const seen = level.explored[y * tiles.width + x] === 1;
      if (isWall(level, x, y)) {
        drawWall(ctx, px, py, tile, x, y, seen);
      } else {
        ctx.fillStyle = seen
          ? ((x + y) % 2 === 0 ? COLORS.floorSeenA : COLORS.floorSeenB)
          : ((x + y) % 2 === 0 ? COLORS.floorA : COLORS.floorB);
        ctx.fillRect(px, py, tile + 1, tile + 1);
        if (seen) {
          ctx.fillStyle = 'rgba(255,215,94,0.05)';
          ctx.fillRect(px + 2, py + 2, tile - 4, 3);
        }
      }
    }
  }

  drawHintPath(ctx, game, tile, originX, originY);
  drawDestination(ctx, game, tile, originX, originY);
  drawExitGate(ctx, game, tile, originX, originY);
  drawPickups(ctx, game, tile, originX, originY);
  for (const guard of level.guards) drawGuard(ctx, game, guard, tile, originX, originY);
  drawPlayer(ctx, game, tile, originX, originY);
  drawParticles(ctx, game, tile, originX, originY);
  drawLanternGlow(ctx, game, tile, originX, originY);
  ctx.restore();

  if (game.flashRed > 0) {
    ctx.fillStyle = `rgba(255,60,80,${game.flashRed * 0.45})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function isWall(level, x, y) {
  return level.tiles.solid[y * level.tiles.width + x];
}

// Brick walls with a lit top edge; unexplored walls stay dim silhouettes.
function drawWall(ctx, px, py, tile, x, y, seen) {
  ctx.fillStyle = seen ? COLORS.wall : '#4a3049';
  ctx.fillRect(px, py, tile + 1, tile + 1);
  ctx.fillStyle = seen ? COLORS.wallTop : '#5d4054';
  ctx.fillRect(px, py, tile + 1, Math.max(3, tile * 0.22));
  ctx.fillStyle = seen ? COLORS.wallSide : '#38253c';
  ctx.fillRect(px, py + tile * 0.78, tile + 1, tile * 0.22 + 1);
  if (tile >= 18) {
    ctx.strokeStyle = 'rgba(40,18,12,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, py + tile * 0.5);
    ctx.lineTo(px + tile, py + tile * 0.5);
    const offset = (y % 2 === 0) ? tile * 0.5 : tile * 0.22;
    ctx.moveTo(px + offset, py + tile * 0.22);
    ctx.lineTo(px + offset, py + tile * 0.5);
    ctx.moveTo(px + tile - offset, py + tile * 0.5);
    ctx.lineTo(px + tile - offset, py + tile * 0.78);
    ctx.stroke();
  }
  if ((x * 7 + y * 13) % 11 === 0) {
    ctx.fillStyle = seen ? 'rgba(127,208,138,0.8)' : 'rgba(90,120,100,0.5)';
    ctx.beginPath();
    ctx.arc(px + tile * 0.72, py + tile * 0.16, tile * 0.11, 0, Math.PI * 2);
    ctx.arc(px + tile * 0.86, py + tile * 0.24, tile * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHintPath(ctx, game, tile, originX, originY) {
  const level = game.level;
  if (!level.hintPath || game.now > level.hintUntil) return;
  const fade = Math.min(1, (level.hintUntil - game.now) / 1.2);
  ctx.save();
  ctx.globalAlpha = 0.85 * fade;
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = Math.max(3, tile * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([tile * 0.34, tile * 0.26]);
  ctx.lineDashOffset = -game.now * tile * 1.6;
  ctx.beginPath();
  level.hintPath.forEach((step, i) => {
    const px = originX + (step.x + 0.5) * tile;
    const py = originY + (step.y + 0.5) * tile;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.restore();
}

function drawDestination(ctx, game, tile, originX, originY) {
  const destination = game.level.destination;
  if (!destination) return;
  const px = originX + (destination.x + 0.5) * tile;
  const py = originY + (destination.y + 0.5) * tile;
  const pulse = 1 + Math.sin(game.now * 7) * 0.16;
  ctx.strokeStyle = COLORS.leaf;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(px, py, tile * 0.34 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px - tile * 0.18, py);
  ctx.lineTo(px + tile * 0.18, py);
  ctx.moveTo(px, py - tile * 0.18);
  ctx.lineTo(px, py + tile * 0.18);
  ctx.stroke();
}

// The way out: a glowing gate, chained shut until every key is held.
function drawExitGate(ctx, game, tile, originX, originY) {
  const level = game.level;
  const px = originX + level.exit.x * tile;
  const py = originY + level.exit.y * tile;
  const open = level.gateOpen;
  const pulse = 0.75 + Math.sin(game.now * 4) * 0.25;

  const glow = ctx.createRadialGradient(
    px + tile / 2, py + tile / 2, 2, px + tile / 2, py + tile / 2, tile * 1.7,
  );
  glow.addColorStop(0, open ? `rgba(255,233,163,${0.75 * pulse})` : 'rgba(255,190,90,0.28)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - tile, py - tile, tile * 3, tile * 3);

  ctx.fillStyle = open ? '#fff6cf' : '#a87c52';
  roundRect(ctx, px + tile * 0.04, py - tile * 0.22, tile * 0.92, tile * 1.24, tile * 0.42);
  ctx.fill();
  ctx.strokeStyle = open ? '#ffb84d' : '#6e4f30';
  ctx.lineWidth = Math.max(2, tile * 0.07);
  ctx.stroke();
  ctx.fillStyle = open ? '#ffb84d' : '#5e4630';
  roundRect(ctx, px + tile * 0.18, py - tile * 0.08, tile * 0.64, tile * 1.1, tile * 0.3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,40,18,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px + tile * 0.5, py - tile * 0.08);
  ctx.lineTo(px + tile * 0.5, py + tile * 1.02);
  ctx.stroke();
  if (open) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 5; i++) {
      const sparkX = px + tile * (0.3 + 0.1 * i);
      const sparkY = py + tile * (0.75 - ((game.now * 0.7 + i * 0.23) % 0.6));
      ctx.beginPath();
      ctx.arc(sparkX, sparkY, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#d9d9e6';
    ctx.lineWidth = Math.max(2, tile * 0.09);
    ctx.beginPath();
    ctx.moveTo(px + tile * 0.16, py + tile * 0.34);
    ctx.lineTo(px + tile * 0.84, py + tile * 0.62);
    ctx.moveTo(px + tile * 0.84, py + tile * 0.34);
    ctx.lineTo(px + tile * 0.16, py + tile * 0.62);
    ctx.stroke();
    drawKeyhole(ctx, px + tile / 2, py + tile * 0.48, tile * 0.16);
  }
  text(ctx, open ? 'KELUAR!' : 'GERBANG', px + tile / 2, py - tile * 0.16,
    Math.max(11, tile * 0.42), open ? COLORS.gate : COLORS.muted, 'center', 900);
}

function drawKeyhole(ctx, x, y, size) {
  ctx.fillStyle = '#ffd75e';
  ctx.beginPath();
  ctx.arc(x, y - size * 0.25, size * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - size * 0.34, y);
  ctx.lineTo(x + size * 0.34, y);
  ctx.lineTo(x + size * 0.2, y + size * 0.9);
  ctx.lineTo(x - size * 0.2, y + size * 0.9);
  ctx.closePath();
  ctx.fill();
}

function drawPickups(ctx, game, tile, originX, originY) {
  const level = game.level;
  for (const bean of level.beans) {
    if (bean.taken) continue;
    const px = originX + (bean.x + 0.5) * tile;
    const py = originY + (bean.y + 0.5) * tile;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(0.6);
    ctx.fillStyle = '#a86a3f';
    ctx.beginPath();
    ctx.ellipse(0, 0, tile * 0.17, tile * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6e3f22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -tile * 0.2);
    ctx.quadraticCurveTo(tile * 0.1, 0, 0, tile * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  for (const key of level.keys) {
    if (key.taken) continue;
    const px = originX + (key.x + 0.5) * tile;
    const py = originY + (key.y + 0.5) * tile + Math.sin(game.now * 3.4 + key.bob) * tile * 0.07;
    const glow = ctx.createRadialGradient(px, py, 2, px, py, tile * 0.85);
    glow.addColorStop(0, 'rgba(255,215,94,0.65)');
    glow.addColorStop(1, 'rgba(255,215,94,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px - tile, py - tile, tile * 2, tile * 2);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.5 + Math.sin(game.now * 2.2 + key.bob) * 0.14);
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = Math.max(3, tile * 0.13);
    ctx.beginPath();
    ctx.arc(-tile * 0.18, 0, tile * 0.19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tile * 0.42, 0);
    ctx.moveTo(tile * 0.3, 0);
    ctx.lineTo(tile * 0.3, tile * 0.18);
    ctx.moveTo(tile * 0.42, 0);
    ctx.lineTo(tile * 0.42, tile * 0.24);
    ctx.stroke();
    ctx.restore();
  }

  if (level.heart && !level.heart.taken) {
    const px = originX + (level.heart.x + 0.5) * tile;
    const py = originY + (level.heart.y + 0.5) * tile;
    drawHeart(ctx, px, py, tile * (0.34 + Math.sin(game.now * 5) * 0.03), '#ff5d6c');
  }
}

function drawHeart(ctx, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.85);
  ctx.bezierCurveTo(x - size * 1.25, y, x - size * 0.72, y - size * 0.95, x, y - size * 0.3);
  ctx.bezierCurveTo(x + size * 0.72, y - size * 0.95, x + size * 1.25, y, x, y + size * 0.85);
  ctx.fill();
}

// Shadow guards: hooded silhouettes with ember eyes; "!" when they chase.
function drawGuard(ctx, game, guard, tile, originX, originY) {
  const px = originX + guard.x * tile;
  const py = originY + guard.y * tile + Math.sin(guard.phase) * tile * 0.045;
  const size = tile * 0.42;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(px, py + size * 0.95, size * 0.72, size * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createLinearGradient(px, py - size, px, py + size);
  body.addColorStop(0, '#2c2145');
  body.addColorStop(1, '#120b24');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(px - size * 0.78, py + size);
  ctx.quadraticCurveTo(px - size * 0.85, py - size * 0.55, px, py - size * 1.05);
  ctx.quadraticCurveTo(px + size * 0.85, py - size * 0.55, px + size * 0.78, py + size);
  for (let i = 0; i < 4; i++) {
    const waveX = px + size * 0.78 - (i + 0.5) * size * 0.39;
    ctx.quadraticCurveTo(waveX, py + size * (0.78 + Math.sin(guard.phase + i) * 0.12),
      waveX - size * 0.195, py + size);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,120,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const eyeGlow = 0.55 + guard.alert * 0.45;
  ctx.fillStyle = `rgba(255,${Math.round(120 - guard.alert * 60)},70,${eyeGlow})`;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(px + side * size * 0.3, py - size * 0.34, size * 0.11, size * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (guard.alert > 0.65) {
    text(ctx, '!', px, py - size * 1.45, Math.max(16, tile * 0.62), COLORS.danger, 'center', 900);
  }
}

// The lantern-bearer: warm cloak, bobbing walk, lantern in hand.
function drawPlayer(ctx, game, tile, originX, originY) {
  const player = game.level.player;
  const px = originX + player.x * tile;
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * tile * 0.07 : 0;
  const py = originY + player.y * tile - bob;
  const size = tile * 0.4;
  if (player.invulnerable > 0 && Math.floor(game.now * 14) % 2 === 0) {
    ctx.globalAlpha = 0.35;
  }
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(px, originY + player.y * tile + size * 0.95, size * 0.7, size * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak
  const cloak = ctx.createLinearGradient(px, py - size, px, py + size);
  cloak.addColorStop(0, '#e8734a');
  cloak.addColorStop(1, '#b23c2e');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(px - size * 0.72, py + size);
  ctx.quadraticCurveTo(px - size * 0.8, py - size * 0.3, px - size * 0.34, py - size * 0.78);
  ctx.lineTo(px + size * 0.34, py - size * 0.78);
  ctx.quadraticCurveTo(px + size * 0.8, py - size * 0.3, px + size * 0.72, py + size);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,25,15,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Head with a woven hat.
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(px, py - size * 0.72, size * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9a94e';
  ctx.beginPath();
  ctx.ellipse(px, py - size * 1.02, size * 0.78, size * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b9822e';
  ctx.beginPath();
  ctx.ellipse(px, py - size * 1.12, size * 0.42, size * 0.24, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#33231a';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(px + side * size * 0.16 + player.facing * size * 0.05, py - size * 0.7, size * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lantern, swinging as you walk.
  const swing = player.moving ? Math.sin(player.walkPhase) * size * 0.16 : Math.sin(game.now * 2) * size * 0.05;
  const lanternX = px + player.facing * size * 0.92 + swing;
  const lanternY = py + size * 0.18;
  ctx.strokeStyle = '#5e4630';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px + player.facing * size * 0.55, py - size * 0.1);
  ctx.lineTo(lanternX, lanternY - size * 0.34);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a3';
  roundRect(ctx, lanternX - size * 0.24, lanternY - size * 0.3, size * 0.48, size * 0.62, size * 0.14);
  ctx.fill();
  ctx.strokeStyle = '#8a5a2c';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ff9d3c';
  ctx.beginPath();
  ctx.ellipse(lanternX, lanternY + size * 0.02, size * 0.11, size * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawLanternGlow(ctx, game, tile, originX, originY) {
  const player = game.level.player;
  const px = originX + player.x * tile;
  const py = originY + player.y * tile;
  const radius = tile * 3.1;
  const glow = ctx.createRadialGradient(px, py, tile * 0.4, px, py, radius);
  glow.addColorStop(0, 'rgba(255,205,110,0.20)');
  glow.addColorStop(0.55, 'rgba(255,170,80,0.08)');
  glow.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);

  // Vignette darkens the far corners so the lantern feels real.
  const dark = ctx.createRadialGradient(px, py, radius * 0.75, px, py, radius * 2.6);
  dark.addColorStop(0, 'rgba(10,6,24,0)');
  dark.addColorStop(1, 'rgba(10,6,24,0.38)');
  ctx.fillStyle = dark;
  ctx.fillRect(BOARD.x - 12, BOARD.y - 12, BOARD.width + 24, BOARD.height + 24);
}

function drawParticles(ctx, game, tile, originX, originY) {
  const level = game.level;
  for (const particle of level.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(originX + particle.x * tile, originY + particle.y * tile,
      Math.max(1.6, particle.size * tile), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const floater of level.floaters) {
    ctx.globalAlpha = Math.min(1, floater.life);
    text(ctx, floater.text, originX + floater.x * tile, originY + floater.y * tile,
      Math.max(14, tile * 0.52), floater.color, 'center', 900);
  }
  ctx.globalAlpha = 1;
}

// Right panel: score, clock, steps, keys, hearts — and the filling map.
function drawPanel(ctx, game) {
  const level = game.level;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 18);
  ctx.fillStyle = 'rgba(29,20,51,0.94)';
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  const left = PANEL.x + 22;
  const right = PANEL.x + PANEL.width - 22;
  let y = PANEL.y + 40;
  text(ctx, 'PETA LABIRIN', left, y, 20, COLORS.cream, 'left', 900);
  text(ctx, `${exploredPercent(game)}%`, right, y, 20, COLORS.gold, 'right', 900);
  y += 14;
  drawMinimap(ctx, game, left, y, PANEL.width - 44, 206);
  y += 206 + 30;

  const rows = [
    ['SKOR', String(game.score), COLORS.gold],
    ['WAKTU', formatTime(level.secondsLeft), level.secondsLeft < 20 ? COLORS.danger : COLORS.cream],
    ['LANGKAH', String(level.steps), COLORS.cream],
    ['BIJI KOPI', `${level.beansTaken}/${level.beans.length}`, COLORS.cream],
    ['KUNCI EMAS', `${level.keysHeld}/${level.keys.length}`, level.gateOpen ? COLORS.leaf : COLORS.gold],
    ['TERJELAJAH', `${exploredPercent(game)}%`, COLORS.cream],
  ];
  for (const [label, value, color] of rows) {
    text(ctx, label, left, y, 16, COLORS.muted, 'left', 700);
    text(ctx, value, right, y, 21, color, 'right', 900);
    y += 30;
  }

  // Hearts and the gate status line.
  y += 4;
  for (let i = 0; i < 3; i++) {
    drawHeart(ctx, left + 16 + i * 38, y, 13, i < level.player.hearts ? '#ff5d6c' : '#4a3a63');
  }
  text(ctx, level.gateOpen ? 'GERBANG TERBUKA!' : 'Gerbang terkunci',
    right, y, 16, level.gateOpen ? COLORS.leaf : COLORS.muted, 'right', 800);
  y += 36;

  // Clock bar: the lantern oil draining.
  const total = level.spec.seconds * difficulty(game).timeScale;
  const fraction = Math.max(0, Math.min(1, level.secondsLeft / total));
  roundRect(ctx, left, y, PANEL.width - 44, 12, 6);
  ctx.fillStyle = '#33224f';
  ctx.fill();
  roundRect(ctx, left, y, (PANEL.width - 44) * fraction, 12, 6);
  ctx.fillStyle = fraction < 0.18 ? COLORS.danger : COLORS.gold;
  ctx.fill();
  y += 38;

  const controls = [
    'WASD / Panah — berjalan',
    'Klik / sentuh — jalan ke titik',
    'SHIFT / SPASI — lari cepat',
    'H — petunjuk (-300)   P — jeda',
    `R — ulang   M — suara ${isMuted() ? 'mati' : 'hidup'}`,
  ];
  for (const line of controls) {
    text(ctx, line, left, y, 15, COLORS.muted, 'left', 600);
    y += 24;
  }
}

// The map fills in tile by tile wherever the lantern has been;
// the exit and keys appear once explored.
function drawMinimap(ctx, game, x, y, width, height) {
  const level = game.level;
  const tiles = level.tiles;
  const cell = Math.min(width / tiles.width, height / tiles.height);
  const mapWidth = cell * tiles.width;
  const mapHeight = cell * tiles.height;
  const originX = x + (width - mapWidth) / 2;
  const originY = y + (height - mapHeight) / 2;

  roundRect(ctx, x - 4, y - 4, width + 8, height + 8, 10);
  ctx.fillStyle = '#140d26';
  ctx.fill();
  ctx.strokeStyle = '#4a3570';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  for (let ty = 0; ty < tiles.height; ty++) {
    for (let tx = 0; tx < tiles.width; tx++) {
      if (!level.explored[ty * tiles.width + tx]) continue;
      ctx.fillStyle = tiles.solid[ty * tiles.width + tx] ? '#7a4a38' : '#6b5296';
      ctx.fillRect(originX + tx * cell, originY + ty * cell, cell + 0.6, cell + 0.6);
    }
  }

  const dot = (tileX, tileY, color, radius) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(originX + (tileX + 0.5) * cell, originY + (tileY + 0.5) * cell, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  if (level.explored[level.exit.y * tiles.width + level.exit.x]) {
    dot(level.exit.x, level.exit.y, level.gateOpen ? '#aef2b0' : '#ffd75e', Math.max(4, cell * 0.62));
    text(ctx, 'KELUAR', originX + (level.exit.x + 0.5) * cell,
      originY + level.exit.y * cell - 9, 11, COLORS.gate, 'center', 900);
  }
  for (const key of level.keys) {
    if (!key.taken && level.explored[key.y * tiles.width + key.x]) {
      dot(key.x, key.y, '#ffd75e', Math.max(3, cell * 0.42));
    }
  }
  for (const guard of level.guards) {
    const gx = Math.floor(guard.x);
    const gy = Math.floor(guard.y);
    if (level.explored[gy * tiles.width + gx]) dot(gx, gy, '#ff5d6c', Math.max(3, cell * 0.4));
  }
  // Player: white ring so it reads at a glance.
  const px = originX + level.player.x * cell;
  const py = originY + level.player.y * cell;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, Math.max(4.5, cell * 0.55), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e8734a';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawMessage(ctx, game) {
  if (!game.message || game.now > game.messageUntil) return;
  const fade = Math.min(1, (game.messageUntil - game.now) / 0.6);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.font = `800 21px ${FONT}`;
  const width = ctx.measureText(game.message).width + 44;
  const x = BOARD.x + (BOARD.width - width) / 2;
  const y = BOARD.y + BOARD.height - 44;
  roundRect(ctx, x, y, width, 40, 20);
  ctx.fillStyle = 'rgba(20,12,38,0.88)';
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, game.message, BOARD.x + BOARD.width / 2, y + 21, 21, COLORS.cream, 'center', 800);
  ctx.restore();
}

function overlayCard(ctx, title, lines, accent = COLORS.gold) {
  ctx.fillStyle = 'rgba(12,7,26,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const width = 640;
  const height = 150 + lines.length * 36;
  const x = (VIEW.width - width) / 2 - 90;
  const y = (VIEW.height - height) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 34;
  roundRect(ctx, x, y, width, height, 24);
  ctx.fillStyle = 'rgba(33,21,58,0.97)';
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, width, height, 24);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  text(ctx, title, x + width / 2, y + 58, 42, COLORS.cream, 'center', 900);
  lines.forEach((line, i) => {
    const isButton = line.startsWith('▶');
    text(ctx, line, x + width / 2, y + 118 + i * 36,
      isButton ? 24 : 19, isButton ? COLORS.gold : COLORS.muted, 'center', isButton ? 900 : 600);
  });
}

function drawOverlays(ctx, game) {
  if (game.mode === 'title') {
    overlayCard(ctx, 'LABIRIN SENJA', [
      'Senja turun di kampung kopi. Lenteramu satu-satunya cahaya.',
      'Kumpulkan kunci emas, hindari penjaga bayangan,',
      'dan capai gerbang keluar sebelum waktu habis.',
      `Tingkat:  ◀ ${difficulty(game).label} ▶   (tombol 1 / 2 / 3)`,
      game.bestScore > 0 ? `Skor terbaik: ${game.bestScore}` : '5 level labirin menantimu pulang.',
      '▶  KLIK atau tekan ENTER untuk mulai',
    ]);
  } else if (game.mode === 'paused') {
    overlayCard(ctx, 'JEDA', [
      'Lentera beristirahat sejenak.',
      '▶  Tekan P atau klik untuk lanjut',
    ]);
  } else if (game.mode === 'levelClear') {
    overlayCard(ctx, 'GERBANG TERLEWATI!', [
      `${game.level.spec.name} selesai dalam ${formatTime(game.level.elapsed)} · ${game.level.steps} langkah`,
      `Bonus waktu +${game.lastTimeBonus || 0} · Skor ${game.score}`,
      `Berikutnya: ${LEVELS[game.levelIndex + 1].name}`,
      '▶  ENTER / klik untuk level berikutnya',
    ], COLORS.leaf);
  } else if (game.mode === 'gameOver') {
    overlayCard(ctx, 'LENTERA PADAM', [
      game.overReason || 'Perjalanan pulang terhenti.',
      `Sampai level ${game.levelIndex + 1} · Skor ${game.score} · Terbaik ${game.bestScore}`,
      '▶  ENTER / klik untuk mencoba lagi',
    ], COLORS.danger);
  } else if (game.mode === 'victory') {
    overlayCard(ctx, 'SAMPAI RUMAH!', [
      'Fajar menyambut di ujung labirin. Kamu pulang!',
      `Skor akhir ${game.score} · ${game.totalSteps} langkah · ${formatTime(game.totalTime)}`,
      `Skor terbaik ${game.bestScore}`,
      '▶  ENTER / klik untuk bermain lagi',
    ], COLORS.leaf);
  }
}

export function render(ctx, game) {
  drawBackdrop(ctx, game);
  drawTitleBar(ctx, game);
  drawMaze(ctx, game);
  drawPanel(ctx, game);
  drawMessage(ctx, game);
  drawOverlays(ctx, game);
}
