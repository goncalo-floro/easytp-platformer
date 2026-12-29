// Escreve o caminho que a ferramenta acha que existe até cada moeda, ponto de controlo e saída. Quem o joga é play3d.gd. Uso: node tests/path3d.mjs [jogo.json] > caminhos.json
import { readFileSync } from 'node:fs';
import '../ui/model.js'; import '../ui/figures.js'; import '../ui/model3d.js';
const model = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : Model3D.create('pt'), p = model.player;
const levels = model.levels.map((l, i) => {
    const been = Model3D.reach(model, l);
    const to = o => {
        const y = Model3D.y(l, o), near = been.map(s => ({ s, far: Math.hypot(s.x - o.x, s.z - o.z), dy: y - s.y })).filter(n => n.far < .8 && Math.abs(n.dy) < 1 || o.type === 'coin' && n.far - .6 <= Model3D.range(p, n.dy, n.s.launch) / 2).sort((a, b) => a.far + Math.abs(a.dy) - b.far - Math.abs(b.dy))[0], steps = [];
        if (!near) return null;
        for (let s = near.s; ; s = s.from) { steps.unshift({ x: s.x, y: s.y, z: s.z, ride: Boolean(s.ride), launch: s.launch ?? 0 }); if (s.from === s) break; }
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
console.log(JSON.stringify({ levels, limits }));
