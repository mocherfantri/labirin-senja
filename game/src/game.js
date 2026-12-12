// Labirin Senja — game state and rules.
//
// You are the lantern-bearer of a dusk village: find every golden key in
// the labyrinth, slip past the shadow guards, and reach the glowing exit
// gate before the light runs out. Coffee beans are score; the map on the
// right fills in wherever your lantern has been.
import { BOARD, DIFFICULTIES, LEVELS, PLAYER, SCORE } from './config.js';
import { distanceField, farthestTiles, findPath, generateMaze, isSolid } from './maze.js';
import { makeRandom, shuffle } from './random.js';
import { sfx } from './audio.js';

export function createGame(seed) {
  const game = {
    seed,
    mode: 'title', // title | playing | paused | levelClear | gameOver | victory
    difficultyIndex: 1,
    levelIndex: 0,
    score: 0,
    bestScore: Number(localStorage.getItem('labirin-senja-best') || 0),
    totalSteps: 0,
    totalTime: 0,
    message: '',
    messageUntil: 0,
    shake: 0,
    flashRed: 0,
    now: 0,
    level: null,
  };
  loadLevel(game, 0);
  return game;
}

export function difficulty(game) {
  return DIFFICULTIES[game.difficultyIndex];
}

// Board geometry for the current level: tile size and pixel origin.
export function boardGeometry(level) {
  const tile = Math.floor(Math.min(
    BOARD.width / level.tiles.width,
    BOARD.height / level.tiles.height,
  ));
  return {
    tile,
    originX: BOARD.x + Math.floor((BOARD.width - tile * level.tiles.width) / 2),
    originY: BOARD.y + Math.floor((BOARD.height - tile * level.tiles.height) / 2),
  };
}

export function loadLevel(game, levelIndex) {
  const spec = LEVELS[levelIndex];
  const random = makeRandom(game.seed + levelIndex * 7919);
  const maze = generateMaze(spec.cols, spec.rows, random);
  const tiles = maze.tiles;
  const start = { x: 1, y: 1 };
  const far = farthestTiles(tiles, start.x, start.y, spec.keys + 6, random);
  const exit = far[0];
  const keyTiles = far.slice(1, 1 + spec.keys);

  const floors = [];
  for (let y = 1; y < tiles.height; y += 2) {
    for (let x = 1; x < tiles.width; x += 2) {
      if (!(x === start.x && y === start.y) && !(x === exit.x && y === exit.y)) {
        floors.push({ x, y });
      }
    }
  }
  const scattered = shuffle(floors, random);
  const beanTiles = scattered.slice(0, spec.beans);
  const guardCount = Math.max(0, spec.guards + difficulty(game).extraGuards);
  const guardTiles = far.slice(1 + spec.keys, 1 + spec.keys + guardCount);
  const heartTile = scattered[spec.beans + 2] || null;

  game.levelIndex = levelIndex;
  game.level = {
    spec,
    tiles,
    start,
    exit,
    keys: keyTiles.map((t) => ({ x: t.x, y: t.y, taken: false, bob: random() * 6 })),
    keysHeld: 0,
    beans: beanTiles.map((t) => ({ x: t.x, y: t.y, taken: false })),
    beansTaken: 0,
    heart: heartTile ? { x: heartTile.x, y: heartTile.y, taken: false } : null,
    guards: guardTiles.map((t, i) => ({
      x: t.x + 0.5, y: t.y + 0.5, homeX: t.x, homeY: t.y,
      path: [], pathIndex: 0, repathIn: i * 0.3, phase: random() * 6,
      alert: 0,
    })),
    player: {
      x: start.x + 0.5, y: start.y + 0.5,
      facing: 1, moving: false, walkPhase: 0,
      hearts: PLAYER.hearts, invulnerable: 0,
      dashIn: 0, dashCooldown: 0, stepSoundIn: 0, bumpCooldown: 0,
    },
    explored: new Uint8Array(tiles.width * tiles.height),
    exploredCount: 0,
    floorCount: tiles.solid.filter((s) => !s).length,
    secondsLeft: Math.round(spec.seconds * difficulty(game).timeScale),
    elapsed: 0,
    steps: 0,
    lastTileX: start.x,
    lastTileY: start.y,
    destination: null,
    destinationPath: [],
    hintPath: null,
    hintUntil: 0,
    hintsUsed: 0,
    combo: 0,
    particles: [],
    floaters: [],
    gateOpen: false,
    warnedLockedAt: -9,
  };
  revealAround(game);
  return game.level;
}

