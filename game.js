'use strict';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = 800;
const H = 600;

// ── Input ─────────────────────────────────────────────────────────────────────
const keys = {};
const justPressed = {};

window.addEventListener('keydown', e => {
  justPressed[e.code] = !keys[e.code];
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function pressed(code) {
  const val = justPressed[code];
  justPressed[code] = false;
  return val;
}

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap = (v, max) => ((v % max) + max) % max;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rand = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));

// ── Skins de la nave ────────────────────────────────────────────────────────────
const SKINS = [
  {
    id: 'clasica', nombre: 'CLÁSICA', color: '#fff', fill: null,
    flame: '#ff8200', bullet: '#fff', particle: [255, 255, 255],
    verts: [[20, 0], [-12, -9], [-7, 0], [-12, 9]]
  },
  {
    id: 'neon', nombre: 'NEÓN', color: '#ff2fb3', fill: 'rgba(255,47,179,0.12)',
    flame: '#00d5ff', bullet: '#ff2fb3', particle: [255, 47, 179],
    verts: [[20, 0], [-14, -11], [-6, 0], [-14, 11]]
  },
  {
    id: 'dorada', nombre: 'DORADA', color: '#ffd75e', fill: 'rgba(255,215,94,0.15)',
    flame: '#ff5e1a', bullet: '#ffd75e', particle: [255, 215, 94],
    verts: [[20, 0], [-13, -10], [-9, -3], [-9, 3], [-13, 10]]
  },
  {
    id: 'espectral', nombre: 'ESPECTRAL', color: '#5eff8a', fill: 'rgba(94,255,138,0.10)',
    flame: '#b6ff5e', bullet: '#5eff8a', particle: [94, 255, 138],
    verts: [[20, 0], [-11, -7], [-5, 0], [-11, 7]]
  },
<<<<<<< HEAD
  {
    id: 'morada', nombre: 'MORADA', color: '#8a2be2', fill: 'rgba(138,43,226,0.12)',
    flame: '#c77dff', bullet: '#8a2be2', particle: [138, 43, 226],
    radius: 24, verts: [[40, 0], [-24, -18], [-14, 0], [-24, 18]]
  },
=======
  { id: 'morada',   nombre: 'MORADA',   color: '#a855f7',   fill: 'rgba(168,85,247,0.15)',
    flame: '#c084fc', bullet: '#a855f7', particle: [168, 85, 247],
    verts: [[40, 0], [-24, -18], [-14, 0], [-24, 18]], radius: 24 },
>>>>>>> 754e7b2d718a0885cadf3a14e41c1ce33ea4f34d
];

const SKIN_KEY = 'asteroids-skin';

function loadSkin() {
  try {
    const idx = SKINS.findIndex(s => s.id === localStorage.getItem(SKIN_KEY));
    return idx >= 0 ? idx : 0;
  } catch { return 0; }
}

function saveSkin() {
  try { localStorage.setItem(SKIN_KEY, SKINS[currentSkin].id); } catch { /* sin persistencia */ }
}

let currentSkin = loadSkin();

// ── Bullet ────────────────────────────────────────────────────────────────────
class Bullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    const SPEED = 520;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
    this.ttl = 1.1;
    this.radius = 2;
    this.dead = false;
    this.color = SKINS[currentSkin].bullet;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Asteroid ──────────────────────────────────────────────────────────────────
const RADII = [0, 16, 30, 50];   // por tamaño 1, 2, 3
const SPEEDS = [0, 85, 55, 32];   // velocidad base por tamaño
const POINTS = [0, 100, 50, 20];  // puntos por tamaño

function puntosMult() {
  return SKINS[currentSkin].id === 'morada' ? 2 : 1;
}

// ── Estrella fugaz ─────────────────────────────────────────────────────
const STAR_SPAWN = 12;          // s entre apariciones (rango +8 s)
const STAR_TTL = 5;           // s visible antes de desaparecer
const STAR_FADE = 1.5;         // s finales de desvanecido
const STAR_SPEED = [210, 300];  // px/s, ~4-5× un asteroide tamaño 2 (55)
const STAR_POINTS = 150;

