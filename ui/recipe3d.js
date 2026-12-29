"use strict";
// Transforma uma descrição curta de um jogo em 3D (ver RECIPE3D.md) no jogo completo. É igual na interface e no comando.
globalThis.Recipe3D = (() => {
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v), camel = key => key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const AROUND = ['sea', 'clouds', 'land'];
const BEHAVIOURS = ['walk', 'fly', 'still', 'chase'], KINDS = { enemies: 'enemy', props: 'prop', traps: 'trap' };
const FIELDS = {
    player: ['health', 'speed', 'jump', 'jump_time', 'extra_jumps', 'safe_time', 'size', 'camera_distance', 'camera_follows', 'first_person', 'view_switch'],
    enemies: ['name', 'health', 'speed', 'sight', 'stompable', 'damage', 'shoots', 'every', 'boss', 'phases', 'rage', 'radius', 'height', 'size'],
    props: ['name', 'solid', 'breaks', 'moves', 'speed', 'pause', 'w', 'h', 'd', 'size'],
    traps: ['name', 'damage', 'launch', 'moves', 'speed', 'time_on', 'time_off', 'w', 'h', 'd', 'size'],
    worlds: ['name', 'ground', 'ground2', 'side', 'deep', 'water', 'sky_top', 'sky_low', 'hills', 'sun']
};
/** { model, problems, warnings }. locate(caminho) diz onde está um .glb, ou null; sem ele, o modelo escolhe-se depois na interface. */
function read(recipe, say, locate = null) {
    const problems = [], warnings = [], bad = (where, pt, en) => { problems.push(`${where}: ${say(pt, en)}`); };
    if (!isObject(recipe)) return { problems: [say('a descrição tem de ser um objeto {...}', 'the recipe must be an object {...}')], warnings };
    const only = (where, value, known) => {
        if (!isObject(value)) { bad(where, 'tem de ser um objeto {...}', 'must be an object {...}'); return false; }
        for (const key of Object.keys(value)) if (!known.includes(key)) bad(`${where}.${key}`, `não existe. Podes usar: ${known.join(', ')}`, `doesn't exist. You can use: ${known.join(', ')}`);
        return true;
    };
    const oneOf = (where, value, list) => list.includes(value) || (bad(where, `tem de ser ${list.join(', ')}`, `must be ${list.join(', ')}`), false);
    only('recipe', recipe, ['kind', 'name', 'description', 'language', 'hero', 'world', 'player', 'enemies', 'props', 'traps', 'worlds', 'coin', 'exit', 'checkpoint', 'levels', 'style', 'figures']);
    const language = recipe.language ?? 'pt'; oneOf('language', language, ['pt', 'en', 'es', 'fr', 'de']);
    const model = Model3D.create(language), hex = v => /^#[0-9a-f]{6}$/i.test(v);
    function simple(where, target, value, keys) {
        for (const key of keys) if (value[key] !== undefined) {
            const before = target[camel(key)], now = value[key];
            if (typeof before !== typeof now || typeof now === 'number' && (!Number.isFinite(now) || now < 0)) bad(`${where}.${key}`, `tem de ser do tipo ${typeof before}`, `must be a ${typeof before}`);
            else if (typeof before === 'string' && before[0] === '#' && !hex(now)) bad(`${where}.${key}`, 'tem de ser uma cor como #ff8800', 'must be a color like #ff8800');
            else target[camel(key)] = now;
        }
    }
    /** figure, colors e model: como uma coisa é. */
    function look(where, target, value) {
        if (value.figure !== undefined && oneOf(`${where}.figure`, value.figure, Object.keys(Figures.LIST))) { target.figure = value.figure; target.colors = {}; }
        const slots = Object.keys(Figures.LIST[target.figure].colors);
        if (value.colors !== undefined && only(`${where}.colors`, value.colors, slots)) for (const [slot, color] of Object.entries(value.colors)) hex(color) ? target.colors[slot] = color : bad(`${where}.colors.${slot}`, 'tem de ser uma cor como #ff8800', 'must be a color like #ff8800');
        if (value.model !== undefined) {
            if (typeof value.model !== 'string' || !/\.glb$/i.test(value.model)) return bad(`${where}.model`, 'tem de ser um ficheiro .glb', 'must be a .glb file');
            if (!locate) return void warnings.push(say(`Escolhe tu o ficheiro ${value.model}, em “Usar um modelo meu”.`, `Choose the file ${value.model} yourself, in “Use my own model”.`));
            const file = locate(value.model); if (!file) return bad(`${where}.model`, `não encontro ${value.model}`, `can't find ${value.model}`);
            const known = Object.values(model.assets).find(a => a.file === file), base = value.model.split(/[\\/]/).pop(), id = known?.id ?? Model.slug(base.replace(/\.glb$/i, ''), Object.keys(model.assets));
            model.assets[id] ??= { id, kind: 'model', name: base, from: base, path: `assets/models/${id}.glb`, file }; target.model = id;
        }
    }
    const LOOK = ['figure', 'colors', 'model'];

    // ---------- formas só deste jogo ----------
    Figures.use();
    /** { "mirror": [partes] } faz também o outro lado, e { "ring": 6, "parts": [partes] } repete-as à volta. */
    const turned = (p, k, side) => { if (!Array.isArray(p)) return p; const o = [...p]; while (o.length < 11) o.push(o.length === 8 ? '' : 0); if (side) { o[2] = -o[2]; o[9] = -o[9]; o[10] = -o[10]; o[8] = String(o[8]).replace(/left|right/, w => w === 'left' ? 'right' : 'left'); return o; } const c = Math.cos(k), s = Math.sin(k); o[2] = +(p[2] * c + p[4] * s).toFixed(3); o[4] = +(p[4] * c - p[2] * s).toFixed(3); o[10] = +(o[10] + k * 180 / Math.PI).toFixed(1); return o; };
    const many = p => !isObject(p) ? [p] : Array.isArray(p.mirror) ? p.mirror.flatMap(q => [q, turned(q, 0, true)]) : Array.isArray(p.parts) && Number.isInteger(p.ring) && p.ring > 1 && p.ring <= 24 ? Array.from({ length: p.ring }, (_, i) => p.parts.map(q => turned(q, i * 2 * Math.PI / p.ring))).flat() : [p];
    if (recipe.figures !== undefined && only('figures', recipe.figures, Object.keys(recipe.figures ?? {}))) for (let [id, own] of Object.entries(recipe.figures)) {
        const where = `figures.${id}`;
        if (Figures.BUILTIN.includes(id) || !/^[a-z][a-z0-9_]*$/.test(id)) { bad(where, 'escolhe outro nome, com letras pequenas: este já existe ou não serve', 'choose another name, in small letters: this one exists or is not valid'); continue; }
        if (!only(where, own, ['colors', 'parts'])) continue;
        const colors = isObject(own.colors) ? own.colors : {}, limit = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 60;
        for (const [slot, color] of Object.entries(colors)) if (!hex(color)) bad(`${where}.colors.${slot}`, 'tem de ser uma cor como #ff8800', 'must be a color like #ff8800');
        if (!Array.isArray(own.parts) || !own.parts.length || own.parts.length > 80) { bad(`${where}.parts`, 'tem de ser uma lista com 1 a 80 partes', 'must be a list of 1 to 80 parts'); continue; }
        own = { ...own, parts: own.parts.flatMap(p => many(p)) };
        if (own.parts.length > 160) { bad(`${where}.parts`, 'tem partes a mais: 160 no máximo', 'has too many parts: 160 at most'); continue; }
        const wrong = own.parts.findIndex(p => !Array.isArray(p) || p.length < 8 || p.length > 11 || !Figures.SHAPES.includes(p[0]) || !(hex(p[1]) || p[1] in colors) || !p.slice(2, 8).every(limit) || !p.slice(5, 8).every(v => v > 0) || !(p[8] === undefined || p[8] === '' || Figures.TAGS.includes(p[8])) || !p.slice(9).every(v => typeof v === 'number' && Number.isFinite(v)));
        if (wrong >= 0) { bad(`${where}.parts[${wrong}]`, `tem de ser [forma, cor, x, y, z, largura, altura, fundo, nome, inclinação, volta]. Formas: ${Figures.SHAPES.join(', ')}. A cor é uma de colors ou #ff8800. Nomes: ${Figures.TAGS.join(', ')}`, `must be [shape, color, x, y, z, width, height, depth, name, tilt, turn]. Shapes: ${Figures.SHAPES.join(', ')}. The color is one of colors or #ff8800. Names: ${Figures.TAGS.join(', ')}`); continue; }
        (model.figures ??= {})[id] = { colors: { ...colors }, parts: structuredClone(own.parts) };
    }
    Figures.use(model.figures);

    // ---------- personagem ----------
    if (recipe.hero !== undefined && oneOf('hero', recipe.hero, Figures.HEROES)) { model.hero = recipe.hero; model.player.figure = recipe.hero; }
    if (recipe.player !== undefined && only('player', recipe.player, [...FIELDS.player, ...LOOK, 'attack', 'dash'])) {
        simple('player', model.player, recipe.player, FIELDS.player); look('player', model.player, recipe.player);
        for (const move of ['attack', 'dash']) if (recipe.player[move] === false) model.player.moves = model.player.moves.filter(m => m.id !== move); else if (recipe.player[move] !== undefined && recipe.player[move] !== true) bad(`player.${move}`, 'tem de ser true ou false', 'must be true or false');
        if (!(model.player.jumpTime > .1)) bad('player.jump_time', 'tem de ser mais do que 0.1', 'must be more than 0.1');
    }
    // ---------- listas: from diz de qual se parte ----------
    for (const [key, type] of Object.entries(KINDS)) if (recipe[key] !== undefined && only(key, recipe[key], Object.keys(recipe[key] ?? {}))) for (const [id, value] of Object.entries(recipe[key])) {
        const where = `${key}.${id}`;
        if (!only(where, value, ['from', ...FIELDS[key], ...LOOK, ...(type === 'enemy' ? ['behaviour'] : [])])) continue;
        const known = model[key].map(t => t.id), start = value.from ?? (known.includes(id) ? id : known[0]); if (!oneOf(`${where}.from`, start, known)) continue;
        const own = Model.slug(id); let thing = model[key].find(t => t.id === own);
        if (!thing) model[key].push(thing = { ...structuredClone(model[key].find(t => t.id === start)), id: own, name: id });
        look(where, thing, value); simple(where, thing, value, FIELDS[key]);
        if (value.behaviour !== undefined && oneOf(`${where}.behaviour`, value.behaviour, BEHAVIOURS)) thing.behaviour = BEHAVIOURS.indexOf(value.behaviour);
    }
    for (const key of ['coin', 'exit', 'checkpoint']) if (recipe[key] !== undefined && only(key, recipe[key], [...LOOK, 'size'])) { look(key, model[key], recipe[key]); simple(key, model[key], recipe[key], ['size']); }
    if (recipe.worlds !== undefined && only('worlds', recipe.worlds, Object.keys(recipe.worlds ?? {}))) for (const [id, value] of Object.entries(recipe.worlds)) {
        if (!only(`worlds.${id}`, value, ['from', 'around', ...FIELDS.worlds])) continue;
        const own = Model.slug(id), start = model.worlds.find(w => w.id === (value.from ?? own)) ?? model.worlds[0]; let world = model.worlds.find(w => w.id === own);
        if (!world) model.worlds.push(world = { ...start, id: own, name: id });
        simple(`worlds.${id}`, world, value, FIELDS.worlds);
        if (value.around !== undefined && oneOf(`worlds.${id}.around`, value.around, AROUND)) world.around = AROUND.indexOf(value.around);
    }
    if (recipe.style !== undefined && only('style', recipe.style, ['button', 'chosen', 'text', 'border', 'border_width', 'radius'])) simple('style', model.style, recipe.style, ['button', 'chosen', 'text', 'border', 'border_width', 'radius']);
    const worlds = model.worlds.map(w => w.id), first = recipe.world !== undefined ? Model.slug(recipe.world) : 'forest'; if (oneOf('world', first, worlds)) for (const s of Object.values(model.screens)) if (s.background.kind === 'world') s.background.world = first;

    // ---------- níveis ----------
    if (recipe.levels !== undefined) {
        if (!Array.isArray(recipe.levels) || !recipe.levels.length) bad('levels', 'tem de ser uma lista com um nível ou mais', 'must be a list with one or more levels');
        else model.levels = recipe.levels.map((l, i) => {
            const where = `levels[${i}]`, empty = Model3D.level('', first, ['1'], ['P']);
            if (!only(where, l, ['title', 'world', 'ground', 'put', 'heights', 'map', 'floors', 'legend', 'things'])) return empty;
            if (l.ground !== undefined && l.heights !== undefined) return bad(`${where}.heights`, 'usa ground ou heights, não os dois', 'use ground or heights, not both'), empty;
            if (l.ground !== undefined) { // retângulos em vez de um mapa: passam a mapa, e o resto é igual
                const all = [l.ground, ...(Array.isArray(l.floors) ? l.floors.map(f => f?.ground).filter(Boolean) : [])], fine = list => Array.isArray(list) && list.length && list.every(r => Array.isArray(r) && r.length === 5 && r.slice(0, 4).every(Number.isInteger) && r[0] >= 0 && r[1] >= 0 && r[2] > 0 && r[3] > 0 && r[0] + r[2] <= 200 && r[1] + r[3] <= 200 && (r[4] === '~' || Number.isInteger(r[4]) && r[4] >= 0 && r[4] <= 30));
                if (!all.every(fine)) return bad(`${where}.ground`, 'tem de ser uma lista de [x, z, largura, fundo, altura], com números inteiros. A altura vai de 0 a 30, ou é "~"', 'must be a list of [x, z, width, depth, height], in whole numbers. The height goes from 0 to 30, or is "~"'), empty;
                const size = [0, 1].map(k => Math.max(...all.flat().map(r => r[k] + r[k + 2]))), draw = list => { const grid = Array.from({ length: size[1] }, () => Array(size[0]).fill('.')); for (const [x, z, w, d, h] of list) for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) grid[j][i] = h === '~' ? '~' : h ? Model3D.HEIGHTS[h] : '.'; return grid.map(r => r.join('')); };
                l = { ...l, heights: draw(l.ground), map: l.map ?? ['.'], ...(Array.isArray(l.floors) && { floors: l.floors.map(f => { if (!f?.ground) return f; const { ground, ...rest } = f; return { ...rest, heights: draw(ground) }; }) }) };
                delete l.ground;
            }
            l = { ...l, map: l.map ?? (l.put ? ['.'] : l.map) };
            const rows = key => Array.isArray(l[key]) && l[key].length && l[key].every(r => typeof r === 'string') ? l[key] : (bad(`${where}.${key}`, 'tem de ser uma lista de linhas', 'must be a list of rows'), null), heights = rows('heights'), map = rows('map'); if (!heights || !map) return empty;
            const world = l.world !== undefined ? Model.slug(l.world) : first; oneOf(`${where}.world`, world, worlds);
            const above = l.floors === undefined ? [] : Array.isArray(l.floors) ? l.floors.filter((f, n) => only(`${where}.floors[${n}]`, f, ['heights', 'map', 'thick']) && (Array.isArray(f.heights) && f.heights.every(r => typeof r === 'string') || (bad(`${where}.floors[${n}].heights`, 'tem de ser uma lista de linhas', 'must be a list of rows'), false))) : (bad(`${where}.floors`, 'tem de ser uma lista', 'must be a list'), []);
            const out = Model3D.level(l.title ?? String(i + 1), world, heights, [], [], above.map(f => ({ heights: f.heights, thick: typeof f.thick === 'number' && f.thick > 0 ? f.thick : 1 }))), width = out.tiles[0].length, letters = structuredClone(Model3D.LETTERS);
            above.forEach((f, n) => { if (f.heights.length > heights.length || f.heights.some(r => r.length > width) || (f.map ?? []).length > heights.length || (f.map ?? []).some(r => String(r).length > width)) bad(`${where}.floors[${n}]`, `tem de caber em heights: ${width} de largura e ${heights.length} linhas`, `must fit inside heights: ${width} wide and ${heights.length} rows`); if (f.heights.some(r => /[^.1-9a-u]/.test(r))) bad(`${where}.floors[${n}].heights`, 'só pode ter ., 1 a 9 e a a u', 'can only have ., 1 to 9 and a to u'); });
            heights.forEach((row, z) => [...row].forEach((c, x) => { if (!/[.~1-9a-u]/.test(c)) bad(`${where}.heights`, `na linha ${z + 1}, coluna ${x + 1} há um “${c}”. Só pode haver ., ~, 1 a 9 e a a u`, `row ${z + 1}, column ${x + 1} has a “${c}”. Only ., ~, 1 to 9 and a to u are allowed`); }));
            if (map.length > heights.length || map.some(r => r.length > width)) bad(`${where}.map`, `tem de caber em heights: ${width} de largura e ${heights.length} linhas`, `must fit inside heights: ${width} wide and ${heights.length} rows`);
            const NEAR = ['use', 'floor', 'y', 'dx', 'dy', 'dz', 'w', 'd', 'to', 'delay'];
            /** Uma coisa: o nome dela, ou { use, y, dx... }. */
            const thing = (at, value) => {
                const v = typeof value === 'string' ? { use: value } : value; if (!only(at, v, at.includes('things') ? [...NEAR, 'x', 'z'] : NEAR)) return null;
                let found = ['player', 'coin', 'exit', 'checkpoint'].includes(v.use) ? { type: v.use } : null;
                for (const [key, type] of Object.entries(KINDS)) if (!found && model[key].some(t => t.id === Model.slug(v.use ?? ''))) found = { type, ref: Model.slug(v.use) };
                if (!found) return bad(`${at}.use`, `não conheço “${v.use}”. Há: player, coin, exit, checkpoint, ${Object.keys(KINDS).flatMap(k => model[k].map(t => t.id)).join(', ')}`, `unknown “${v.use}”. There are: player, coin, exit, checkpoint, ${Object.keys(KINDS).flatMap(k => model[k].map(t => t.id)).join(', ')}`), null;
                const values = {}; for (const key of ['floor', 'y', 'dx', 'dy', 'dz', 'w', 'd', 'delay']) if (v[key] !== undefined) Number.isFinite(v[key]) ? values[key] = v[key] : bad(`${at}.${key}`, 'tem de ser um número', 'must be a number');
                if (v.to !== undefined) { const to = { next: -1, end: 0 }[v.to] ?? v.to; Number.isInteger(to) && to <= recipe.levels.length ? values.to = to : bad(`${at}.to`, 'tem de ser "next", "end" ou o número de um nível', 'must be "next", "end" or a level number'); }
                const t = Model3D.find(model, found); if ((values.dx || values.dy || values.dz) && (found.type === 'prop' || found.type === 'trap') && !t.moves) bad(at, `${v.use} não se mexe. Põe "moves": true nele, em ${found.type}s`, `${v.use} doesn't move. Give it "moves": true, in ${found.type}s`);
                return { ...found, values };
            };
            if (l.legend !== undefined && only(`${where}.legend`, l.legend, Object.keys(l.legend ?? {}))) for (const [letter, value] of Object.entries(l.legend)) { if ([...letter].length !== 1 || '.~ '.includes(letter)) bad(`${where}.legend.${letter}`, 'tem de ser uma letra só', 'must be a single letter'); const found = thing(`${where}.legend.${letter}`, value); if (found) letters[letter] = found; }
            [map, ...above.map(f => f.map ?? [])].forEach((rows, floor) => rows.forEach((row, z) => [...row].forEach((c, x) => {
                if (c === '.' || c === ' ') return;
                const t = letters[c]; if (!t) return bad(`${where}.map`, `na linha ${z + 1}, coluna ${x + 1} há um “${c}”, que não está em legend`, `row ${z + 1}, column ${x + 1} has a “${c}”, which isn't in legend`);
                out.objects.push(Model3D.blank(t.type, t.ref, x, z, { floor, ...t.values }));
            })));
            if (l.things !== undefined) (Array.isArray(l.things) ? l.things : (bad(`${where}.things`, 'tem de ser uma lista', 'must be a list'), [])).forEach((v, n) => { const at = `${where}.things[${n}]`, t = thing(at, v); if (!t) return; if (!Number.isFinite(v.x) || !Number.isFinite(v.z)) return bad(at, 'faltam x e z', 'x and z are missing'); out.objects.push(Model3D.blank(t.type, t.ref, v.x, v.z, t.values)); });
            if (l.put !== undefined && only(`${where}.put`, l.put, Object.keys(l.put ?? {}))) for (const [use, places] of Object.entries(l.put)) {
                const at = `${where}.put.${use}`, t = [...use].length === 1 && letters[use] ? { ...letters[use], values: letters[use].values ?? {} } : thing(at, use); if (!t) continue;
                if (!Array.isArray(places) || !places.length || !places.every(p => Array.isArray(p) && p.length > 1 && p.length < 6 && p.every(Number.isFinite))) { bad(at, 'tem de ser uma lista de [x, z], [x, z, y] ou [x, z, y, largura, fundo]', 'must be a list of [x, z], [x, z, y] or [x, z, y, width, depth]'); continue; }
                for (const [x, z, y, w, d] of places) out.objects.push(Model3D.blank(t.type, t.ref, x, z, { ...t.values, ...(y !== undefined && { y }), ...(w !== undefined && { w }), ...(d !== undefined && { d }) }));
            }
            for (const o of out.objects) if (o.type === 'prop' && Figures.LIST[Model3D.find(model, o).figure]?.stretch && o.y === null) o.y = (Model3D.ground(out, o.x, o.z, o.floor) ?? 0) + 1;
            return out;
        });
    }
    // ---------- o que não deixa o jogo existir, e o que parece engano ----------
    const TEXTS = { one_player: ['tem de haver um P, e só um', 'there must be exactly one P'], one_goal: ['falta uma saída, F', 'an exit, F, is missing'], no_ground: ['falta o chão', 'there is no ground'], bad_exit: ['uma saída leva a um nível que não existe', 'an exit leads to a missing level'] };
    if (!problems.length) for (const [key, { n }] of Model3D.problems(model)) bad(`levels[${n - 1}]`, ...TEXTS[key]);
    if (!problems.length) model.levels.forEach((l, i) => {
        const where = o => `x ${o.x}, z ${o.z}, ${say('altura', 'height')} ${+Model3D.y(l, o).toFixed(1)}`; // as mesmas contas que things: a partir de 0
        const names = { coin: ['à moeda', 'the coin'], exit: ['à saída', 'the exit'], checkpoint: ['ao ponto de controlo', 'the checkpoint'] };
        for (const o of l.objects) {
            const spot = where(o), y = Model3D.ground(l, Math.round(o.x), Math.round(o.z), o.floor);
            if (o.type !== 'prop' && o.type !== 'coin' && o.y === null && y === null && !(o.type === 'enemy' && Model3D.find(model, o).behaviour === 1)) problems.push(`levels[${i}]: ${say(`${o.ref || o.type} não tem chão por baixo (${spot})`, `${o.ref || o.type} has no ground under it (${spot})`)}`);
        }
        const start = l.objects.find(o => o.type === 'player');
        for (const o of l.objects) if (o.type === 'enemy' && Math.hypot(o.x - start.x, o.z - start.z) < 4) warnings.push(`levels[${i}]: ${say(`${o.ref} está a menos de 4 quadrados do começo: magoa quem ainda está parado`, `${o.ref} is less than 4 squares from the start: it hurts whoever is still standing there`)}`);
        if (l.tiles.length * l.tiles[0].length <= 6400) for (const o of Model3D.missed(model, l)) warnings.push(`levels[${i}]: ${say(`não se chega ${names[o.type][0]} em ${where(o)}`, `${names[o.type][1]} at ${where(o)} can't be reached`)}`);
    });
    if (problems.length) return { problems, warnings };
    return { model, problems, warnings };
}
return { read };
})();