export function startRun(game) {
  game.score = 0;
  game.totalSteps = 0;
  game.totalTime = 0;
  loadLevel(game, 0);
  game.mode = 'playing';
  say(game, 'Cari kunci emas, lalu capai gerbang bercahaya!');
}

export function say(game, text, seconds = 3.2) {
  game.message = text;
  game.messageUntil = game.now + seconds;
}

function revealAround(game) {
  const level = game.level;
  const px = Math.floor(level.player.x);
  const py = Math.floor(level.player.y);
  const radius = Math.ceil(PLAYER.sightTiles);
  for (let y = py - radius; y <= py + radius; y++) {
    for (let x = px - radius; x <= px + radius; x++) {
      if (x < 0 || y < 0 || x >= level.tiles.width || y >= level.tiles.height) continue;
      if (Math.hypot(x + 0.5 - level.player.x, y + 0.5 - level.player.y) > PLAYER.sightTiles) continue;
      const index = y * level.tiles.width + x;
      if (!level.explored[index]) {
        level.explored[index] = 1;
        if (!level.tiles.solid[index]) level.exploredCount++;
      }
    }
  }
}

export function exploredPercent(game) {
  const level = game.level;
  return Math.min(100, Math.round((level.exploredCount / level.floorCount) * 100));
}

// Circle-versus-tile collision, resolved one axis at a time so the
// player slides along walls instead of sticking to them.
function moveWithCollision(level, body, dx, dy, radius) {
  const collides = (x, y) => {
    const minX = Math.floor(x - radius);
    const maxX = Math.floor(x + radius);
    const minY = Math.floor(y - radius);
    const maxY = Math.floor(y + radius);
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        if (!isSolid(level.tiles, tx, ty)) continue;
        const nearX = Math.max(tx, Math.min(x, tx + 1));
        const nearY = Math.max(ty, Math.min(y, ty + 1));
        if (Math.hypot(x - nearX, y - nearY) < radius) return true;
      }
    }
    return false;
  };
  let hitWall = false;
  if (!collides(body.x + dx, body.y)) body.x += dx;
  else if (dx !== 0) hitWall = true;
  if (!collides(body.x, body.y + dy)) body.y += dy;
  else if (dy !== 0) hitWall = true;
  return hitWall;
}

function spawnParticles(level, x, y, color, count = 14, speed = 2.2) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = (0.4 + Math.random() * 0.6) * speed;
    level.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 0.6,
      life: 0.55 + Math.random() * 0.4,
      maxLife: 0.95,
      color,
      size: 0.05 + Math.random() * 0.07,
    });
  }
}

function addFloater(level, x, y, text, color = '#ffd75e') {
  level.floaters.push({ x, y, text, color, life: 1.1 });
}

export function setDestination(game, tileX, tileY) {
  const level = game.level;
  if (isSolid(level.tiles, tileX, tileY)) return false;
  const path = findPath(
    level.tiles,
    Math.floor(level.player.x), Math.floor(level.player.y),
    tileX, tileY,
  );
  if (!path || path.length < 2) return false;
  level.destination = { x: tileX, y: tileY };
  level.destinationPath = path.slice(1);
  return true;
}

export function useHint(game) {
  const level = game.level;
  const target = level.gateOpen
    ? level.exit
    : (level.keys.find((k) => !k.taken) || level.exit);
  const path = findPath(
    level.tiles,
    Math.floor(level.player.x), Math.floor(level.player.y),
    target.x, target.y,
  );
  if (!path) return;
  level.hintPath = path;
  level.hintUntil = game.now + 4;
  level.hintsUsed++;
  game.score = Math.max(0, game.score - SCORE.hintCost);
  say(game, level.gateOpen ? 'Jejak cahaya menuju gerbang keluar.' : 'Jejak cahaya menuju kunci emas.');
  sfx.hint();
}

