"use strict";
// Desenha os níveis e deixa experimentá-los. As contas do salto são as mesmas de player.gd.
const TILE = 16;
const picture = path => { const image = new Image(); image.src = path; return image; };
const THINGS = Object.fromEntries(["walker", "flyer", "coin", "flag", "spikes", "heart"].map(n => [n, picture(`../common/assets/sprites/${n}.png`)]));
const WORLDS = {}, HEROES = {};
const world = name => WORLDS[name] ??= Object.fromEntries(["tiles", "sky", "hills_far", "hills_near"].map(n => [n, picture(`../extras/theme/${name}/assets/sprites/${n}.png`)]));
const hero = name => HEROES[name] ??= picture(`../extras/hero/${name}/assets/sprites/player.png`);
const ready = image => image instanceof HTMLImageElement ? image.complete && image.naturalWidth > 0 : Boolean(image);

function sprite(g, image, frame, x, y, { flip = false, down = false, width = TILE, alpha = 1 } = {}) {
  if (!ready(image)) return;
  g.save();
  g.globalAlpha = alpha;
  g.translate(Math.round(x), Math.round(y));
  g.scale(flip ? -1 : 1, down ? -1 : 1);
  g.drawImage(image, frame * width, 0, width, image.height, -width / 2, down ? 0 : -image.height, width, image.height);
  g.restore();
}
/** O fundo preenche left..left+width, e os montes andam mais devagar do que a câmara. */
function background(g, theme, left, width, camera, top = 0) {
  const w = world(theme);
  if (ready(w.sky)) {
    if (top > 0) g.drawImage(w.sky, 0, 0, 1, 1, left, 0, width, top);
    g.drawImage(w.sky, left, top);
    for (let x = 320; x < width; x += 190) g.drawImage(w.sky, 0, 0, 190, 180, left + x, top, 190, 180); // sem repetir o sol nem a lua
  }
  for (const [name, speed] of [["hills_far", 0.2], ["hills_near", 0.45]]) {
    if (!ready(w[name])) continue;
    const from = left - (camera * speed % 320 + 320) % 320;
    for (let x = from; x < left + width; x += 320) g.drawImage(w[name], Math.round(x), top);
  }
}
function terrain(g, theme, map) {
  const { tiles } = world(theme);
  if (!ready(tiles)) return;
  const { ground, decoration } = Levels.cells(map);
  for (const [x, y, column, row] of [...decoration, ...ground]) g.drawImage(tiles, column * TILE, row * TILE, TILE, TILE, x * TILE, y * TILE, TILE, TILE);
}
/** Uma letra do mapa como imagem. */
function thing(g, key, x, y, clock, heroImage) {
  const cx = x * TILE + 8, bottom = (y + 1) * TILE;
  if (key === "o") sprite(g, THINGS.coin, Math.floor(clock * 7) % 4, cx, bottom);
  if (key === "^") sprite(g, THINGS.spikes, 0, cx, bottom);
  if (key === "F") sprite(g, THINGS.flag, Math.floor(clock * 4) % 2, cx, bottom);
  if (key === "w") sprite(g, THINGS.walker, Math.floor(clock * 6) % 2, cx, bottom);
  if (key === "f") sprite(g, THINGS.flyer, Math.floor(clock * 8) % 2, cx, bottom - 1);
  if (key === "P") sprite(g, heroImage, Math.floor(clock * 2.5) % 2, cx, bottom);
}

