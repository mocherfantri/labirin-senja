// Labirin Senja — boot, the frame loop, and ?shot= presets for screenshots.
//   ?shot=cover  mid-run: map half filled, keys in hand, guard nearby
//   ?shot=play   level 1 just started
//   ?shot=chase  a deeper level, hint trail lit, guard alerted
//   ?shot=win    the victory card over the final labyrinth
//   ?seed=N      grow a specific labyrinth
import { VIEW } from './config.js';
import { createGame, loadLevel, nextLevel, setDestination, startRun, updateGame, useHint, boardGeometry } from './game.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { ensureAudio, toggleMute } from './audio.js';
import { findPath } from './maze.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261212);
const game = createGame(seed);

function announce() {
  const level = game.level;
  status.textContent =
    `Level ${game.levelIndex + 1}, kunci ${level.keysHeld} dari ${level.keys.length}, ` +
    `skor ${game.score}, waktu ${Math.ceil(level.secondsLeft)} detik.`;
}

function primaryAction() {
  ensureAudio();
  if (game.mode === 'title' || game.mode === 'gameOver' || game.mode === 'victory') {
    startRun(game);
  } else if (game.mode === 'levelClear') {
    nextLevel(game);
  } else if (game.mode === 'paused') {
    game.mode = 'playing';
  }
  announce();
}

const input = createInput(canvas, VIEW, {
  onKey(key) {
    if (key === 'enter' || (key === ' ' && game.mode !== 'playing')) {
      primaryAction();
    } else if (key === '1' || key === '2' || key === '3') {
      if (game.mode === 'title') {
        game.difficultyIndex = Number(key) - 1;
        loadLevel(game, 0);
      }
    } else if (key === 'arrowleft' || key === 'arrowright') {
      if (game.mode === 'title') {
        const delta = key === 'arrowright' ? 1 : -1;
        game.difficultyIndex = (game.difficultyIndex + delta + 3) % 3;
        loadLevel(game, 0);
      }
    } else if (key === 'p' || key === 'escape') {
      if (game.mode === 'playing') game.mode = 'paused';
      else if (game.mode === 'paused') game.mode = 'playing';
    } else if (key === 'r') {
      ensureAudio();
      startRun(game);
    } else if (key === 'h') {
      if (game.mode === 'playing') useHint(game);
    } else if (key === 'm') {
      ensureAudio();
      toggleMute();
    }
    announce();
  },
  onPointer(point) {
    ensureAudio();
    if (game.mode !== 'playing') {
      primaryAction();
      return;
    }
    const { tile, originX, originY } = boardGeometry(game.level);
    const tileX = Math.floor((point.x - originX) / tile);
    const tileY = Math.floor((point.y - originY) / tile);
    setDestination(game, tileX, tileY);
  },
  onPointerDrag(point) {
    if (game.mode !== 'playing') return;
    const { tile, originX, originY } = boardGeometry(game.level);
    const tileX = Math.floor((point.x - originX) / tile);
    const tileY = Math.floor((point.y - originY) / tile);
    setDestination(game, tileX, tileY);
  },
});

// Walk the player along a real path so a screenshot shows a map that
// genuinely filled in, beans genuinely collected, steps genuinely counted.
function stageWalk(targetTile, maxSteps = 2400) {
  const level = game.level;
  const path = findPath(
    level.tiles,
    Math.floor(level.player.x), Math.floor(level.player.y),
    targetTile.x, targetTile.y,
  );
  if (!path) return;
  const idle = { direction: () => ({ dx: 0, dy: 0 }), dashHeld: () => false };
  setDestination(game, targetTile.x, targetTile.y);
  for (let i = 0; i < maxSteps && game.mode === 'playing'; i++) {
    // Staging only: guards cannot interrupt the walk to the photo spot.
    level.player.invulnerable = 5;
    level.secondsLeft = Math.max(level.secondsLeft, 60);
    updateGame(game, 1 / 30, idle);
    if (!game.level.destination) break;
  }
}

function stageShot(name) {
  if (name === 'play') {
    startRun(game);
    const key = game.level.keys[0];
    stageWalk({ x: Math.floor((1 + key.x) / 2) | 1, y: 1 }, 90);
  } else if (name === 'cover') {
    startRun(game);
    loadLevel(game, 1);
    game.mode = 'playing';
    game.score = 1450;
    const firstKey = game.level.keys[0];
    stageWalk(firstKey);
    const secondKey = game.level.keys.find((k) => !k.taken);
    if (secondKey) stageWalk(secondKey, 700);
    game.level.secondsLeft = 74;
    game.message = 'Kunci terkumpul — gerbang keluar terbuka!';
    game.messageUntil = game.now + 30;
  } else if (name === 'chase') {
    startRun(game);
    loadLevel(game, 2);
    game.mode = 'playing';
    game.score = 2680;
    const key = game.level.keys[0];
    stageWalk(key);
    useHint(game);
    game.score += 300; // the staged hint is on the house
    game.level.hintUntil = game.now + 30;
    game.level.secondsLeft = 96;
    // Bring a guard into view, alerted, for the chase read.
    const guard = game.level.guards[0];
    if (guard) {
      guard.x = game.level.player.x + 2.2;
      guard.y = game.level.player.y;
      guard.alert = 1;
    }
    game.message = 'Penjaga bayangan mengejarmu — lari!';
    game.messageUntil = game.now + 30;
  } else if (name === 'win') {
    startRun(game);
    loadLevel(game, 4);
    game.mode = 'playing';
    const key = game.level.keys[0];
    stageWalk(key);
    game.score = 9840;
    game.totalSteps = 612;
    game.totalTime = 486;
    game.bestScore = Math.max(game.bestScore, game.score);
    game.level.keys.forEach((k) => { k.taken = true; });
    game.level.keysHeld = game.level.keys.length;
    game.level.gateOpen = true;
    game.message = '';
    game.mode = 'victory';
  }
  game.level.player.invulnerable = 0;
  game.level.player.hearts = 3;
  announce();
}

const shot = params.get('shot');
if (shot) stageShot(shot);

// A small handle for automated playtests: read state, start, steer.
window.LABIRIN_SENJA = {
  game,
  start: () => { ensureAudio(); startRun(game); },
  destination: (x, y) => setDestination(game, x, y),
  hint: () => useHint(game),
};

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  updateGame(game, dt, input);
  render(ctx, game);
  requestAnimationFrame(frame);
}
render(ctx, game);
requestAnimationFrame(frame);
