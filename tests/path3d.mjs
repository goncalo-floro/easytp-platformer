// Escreve o caminho que a ferramenta acha que existe até cada moeda, ponto de controlo e saída. Quem o joga é play3d.gd. Uso: node tests/path3d.mjs [jogo.json] > caminhos.json
import { readFileSync } from 'node:fs';
import '../ui/model.js'; import '../ui/figures.js'; import '../ui/model3d.js';
const model = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : Model3D.create('pt'), p = model.player;
const levels = model.levels.map((l, i) => {
    const been = Model3D.reach(model, l);
    const to = o => {
        const y = Model3D.y(l, o), near = been.map(s => ({ s, far: Math.hypot(s.x - o.x, s.z - o.z), dy: y - s.y })).filter(n => n.far < .8 && Math.abs(n.dy) < 1 || o.type === 'coin' && n.far - .6 <= Model3D.range(p, n.dy, n.s.launch) / 2).sort((a, b) => a.far + Math.abs(a.dy) - b.far - Math.abs(b.dy))[0], steps = [];
        if (!near) return null;
        for (let s = near.s; ; s = s.from) { steps.unshift({ x: s.x, y: s.y, z: s.z, hold: s.hold < 99 ? s.hold : 99, ride: Boolean(s.ride), launch: s.launch ?? 0 }); if (s.from === s) break; }
        return { type: o.type, x: o.x, y, z: o.z, steps };
    };
    return { level: i + 1, targets: l.objects.filter(o => ['coin', 'exit', 'checkpoint'].includes(o.type)).map(to) };
});
// Duas ilhas, o mais longe que a conta deixa, em várias direções e alturas, e com bonecos diferentes
const limits = [];
if (!process.argv[2]) for (const player of [{}, { speed: 4, extraJumps: 0 }, { speed: 9, jump: 3.4, extraJumps: 0 }, { jump: 1.6, extraJumps: 2 }]) for (const dy of [-2, 0, 1, 2, 3, 4]) for (const [ax, az] of [[0, -1], [1, 0], [.7, .7], [-.5, -.9]]) {
    const own = { ...p, ...player }, most = Model3D.range(own, dy) + .6; if (most < 1.5) continue;
    let best = null; for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) { const far = Math.hypot(i, j); if (far <= most && (i * ax + j * az) / far > .9 && (!best || far > best.far)) best = { i, j, far }; }
    if (!best || best.far < 1.9) continue;
    const grid = Array.from({ length: 31 }, () => Array(31).fill('.')); grid[15][15] = '4'; grid[15 + best.j][15 + best.i] = String(4 + dy);
    limits.push({ player: { speed: own.speed, jump_height: own.jump, extra_jumps: own.extraJumps }, rows: grid.map(r => r.join('')), from: { x: 15, y: 4, z: 15, launch: 0, ride: false }, to: { x: 15 + best.i, y: 4 + dy, z: 15 + best.j, launch: 0, ride: false } });
}
// Níveis ao acaso, sempre os mesmos, com andares uns por cima dos outros: cada salto que a conta usa tem de se conseguir dar
const arenas = [];
if (!process.argv[2]) for (let seed = 1; seed <= 40; seed++) {
    let n = seed * 7919; const random = (a, b) => { n = (n * 1103515245 + 12345) % 2147483648; return a + Math.floor(n / 2147483648 * (b - a + 1)); }, size = 11;
    const paint = (rows, times, low, high) => { for (let t = 0; t < times; t++) { const w = random(2, 5), d = random(2, 5), x = random(0, size - w), z = random(0, size - d), h = String(random(low, high)); for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) rows[j][i] = h; } return rows.map(r => r.join('')); };
    const blank = () => Array.from({ length: size }, () => Array(size).fill('.')), base = paint(blank(), 6, 1, 3), floors = [{ thick: 1, heights: paint(blank(), 2, 4, 5) }, { thick: .5, heights: paint(blank(), 2, 6, 8) }];
    const l = Model3D.level('', 'forest', base, [], [], floors), spots = base.flatMap((r, z) => [...r].map((c, x) => ({ c, x, z }))).filter(s => s.c !== '.'), start = spots[random(0, spots.length - 1)]; l.objects.push(Model3D.blank('player', '', start.x, start.z));
    const jumps = Model3D.reach(model, l).filter(s => s.from !== s && (Math.hypot(s.x - s.from.x, s.z - s.from.z) > 1.1 || Math.abs(s.y - s.from.y) > .1)), step = s => ({ x: s.x, y: s.y, z: s.z, launch: 0, ride: false, hold: s.hold < 99 ? s.hold : 99 });
    arenas.push({ rows: l.tiles, floors: l.floors, jumps: jumps.filter((_, i) => i % Math.ceil(jumps.length / 14) === 0).map(s => [step(s.from), step(s)]) });
}
console.log(JSON.stringify({ levels, limits, arenas }));