/** Um nível a ser jogado. step() avança 1/60 de segundo. */
class Play {
  constructor(map, rules) {
    this.map = map.map(r => [...r]);
    this.rules = rules;
    this.width = map[0].length * TILE;
    this.enemies = [];
    this.clock = this.vx = this.vy = this.coyote = this.buffer = this.safe = this.hurt = this.fallTime = this.fallFrom = this.steady = this.coins = 0;
    this.lives = rules.lives;
    this.over = "";
    map.forEach((row, y) => [...row].forEach((key, x) => {
      if (key === "P") Object.assign(this, { x: x * TILE + 8, y: (y + 1) * TILE });
      if (key === "w" || key === "f") {
        this.enemies.push({ key, x: x * TILE + 8, y: (y + 1) * TILE - (key === "f" ? 2 : 0), home: [x * TILE + 8, (y + 1) * TILE - 2], direction: -1, vy: 0, dead: 0 });
        this.map[y][x] = ".";
      }
    }));
    this.place = [this.x, this.y];
  }
  cell(x, y) { return this.map[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] ?? "."; }
  wall(x, y) { return this.cell(x, y) === "#"; }
  floor(x, y, before) { return this.wall(x, y) || (this.cell(x, y) === "=" && before <= Math.floor(y / TILE) * TILE + 0.01); }
  onFloor() { return this.vy >= 0 && [-4, 4].some(d => this.floor(this.x + d, this.y + 0.5, this.y)); }

  step(keys) {
    const dt = 1 / 60, { speed, jump, doubleJump } = this.rules, time = 0.36, height = (jump + 0.3) * TILE;
    const gravity = 2 * height / time ** 2, power = 2 * height / time;
    this.clock += dt;
    if (this.over === "lost") { this.vy += gravity * dt; this.y += this.vy * dt; return; }
    for (const name of ["hurt", "safe", "coyote", "buffer", "fallTime"]) this[name] -= dt;
    const direction = this.over || this.hurt > 0 ? 0 : (keys.right ? 1 : 0) - (keys.left ? 1 : 0), grounded = this.onFloor();
    this.vy = Math.min(this.vy + gravity * dt, power * 1.1);
    if (this.hurt <= 0) { const step = speed * TILE * dt * 10, want = direction * speed * TILE; this.vx += Math.max(-step, Math.min(step, want - this.vx)); }
    if (direction) this.flip = direction < 0;
    if (grounded) { this.coyote = 0.09; this.second = doubleJump; }
    if (keys.jump && !this.held && !this.over) this.buffer = 0.12;
    if (this.buffer > 0 && this.hurt <= 0) {
      if (this.coyote > 0) this.vy = -power;
      else if (this.second) { this.second = false; this.vy = -power * 0.9; }
      if (this.vy < 0) this.coyote = this.buffer = 0;
    }
    if (!keys.jump && this.held && this.vy < 0) this.vy *= 0.45;
    this.held = keys.jump;
    if (this.vy > 0 && !grounded) { if (this.fallTime <= 0) this.fallFrom = this.y; this.fallTime = 0.07; }

    this.x = Math.min(this.width - 6, Math.max(6, this.x + this.vx * dt));
    const side = Math.sign(this.vx);
    if (side && [1, 7, 12].some(up => this.wall(this.x + side * 4.5, this.y - up))) { // encosta à parede
      this.x = side > 0 ? Math.floor((this.x + 4.5) / TILE) * TILE - 4.51 : Math.ceil((this.x - 4.5) / TILE) * TILE + 4.51;
      this.vx = 0;
    }
    const before = this.y;
    this.y += this.vy * dt;
    if (this.vy > 0 && [-4, 4].some(d => this.floor(this.x + d, this.y, before))) { this.y = Math.floor(this.y / TILE) * TILE; this.vy = 0; }
    if (this.vy < 0 && [-4, 4].some(d => this.wall(this.x + d, this.y - 13))) { this.y = Math.ceil((this.y - 13) / TILE) * TILE + 13; this.vy = 0; }
    this.steady = this.onFloor() && this.safe <= 0 && [-7, 7].every(d => this.floor(this.x + d, this.y + 1, this.y)) ? this.steady + dt : 0;
    if (this.steady > 0.15) this.place = [this.x, this.y];
    if (this.y > Levels.ROWS * TILE + 24) { [this.x, this.y] = this.place; this.vx = this.vy = 0; this.lose(); }

    for (const d of [-4, 4]) for (const up of [1, 12]) {
      const cx = Math.floor((this.x + d) / TILE), cy = Math.floor((this.y - up) / TILE), key = this.map[cy]?.[cx];
      if (key === "o") { this.map[cy][cx] = "."; this.coins++; }
      if (key === "^" && this.y > cy * TILE + 10) this.harm(cx * TILE + 8);
      if ((key === "F" || this.map[cy + 1]?.[cx] === "F") && !this.over) { this.over = "won"; this.vx = 0; }
    }
    for (const e of this.enemies) this.enemy(e, dt);
    this.enemies = this.enemies.filter(e => e.dead < 1);
  }
  enemy(e, dt) {
    if (e.dead) { e.dead += dt; e.vy += 700 * dt; e.y += e.vy * dt; return; }
    e.x += 28 * e.direction * dt;
    if (e.key === "w") {
      const ahead = e.x + 7 * e.direction;
      if (this.wall(ahead, e.y - 4) || !this.floor(ahead, e.y + 2, e.y)) { e.direction *= -1; e.x += 56 * e.direction * dt; }
      if (!this.floor(e.x, e.y + 1, e.y)) e.y += 1.5;
    } else {
      if (Math.abs(e.x - e.home[0]) > 40) { e.direction = -Math.sign(e.x - e.home[0]); e.x = e.home[0] - 40 * e.direction; }
      e.y = e.home[1] + Math.sin(this.clock * 3) * 10;
    }
    if (this.over || Math.abs(e.x - this.x) > 10.5 || this.y < e.y - 11 || this.y - 13 > e.y) return;
    if (this.fallTime > 0 && this.fallFrom < e.y - 6) { e.dead = dt; e.vy = -120; this.vy = -2 * this.rules.jump * TILE / 0.36 * 0.75; this.second = this.rules.doubleJump; }
    else this.harm(e.x);
  }
  harm(from) {
    if (this.safe > 0 || this.over) return;
    this.hurt = 0.35; this.vx = (this.x >= from ? 1 : -1) * 90; this.vy = -150;
    this.lose();
  }
  lose() {
    this.safe = 1.3;
    if (--this.lives <= 0) { this.over = "lost"; this.vy = -220; }
  }