// ── Power-up: Velocidad ────────────────────────────────────────────────
const POWERUP_SPAWN = 15;  // s entre apariciones (rango +10 s)
const POWERUP_TTL = 8;   // s que permanece en pantalla si no se recoge
const SPEED_BOOST = 5;   // s de duración del efecto al recogerlo
const SPEED_MULT = 1.8; // multiplicador de empuje mientras dura
const TRIPLE_SHOT = 5;   // s de duración del disparo triple al recogerlo
const TRIPLE_SPREAD = 0.21; // rad (~12°) entre la bala central y las laterales

// ── Power-up: Escudo ───────────────────────────────────────────────────────
const SHIELD_HITS = 3;   // impactos que aguanta antes de romperse
const SHIELD_RADIUS = 28;  // px desde el centro de la nave (nave=12, nariz=20)
const SHIELD_COLOR = '#6aff8a';

class Asteroid {
  constructor(x, y, size = 3, opts = {}) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.radius = RADII[size];
    this.dead = false;

    // Estrella fugaz: rápida y con tiempo de vida limitado
    this.isStar = !!opts.star;
    this.ttl = this.isStar ? STAR_TTL : Infinity;

    const angle = opts.angle ?? rand(0, Math.PI * 2);
    const speed = opts.speed ?? (SPEEDS[size] + rand(-15, 15));
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    // Polígono irregular
    const n = randInt(8, 13);
    this.verts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt) {
    if (this.isStar) {
      this.ttl -= dt;
      if (this.ttl <= 0) { this.dead = true; return; } // desaparece sin puntos ni explosión
    }
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split() {
    if (this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, this.size - 1),
      new Asteroid(this.x, this.y, this.size - 1),
    ];
  }

  draw() {
    if (this.isStar) {
      const alpha = Math.min(1, Math.max(0, this.ttl / STAR_FADE));
      const mag = Math.hypot(this.vx, this.vy) || 1;
      const ux = this.vx / mag, uy = this.vy / mag;
      ctx.lineWidth = 1.5;
      // Estela tras la dirección de movimiento (se omite si cruza un borde)
      for (let i = 1; i <= 3; i++) {
        const x1 = this.x - ux * (i - 1) * 16, y1 = this.y - uy * (i - 1) * 16;
        const x2 = this.x - ux * i * 16, y2 = this.y - uy * i * 16;
        if (x1 < 0 || x1 > W || y1 < 0 || y1 > H || x2 < 0 || x2 > W || y2 < 0 || y2 > H) continue;
        ctx.strokeStyle = `rgba(255,215,94,${(alpha * (0.55 - i * 0.12)).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rot);
      ctx.strokeStyle = '#ffd75e';
    } else {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rot);
      ctx.strokeStyle = '#fff';
    }
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(this.verts[0][0], this.verts[0][1]);
    for (let i = 1; i < this.verts.length; i++)
      ctx.lineTo(this.verts[i][0], this.verts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

// ── PowerUp: Velocidad / Escudo ────────────────────────────────────────────────
class PowerUp {
  constructor(x, y, type = 'speed') {
    this.x = x;
    this.y = y;
    this.type = type; // 'speed' | 'triple' | 'shield'
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 60);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.radius = 16;
    this.ttl = POWERUP_TTL;
    this.t = 0; // tiempo de vida, para la animación
    this.dead = false;
  }

  update(dt) {
    this.t += dt;
    this.ttl -= dt;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    const pulse = 1 + Math.sin(this.t * 5) * 0.12;
    const color = this.type === 'shield' ? SHIELD_COLOR
      : this.type === 'triple' ? '#f0f' : '#0ff';
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.t * 1.5);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -14 * pulse);
    ctx.lineTo(11 * pulse, 0);
    ctx.lineTo(0, 14 * pulse);
    ctx.lineTo(-11 * pulse, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = color;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(this.type === 'shield' ? 'E' : this.type === 'triple' ? 'T' : 'V', this.x, this.y + 4);
  }
}

// ── Ship ──────────────────────────────────────────────────────────────────────
class Ship {
  constructor() { this.reset(); }

  reset() {
    this.x = W / 2;
    this.y = H / 2;
    this.angle = -Math.PI / 2;
    this.vx = 0;
    this.vy = 0;
    this.radius = SKINS[currentSkin].radius ?? 12;
    this.thrusting = false;
    this.invincible = 3;
    this.shootCooldown = 0;
    this.speedBoost = 0;
    this.tripleShot = 0;
    this.shield = 0;   // cargas restantes; 0 = sin escudo
    this.shieldFlash = 0;   // s de destello tras bloquear un impacto
    this.shieldPulse = 0;   // fase de la animación del anillo
    this.dead = false;
  }

  update(dt) {
    if (this.dead) return;
    if (this.invincible > 0) this.invincible -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.speedBoost > 0) this.speedBoost = Math.max(0, this.speedBoost - dt);
    if (this.tripleShot > 0) this.tripleShot = Math.max(0, this.tripleShot - dt);
    if (this.shieldFlash > 0) this.shieldFlash = Math.max(0, this.shieldFlash - dt);
    if (this.shield > 0) this.shieldPulse += dt;

    const boosted = this.speedBoost > 0;
    const ROT = 3.5;   // rad/s
    const THRUST = boosted ? 260 * SPEED_MULT : 260;  // px/s²
    const DRAG = boosted ? 0.994 : 0.987;           // menos fricción = más inercia

    if (keys['ArrowLeft']) this.angle -= ROT * dt;
    if (keys['ArrowRight']) this.angle += ROT * dt;

    this.thrusting = !!keys['ArrowUp'];
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot() {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = SKINS[currentSkin].verts[0][0] + 1;
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    if (this.tripleShot > 0) {
      return [
        new Bullet(ox, oy, this.angle - TRIPLE_SPREAD),
        new Bullet(ox, oy, this.angle),
        new Bullet(ox, oy, this.angle + TRIPLE_SPREAD),
      ];
    }
    return [new Bullet(ox, oy, this.angle)];
  }

  draw() {
    if (this.dead) return;
    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    const skin = SKINS[currentSkin];

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.strokeStyle = this.tripleShot > 0 ? '#f0f'
      : (this.speedBoost > 0 ? '#0ff' : skin.color);
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';

    // Silueta según la skin activa (nariz en x=20, igual que el origen de las balas)
    ctx.beginPath();
    ctx.moveTo(skin.verts[0][0], skin.verts[0][1]);
    for (let i = 1; i < skin.verts.length; i++)
      ctx.lineTo(skin.verts[i][0], skin.verts[i][1]);
    ctx.closePath();
    if (skin.fill) { ctx.fillStyle = skin.fill; ctx.fill(); }
    ctx.stroke();

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35) {
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - rand(6, 14), 0);
      ctx.lineTo(-8, 4);
      ctx.strokeStyle = skin.flame;
      ctx.stroke();
    }

    ctx.restore();

    // Anillo del escudo (centrado en la nave, sin rotar con ella)
    if (this.shield > 0) {
      const flash = this.shieldFlash > 0;
      const pulse = 1 + Math.sin(this.shieldPulse * 5) * 0.06;
      ctx.save();
      ctx.fillStyle = flash ? 'rgba(160,255,190,0.16)' : 'rgba(106,255,138,0.07)';
      ctx.strokeStyle = flash ? '#cfffd9' : SHIELD_COLOR;
      ctx.lineWidth = flash ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(this.x, this.y, SHIELD_RADIUS * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
class Particle {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl = this.life;
    this.dead = false;
    this.color = SKINS[currentSkin].particle;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    const alpha = this.ttl / this.life;
    const [r, g, b] = this.color;
    ctx.strokeStyle = `rgba(${r},${g},${b},${alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

// ── Estado del juego ──────────────────────────────────────────────────────────
let ship, bullets, asteroids, particles, powerUps, shootingStars;
let score, lives, level;
let state;      // 'playing' | 'dead' | 'gameover'
let deadTimer;
let powerUpTimer;
let starTimer;

function spawnAsteroids(count) {
  const SAFE_DIST = 130;
  for (let i = 0; i < count; i++) {
    let x, y;
    do {
      x = rand(0, W);
      y = rand(0, H);
    } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
    asteroids.push(new Asteroid(x, y, 3));
  }
}

function spawnPowerUp() {
  const SAFE_DIST = 140;
  let x, y;
  do {
    x = rand(0, W);
    y = rand(0, H);
  } while (Math.hypot(x - ship.x, y - ship.y) < SAFE_DIST);
  const type = ['speed', 'triple', 'shield'][Math.floor(Math.random() * 3)];
  powerUps.push(new PowerUp(x, y, type));
}

function spawnShootingStar() {
  if (shootingStars.length > 0) return; // máximo una activa
  const SAFE_DIST = 180;
  let x, y, tx, ty;
  for (let attempt = 0; attempt < 20; attempt++) {
    switch (randInt(0, 3)) {
      case 0: x = rand(0, W); y = 0; tx = rand(W * 0.25, W * 0.75); ty = rand(H * 0.4, H); break;
      case 1: x = rand(0, W); y = H; tx = rand(W * 0.25, W * 0.75); ty = rand(0, H * 0.6); break;
      case 2: x = 0; y = rand(0, H); tx = rand(W * 0.4, W); ty = rand(0, H); break;
      default: x = W; y = rand(0, H); tx = rand(0, W * 0.6); ty = rand(0, H); break;
    }
    if (Math.hypot(x - ship.x, y - ship.y) >= SAFE_DIST) break;
  }
  const angle = Math.atan2(ty - y, tx - x);
  const speed = rand(STAR_SPEED[0], STAR_SPEED[1]);
  shootingStars.push(new Asteroid(x, y, 2, { star: true, angle, speed }));
}

function initGame() {
  ship = new Ship();
  bullets = [];
  asteroids = [];
  particles = [];
  powerUps = [];
  powerUpTimer = rand(POWERUP_SPAWN, POWERUP_SPAWN + 10);
  shootingStars = [];
  starTimer = rand(STAR_SPAWN, STAR_SPAWN + 8);
  score = 0;
  lives = 3;
  level = 1;
  state = 'playing';
  spawnAsteroids(4);
}

function nextLevel() {
  level++;
  bullets = [];
  particles = [];
  powerUps = [];
  powerUpTimer = rand(POWERUP_SPAWN, POWERUP_SPAWN + 10);
  shootingStars = [];
  starTimer = rand(STAR_SPAWN, STAR_SPAWN + 8);
  ship.reset();
  spawnAsteroids(3 + level);
}

function explode(x, y, count = 8) {
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
}

// El escudo absorbe un impacto: consume 1 carga y destruye el objeto en el
// punto de contacto con el anillo. Sin puntos ni división (defensa, no disparo).
function shieldBlock(obj) {
  if (ship.shield <= 0) return false;
  ship.shield--;
  ship.shieldFlash = 0.18;
  const dx = obj.x - ship.x, dy = obj.y - ship.y;
  const mag = Math.hypot(dx, dy) || 1;
  explode(ship.x + (dx / mag) * SHIELD_RADIUS, ship.y + (dy / mag) * SHIELD_RADIUS, 8);
  if (ship.shield === 0) explode(ship.x, ship.y, 6); // el anillo se rompe
  obj.dead = true;
  return true;
}

function killShip() {
  explode(ship.x, ship.y, 14);
  ship.dead = true;
  lives--;
  if (lives <= 0) {
    state = 'gameover';
  } else {
    state = 'dead';
    deadTimer = 2;
  }
}

// ── Update ────────────────────────────────────────────────────────────────────
function update(dt) {
  // Cambiar skin (funciona en cualquier estado, sin pausar)
  if (pressed('KeyC')) {
    currentSkin = (currentSkin + 1) % SKINS.length;
    saveSkin();
  }

  if (state === 'gameover') {
    if (pressed('Space')) initGame();
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    return;
  }

  if (state === 'dead') {
    deadTimer -= dt;
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    asteroids.forEach(a => a.update(dt));
    shootingStars.forEach(a => a.update(dt));
    shootingStars = shootingStars.filter(a => !a.dead);
    if (deadTimer <= 0) { state = 'playing'; ship.reset(); }
    return;
  }

  // Disparar
  if (pressed('Space')) {
    bullets.push(...ship.tryShoot());
  }

  // Power-up: aparición periódica
  powerUpTimer -= dt;
  if (powerUpTimer <= 0) {
    spawnPowerUp();
    powerUpTimer = rand(POWERUP_SPAWN, POWERUP_SPAWN + 10);
  }

  // Estrella fugaz: aparición periódica
  starTimer -= dt;
  if (starTimer <= 0) {
    spawnShootingStar();
    starTimer = rand(STAR_SPAWN, STAR_SPAWN + 8);
  }

  ship.update(dt);
  bullets.forEach(b => b.update(dt));
  asteroids.forEach(a => a.update(dt));
  particles.forEach(p => p.update(dt));
  powerUps.forEach(p => p.update(dt));
  shootingStars.forEach(a => a.update(dt));

  bullets = bullets.filter(b => !b.dead);
  particles = particles.filter(p => !p.dead);
  powerUps = powerUps.filter(p => !p.dead);
  shootingStars = shootingStars.filter(a => !a.dead);

  // Nave vs power-up: Velocidad / Disparo triple / Escudo
  for (const p of powerUps) {
    if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
      p.dead = true;
      if (p.type === 'shield') {
        ship.shield = SHIELD_HITS;
        ship.shieldFlash = 0.18;
      } else if (p.type === 'triple') {
        ship.tripleShot = TRIPLE_SHOT;
      } else {
        ship.speedBoost = SPEED_BOOST;
      }
      score += 50 * (SKINS[currentSkin].id === 'morada' ? 2 : 1);
      explode(p.x, p.y, 6);
    }
  }
  powerUps = powerUps.filter(p => !p.dead);

  // Bala vs asteroide
  const newAsteroids = [];
  for (const b of bullets) {
    for (const a of asteroids) {
      if (!a.dead && !b.dead && dist(b, a) < a.radius) {
        b.dead = true;
        a.dead = true;
        score += POINTS[a.size] * (SKINS[currentSkin].id === 'morada' ? 2 : 1);
        explode(a.x, a.y, a.size * 5);
        newAsteroids.push(...a.split());
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead).concat(newAsteroids);
  bullets = bullets.filter(b => !b.dead);

  // Bala vs estrella fugaz: explota sin dividirse, sin asteroides nuevos
  for (const b of bullets) {
    for (const s of shootingStars) {
      if (!s.dead && !b.dead && dist(b, s) < s.radius) {
        b.dead = true;
        s.dead = true;
        score += STAR_POINTS * (SKINS[currentSkin].id === 'morada' ? 2 : 1);
        explode(s.x, s.y, 10);
      }
    }
  }
  shootingStars = shootingStars.filter(s => !s.dead);
  bullets = bullets.filter(b => !b.dead);

  // Nave vs asteroide: el escudo intercepta en su anillo antes que el casco
  if (!ship.dead && ship.invincible <= 0) {
    for (const a of asteroids) {
      if (a.dead) continue;
      if (ship.shield > 0 && dist(ship, a) < SHIELD_RADIUS + a.radius * 0.82) {
        shieldBlock(a);
      } else if (dist(ship, a) < ship.radius + a.radius * 0.82) {
        killShip();
        break;
      }
    }
  }

  // Nave vs estrella fugaz
  if (!ship.dead && ship.invincible <= 0) {
    for (const s of shootingStars) {
      if (s.dead) continue;
      if (ship.shield > 0 && dist(ship, s) < SHIELD_RADIUS + s.radius * 0.82) {
        shieldBlock(s);
      } else if (dist(ship, s) < ship.radius + s.radius * 0.82) {
        killShip();
        break;
      }
    }
  }

  // Retirar lo destruido por el escudo antes del chequeo de nivel
  asteroids = asteroids.filter(a => !a.dead);
  shootingStars = shootingStars.filter(s => !s.dead);

  // Nivel completado
  if (asteroids.length === 0) nextLevel();
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function drawLifeIcon(x, y) {
  const skin = SKINS[currentSkin];
  const S = 0.45; // escala de la silueta de la nave al tamaño del icono
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.strokeStyle = skin.color;
  ctx.lineWidth = 1.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(skin.verts[0][0] * S, skin.verts[0][1] * S);
  for (let i = 1; i < skin.verts.length; i++)
    ctx.lineTo(skin.verts[i][0] * S, skin.verts[i][1] * S);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawHUD() {
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';

  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${score}`, 14, 26);

  ctx.textAlign = 'center';
  ctx.fillText(`NIVEL ${level}`, W / 2, 26);

  for (let i = 0; i < lives; i++)
    drawLifeIcon(W - 16 - i * 22, 18);

  // Tiempo restante del efecto Velocidad
  if (ship.speedBoost > 0) {
    ctx.fillStyle = '#0ff';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`VELOCIDAD ${Math.ceil(ship.speedBoost)}s`, W / 2, 48);

    const BAR_W = 80;
    ctx.strokeStyle = 'rgba(0,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(W / 2 - BAR_W / 2, 54, BAR_W, 5);
    ctx.fillRect(W / 2 - BAR_W / 2, 54, BAR_W * (ship.speedBoost / SPEED_BOOST), 5);
  }

  // Tiempo restante del efecto Disparo triple (offset fijo apilado)
  if (ship.tripleShot > 0) {
    const y = 70;
    ctx.fillStyle = '#f0f';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`DISPARO TRIPLE ${Math.ceil(ship.tripleShot)}s`, W / 2, y);

    const BAR_W = 80;
    ctx.strokeStyle = 'rgba(255,0,255,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(W / 2 - BAR_W / 2, y + 6, BAR_W, 5);
    ctx.fillRect(W / 2 - BAR_W / 2, y + 6, BAR_W * (ship.tripleShot / TRIPLE_SHOT), 5);
  }

  // Cargas restantes del Escudo (offset fijo apilado)
  if (ship.shield > 0) {
    const y = 92;
    ctx.fillStyle = SHIELD_COLOR;
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ESCUDO', W / 2, y);
    for (let i = 0; i < SHIELD_HITS; i++) {
      const cx = W / 2 - 18 + i * 18;
      ctx.beginPath();
      ctx.arc(cx, y + 10, 5, 0, Math.PI * 2);
      if (i < ship.shield) {
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(106,255,138,0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  // Skin activa (C para cambiar)
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`NAVE: ${SKINS[currentSkin].nombre} [C]`, 14, H - 12);
}

function drawOverlay(title, sub) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 46px monospace';
  ctx.fillText(title, W / 2, H / 2 - 18);
  ctx.font = '18px monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText(sub, W / 2, H / 2 + 22);
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  particles.forEach(p => p.draw());
  shootingStars.forEach(a => a.draw());
  asteroids.forEach(a => a.draw());
  bullets.forEach(b => b.draw());
  powerUps.forEach(p => p.draw());
  ship.draw();

  drawHUD();

  if (state === 'gameover')
    drawOverlay('GAME OVER', `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`);
}

// ── Loop principal ────────────────────────────────────────────────────────────
let lastTime = null;

function loop(ts) {
  const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

initGame();
requestAnimationFrame(loop);