function collectAt(game) {
  const level = game.level;
  const player = level.player;
  const tileX = Math.floor(player.x);
  const tileY = Math.floor(player.y);

  for (const bean of level.beans) {
    if (!bean.taken && bean.x === tileX && bean.y === tileY) {
      bean.taken = true;
      level.beansTaken++;
      level.combo++;
      game.score += SCORE.bean;
      spawnParticles(level, bean.x + 0.5, bean.y + 0.5, '#c98a5e', 8, 1.6);
      addFloater(level, bean.x + 0.5, bean.y + 0.2, `+${SCORE.bean}`);
      sfx.bean(level.combo);
    }
  }
  for (const key of level.keys) {
    if (!key.taken && key.x === tileX && key.y === tileY) {
      key.taken = true;
      level.keysHeld++;
      game.score += SCORE.key;
      spawnParticles(level, key.x + 0.5, key.y + 0.5, '#ffd75e', 22, 2.6);
      addFloater(level, key.x + 0.5, key.y + 0.1, 'KUNCI EMAS!', '#ffd75e');
      sfx.key();
      if (level.keysHeld >= level.keys.length) {
        level.gateOpen = true;
        say(game, 'Semua kunci terkumpul — gerbang keluar terbuka!');
        spawnParticles(level, level.exit.x + 0.5, level.exit.y + 0.5, '#ffe9a3', 30, 3);
        sfx.unlock();
      } else {
        say(game, `Kunci ${level.keysHeld} dari ${level.keys.length}. Terus cari!`);
      }
    }
  }
  if (level.heart && !level.heart.taken &&
      level.heart.x === tileX && level.heart.y === tileY) {
    level.heart.taken = true;
    player.hearts = Math.min(PLAYER.hearts, player.hearts + 1);
    game.score += SCORE.heart;
    addFloater(level, tileX + 0.5, tileY + 0.1, '+NYAWA', '#ff8fa0');
    spawnParticles(level, tileX + 0.5, tileY + 0.5, '#ff8fa0', 16, 2);
    sfx.heart();
  }

  if (tileX === level.exit.x && tileY === level.exit.y) {
    if (level.gateOpen) {
      clearLevel(game);
    } else if (game.now - level.warnedLockedAt > 2.5) {
      level.warnedLockedAt = game.now;
      say(game, `Gerbang terkunci! Butuh ${level.keys.length - level.keysHeld} kunci lagi.`);
      sfx.locked();
    }
  }
}

function clearLevel(game) {
  const level = game.level;
  const timeBonus = Math.floor(level.secondsLeft) * SCORE.secondLeft;
  game.score += SCORE.levelClear + timeBonus;
  game.totalSteps += level.steps;
  game.totalTime += level.elapsed;
  spawnParticles(level, level.exit.x + 0.5, level.exit.y + 0.5, '#ffe9a3', 46, 3.6);
  spawnParticles(level, level.player.x, level.player.y, '#7fd08a', 30, 3);
  sfx.win();
  if (game.levelIndex >= LEVELS.length - 1) {
    game.mode = 'victory';
    saveBest(game);
  } else {
    game.mode = 'levelClear';
    game.lastTimeBonus = timeBonus;
  }
}

function saveBest(game) {
  if (game.score > game.bestScore) {
    game.bestScore = game.score;
    localStorage.setItem('labirin-senja-best', String(game.score));
  }
}

export function nextLevel(game) {
  loadLevel(game, game.levelIndex + 1);
  game.mode = 'playing';
  say(game, `Level ${game.levelIndex + 1}: ${game.level.spec.name}`);
}

function hurtPlayer(game, guard) {
  const level = game.level;
  const player = level.player;
  if (player.invulnerable > 0) return;
  player.hearts--;
  player.invulnerable = PLAYER.invulnerableSeconds;
  level.combo = 0;
  game.score = Math.max(0, game.score - SCORE.hurtPenalty);
  game.shake = 0.35;
  game.flashRed = 0.4;
  const awayX = player.x - guard.x;
  const awayY = player.y - guard.y;
  const length = Math.hypot(awayX, awayY) || 1;
  moveWithCollision(level, player, (awayX / length) * 0.9, (awayY / length) * 0.9, PLAYER.radius);
  spawnParticles(level, player.x, player.y, '#ff5d6c', 18, 2.6);
  sfx.hurt();
  if (player.hearts <= 0) {
    game.mode = 'gameOver';
    game.overReason = 'Penjaga bayangan memadamkan lenteramu.';
    saveBest(game);
    sfx.lose();
  } else {
    say(game, `Kena penjaga! Sisa nyawa ${player.hearts}.`);
  }
}