  draw(g, theme, heroImage, viewWidth) {
    const height = Levels.ROWS * TILE, camera = Math.max(0, Math.min(this.width - viewWidth, this.x - viewWidth / 2));
    background(g, theme, 0, viewWidth, camera, height - 180);
    g.save();
    g.translate(-Math.round(camera), 0);
    terrain(g, theme, this.map.map(r => r.join("")));
    this.map.forEach((row, y) => row.forEach((key, x) => { if ("o^F".includes(key)) thing(g, key, x, y, this.clock); }));
    for (const e of this.enemies) sprite(g, THINGS[e.key === "w" ? "walker" : "flyer"], Math.floor(this.clock * 7) % 2, e.x, e.y + (e.dead ? -14 : 0), { flip: e.direction > 0, down: Boolean(e.dead) });
    const run = Math.abs(this.vx) > 5, frame = this.over === "lost" || this.hurt > 0 ? 8 : this.over ? 9 : !this.onFloor() ? (this.vy < 0 ? 6 : 7) : run ? 2 + Math.floor(this.clock * 10) % 4 : Math.floor(this.clock * 2.5) % 2;
    sprite(g, heroImage, frame, this.x, this.y, { flip: this.flip, alpha: this.safe > 0 && this.clock % 0.16 < 0.08 ? 0.35 : 1 });
    g.restore();
    for (let i = 0; i < this.lives; i++) sprite(g, THINGS.heart, 0, 12 + i * 13, 18);
    sprite(g, THINGS.coin, 0, viewWidth - 36, 19);
    g.font = "bold 10px system-ui, sans-serif"; g.lineWidth = 3; g.strokeStyle = "#2b2238"; g.fillStyle = "#fff";
    for (const paint of ["strokeText", "fillText"]) g[paint](String(this.coins), viewWidth - 26, 15);
  }
}