function updateGuards(game, dt) {
  const level = game.level;
  const player = level.player;
  const speed = difficulty(game).guardSpeed;
  const playerTileX = Math.floor(player.x);
  const playerTileY = Math.floor(player.y);
  const distToPlayer = distanceField(level.tiles, playerTileX, playerTileY);

  for (const guard of level.guards) {
    guard.phase += dt * 5;
    guard.repathIn -= dt;
    const guardTileX = Math.floor(guard.x);
    const guardTileY = Math.floor(guard.y);
    const walkingDistance = distToPlayer[guardTileY * level.tiles.width + guardTileX];
    const seesPlayer = walkingDistance >= 0 && walkingDistance <= 9;
    guard.alert = Math.max(0, Math.min(1, guard.alert + (seesPlayer ? dt * 2.4 : -dt * 0.8)));

    if (guard.repathIn <= 0) {
      guard.repathIn = 0.45;
      // Chase when close; otherwise drift toward a far corner of the maze.
      const target = seesPlayer
        ? { x: playerTileX, y: playerTileY }
        : { x: guard.homeX, y: guard.homeY };
      const path = findPath(level.tiles, guardTileX, guardTileY, target.x, target.y);
      guard.path = path ? path.slice(1) : [];
      guard.pathIndex = 0;
      if (!seesPlayer && guard.path.length === 0) {
        guard.homeX = 1 + Math.floor(Math.random() * level.spec.cols) * 2;
        guard.homeY = 1 + Math.floor(Math.random() * level.spec.rows) * 2;
      }
    }

    const waypoint = guard.path[guard.pathIndex];
    if (waypoint) {
      const targetX = waypoint.x + 0.5;
      const targetY = waypoint.y + 0.5;
      const dx = targetX - guard.x;
      const dy = targetY - guard.y;
      const distance = Math.hypot(dx, dy);
      const step = speed * (0.72 + guard.alert * 0.38) * dt;
      if (distance < Math.max(step, 0.04)) {
        guard.x = targetX;
        guard.y = targetY;
        guard.pathIndex++;
      } else {
        guard.x += (dx / distance) * step;
        guard.y += (dy / distance) * step;
      }
    }

    if (Math.hypot(guard.x - player.x, guard.y - player.y) < 0.52) {
      hurtPlayer(game, guard);
    }
  }
}

export function updateGame(game, dt, input) {
  game.now += dt;
  game.shake = Math.max(0, game.shake - dt);
  game.flashRed = Math.max(0, game.flashRed - dt);
  const level = game.level;

  for (const particle of level.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 2.4 * dt;
  }
  level.particles = level.particles.filter((p) => p.life > 0);
  for (const floater of level.floaters) {
    floater.life -= dt;
    floater.y -= dt * 0.55;
  }
  level.floaters = level.floaters.filter((f) => f.life > 0);

  if (game.mode !== 'playing') return;

  level.elapsed += dt;
  level.secondsLeft -= dt;
  if (level.secondsLeft <= 0) {
    level.secondsLeft = 0;
    game.mode = 'gameOver';
    game.overReason = 'Lentera padam — waktu habis di tengah labirin.';
    saveBest(game);
    sfx.lose();
    return;
  }

  const player = level.player;
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.bumpCooldown = Math.max(0, player.bumpCooldown - dt);

  const steering = input.direction();
  let dx = steering.dx;
  let dy = steering.dy;
  if (dx !== 0 || dy !== 0) {
    level.destination = null;
    level.destinationPath = [];
  } else if (level.destinationPath.length > 0) {
    const waypoint = level.destinationPath[0];
    const toX = waypoint.x + 0.5 - player.x;
    const toY = waypoint.y + 0.5 - player.y;
    const distance = Math.hypot(toX, toY);
    if (distance < Math.max(0.09, PLAYER.speed * dt * 0.75)) {
      level.destinationPath.shift();
      if (level.destinationPath.length === 0) level.destination = null;
    } else {
      dx = toX / distance;
      dy = toY / distance;
    }
  }

  player.moving = dx !== 0 || dy !== 0;
  if (player.moving) {
    if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
    player.walkPhase += dt * 11;
    let speed = PLAYER.speed;
    if (input.dashHeld() && player.dashCooldown <= 0 && player.dashIn <= 0) {
      player.dashIn = PLAYER.dashSeconds;
      player.dashCooldown = PLAYER.dashCooldown;
      sfx.dash();
      spawnParticles(level, player.x, player.y + 0.2, '#ffd75e', 8, 1.2);
    }
    if (player.dashIn > 0) {
      player.dashIn -= dt;
      speed = PLAYER.dashSpeed;
    }
    const hitWall = moveWithCollision(
      level, player, dx * speed * dt, dy * speed * dt, PLAYER.radius,
    );
    if (hitWall && player.bumpCooldown <= 0 && (steering.dx !== 0 || steering.dy !== 0)) {
      player.bumpCooldown = 0.35;
      sfx.bump();
    }
    player.stepSoundIn -= dt;
    if (player.stepSoundIn <= 0) {
      player.stepSoundIn = 0.24;
      sfx.step();
    }
  }

  const tileX = Math.floor(player.x);
  const tileY = Math.floor(player.y);
  if (tileX !== level.lastTileX || tileY !== level.lastTileY) {
    level.steps++;
    level.lastTileX = tileX;
    level.lastTileY = tileY;
  }
  revealAround(game);
  collectAt(game);
  if (game.mode === 'playing') updateGuards(game, dt);
}
