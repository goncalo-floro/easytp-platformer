"use strict";
// Transforma uma descrição curta (ver RECIPE.md) no jogo completo. É igual na interface e no comando.
globalThis.Recipe = (() => {
const camel = key => key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const BEHAVIOURS = ['walk', 'fly', 'still', 'chase'], WHERE = ['any', 'ground', 'air'], MORE_LETTERS = { s: ['trap', 'saw'], e: ['trap', 'electric'], l: ['prop', 'lift'], v: ['prop', 'bird'] };
const DEFAULTS = { enemies: 'walker', traps: 'spikes', props: 'crate', projectiles: 'spark', worlds: 'forest' }, KINDS = { enemies: 'enemy', traps: 'trap', props: 'prop' };

/** { model, problems, warnings }. locate(caminho) diz de onde vem uma imagem ou um som da pessoa: { file, size }, ou null se não existir. Um file começado por ? ainda se vai pedir à pessoa. */
function read(recipe, locate, say) {
    const problems = [], warnings = [], bad = (where, pt, en) => problems.push(`${where}: ${say(pt, en)}`);
    if (!isObject(recipe)) return { problems: [say('a descrição tem de ser um objeto {...}', 'the recipe must be an object {...}')], warnings };
    /** Queixa-se do que não conhece, com uma sugestão. */
    const only = (where, value, known) => {
        if (!isObject(value)) { bad(where, 'tem de ser um objeto {...}', 'must be an object {...}'); return false; }
        for (const key of Object.keys(value)) if (!known.includes(key)) bad(`${where}.${key}`, `não existe. Podes usar: ${known.join(', ')}`, `doesn't exist. You can use: ${known.join(', ')}`);
        return true;
    };
    only('recipe', recipe, ['name', 'description', 'language', 'hero', 'smooth', 'texts', 'player', 'enemies', 'traps', 'props', 'projectiles', 'worlds', 'coin', 'exit', 'checkpoint', 'levels', 'world', 'screens', 'style', 'particles', 'sounds', 'volumes', 'keys']);
    const language = recipe.language ?? 'pt', texts = recipe.texts ?? {}, known = Object.keys(Model.create.texts('en'));
    if (!['pt', 'en', 'es', 'fr', 'de'].includes(language)) bad('language', 'tem de ser pt, en, es, fr ou de', 'must be pt, en, es, fr or de');
    only('texts', texts, known);
    const model = Model.create(language, texts);
    if (recipe.hero !== undefined) ['sprout', 'cat', 'robot'].includes(recipe.hero) ? model.hero = recipe.hero : bad('hero', 'tem de ser sprout, cat ou robot', 'must be sprout, cat or robot');

    if (recipe.smooth !== undefined) typeof recipe.smooth === 'boolean' ? model.smooth = recipe.smooth : bad('smooth', 'tem de ser true ou false', 'must be true or false');

    // ---------- ficheiros da pessoa ----------
    function asset(where, file, kind, track = 'sfx') {
        if (typeof file !== 'string') return bad(where, 'tem de ser o caminho de um ficheiro', 'must be a file path'), null;
        if (kind === 'image' && Object.hasOwn(Model.BUILTIN, file)) return Model.BUILTIN[file];
        const base = file.split(/[\\/]/).pop(), extension = (/\.[^.]+$/.exec(base)?.[0] ?? '').toLowerCase();
        if (!(kind === 'image' ? ['.png', '.jpg', '.jpeg', '.webp'] : ['.wav', '.ogg', '.mp3']).includes(extension)) return bad(where, `“${file}” não é ${kind === 'image' ? 'uma imagem (PNG, JPG, WebP) nem uma das que já vêm' : 'um som (WAV, OGG, MP3)'}`, `“${file}” isn't ${kind === 'image' ? 'an image (PNG, JPG, WebP) or a built-in one' : 'a sound (WAV, OGG, MP3)'}`), null;
        const there = locate(file), before = there && Object.values(model.assets).find(a => a.file === there.file);
        if (!there) return bad(where, `não encontro ${file}`, `can't find ${file}`), null;
        if (before) return before;
        const name = base.slice(0, -extension.length), id = Model.slug(name, [...Object.keys(model.assets), ...Object.keys(Model.BUILTIN)]), out = { id, kind, name, from: base, path: `assets/${kind === 'image' ? 'sprites' : `audio/${track}`}/${id}${extension}`, file: there.file };
        if (kind === 'image') {
            if (!there.size) return bad(where, `não consigo ler ${file}`, `can't read ${file}`), null;
            [out.w, out.h] = there.size;
        }
        return model.assets[id] = out;
    }
    const sound = (where, value, track) => {
        const { file, volume = 1 } = isObject(value) ? value : { file: value }, found = value && asset(where, file, 'sound', track);
        return Model.make.sound(found ? found.id : '', volume);
    };
    /** { image, frames, from, to, fps, loop }: frames é quantos há na tira; from e to escolhem alguns, a contar do 0. */
    function anim(where, value, before) {
        if (!only(where, value, ['image', 'frames', 'from', 'to', 'fps', 'loop'])) return before;
        const { image, frames = 1, from = 0, to = frames - 1, fps = before?.fps ?? 6, loop = before?.loop ?? true } = value;
        if (image === undefined) return { ...before, fps, loop };
        const found = asset(where, image, 'image');
        if (!found) return before;
        const count = value.frames ?? (found.builtin ? { player: 17, coin: 4, checkpoint: 3, electric: 4, torch: 3, heart: 1, heart_empty: 1, spikes: 1, crate: 1 }[found.id] ?? (found.kind === 'image' && /_(tiles|sky|far|near)$/.test(found.id) ? 1 : 2) : frames), last = value.to ?? count - 1;
        if (!(from >= 0 && last < count && from <= last)) return bad(where, `from e to têm de estar entre 0 e ${count - 1}`, `from and to must be between 0 and ${count - 1}`), before;
        return Model.make.anim(Model.make.strip(found.id, count, from, last + 1), fps, loop);
    }

    // ---------- valores simples: o nome é o mesmo, com _ em vez de maiúsculas ----------
    const IMPACT = ['damage', 'knockback', 'stun', 'root', 'slow', 'slow_speed'];
    const pair = (where, v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) || (bad(where, 'tem de ser [x, y]', 'must be [x, y]'), false);
    function simple(where, target, value, keys) {
        for (const key of keys) if (value[key] !== undefined) {
            const before = target[camel(key)], now = value[key];
            if (typeof before === 'number' && typeof now === 'boolean') target[camel(key)] = Number(now);
            else if (typeof before !== typeof now || typeof now === 'number' && !Number.isFinite(now)) bad(`${where}.${key}`, `tem de ser do tipo ${typeof before}`, `must be a ${typeof before}`);
            else target[camel(key)] = now;
        }
    }
    function impact(where, value, before) {
        if (!only(where, value, IMPACT)) return before;
        const out = { ...before };
        simple(where, out, value, IMPACT.filter(k => k !== 'knockback'));
        if (value.knockback !== undefined && pair(`${where}.knockback`, value.knockback)) [out.kx, out.ky] = value.knockback;
        return out;
    }
    const ENV = ['gravity', 'acceleration', 'friction', 'air_control', 'max_fall', 'speed', 'jump'];
    function env(where, value = {}) {
        const out = Model.make.environment();
        if (!only(where, value, [...ENV, 'wind'])) return out;
        simple(where, out, value, ENV);
        if (value.wind !== undefined && pair(`${where}.wind`, value.wind)) [out.windX, out.windY] = value.wind.map(v => Math.abs(v) < 10 ? v * 16 : v); // até 10 são quadrados por segundo, como as outras medidas: em pontos não se notava
        return out;
    }
    function body(where, thing, value, frame) {
        if (value.body !== undefined) { if (pair(`${where}.body`, value.body)) thing.body = { w: value.body[0], h: value.body[1] }; }
        else if (value.image !== undefined && frame) { const a = Model.asset(model, frame.image); thing.body = { w: Math.max(4, Math.round(a.w / frame.n * thing.size * 0.7)), h: Math.max(4, Math.round(a.h * thing.size * 0.8)) }; }
    }
    const one = (where, value, list) => { const i = list.indexOf(value); if (i < 0) bad(where, `tem de ser ${list.join(', ')}`, `must be ${list.join(', ')}`); return Math.max(0, i); };

    // ---------- movimentos ----------
    const puffs = []; // partículas usadas: [onde, coisa, chave, nome]. Ligam-se no fim
    const pending = []; // projéteis usados, para confirmar no fim
    function moves(where, thing, value, isPlayer) {
        if (!isObject(value)) return bad(where, 'tem de ser { nome: {...} }', 'must be { name: {...} }');
        for (const [id, m] of Object.entries(value)) {
            const at = `${where}.${id}`, index = thing.moves.findIndex(x => x.id === id);
            if (m === null || m === false) { if (index >= 0) thing.moves.splice(index, 1); continue; }
            if (!only(at, m, ['name', 'key', 'where', 'cooldown', 'can_move', 'range', 'phase', 'anim', 'effects'])) continue;
            const own = Model.slug(id), move = index >= 0 ? thing.moves[index] : Model.make.move({ id: own, name: id, key: 'JKLUIO'[thing.moves.length] ?? 'J', anim: { ...thing.anims.idle, loop: false } });
            if (Object.keys(thing.anims).includes(own) || ['idle', 'run', 'jump', 'fall', 'hurt', 'win', 'wall', 'die'].includes(own)) bad(at, 'esse nome já é o de uma animação', 'that name is already an animation');
            simple(at, move, m, ['name', 'key', 'cooldown', 'can_move', 'range', 'phase']);
            if (m.key !== undefined && !isPlayer) bad(`${at}.key`, 'só o boneco usa teclas', 'only the player uses keys');
            if (m.range !== undefined && isPlayer) bad(`${at}.range`, 'só os inimigos usam range', 'only enemies use range');
            if (m.phase !== undefined && isPlayer) bad(`${at}.phase`, 'só os bosses usam phase', 'only bosses use phase');
            if (m.where !== undefined) move.where = one(`${at}.where`, m.where, WHERE);
            if (m.anim !== undefined) move.anim = { ...anim(`${at}.anim`, m.anim, move.anim), loop: false };
            if (m.effects !== undefined && only(`${at}.effects`, m.effects, Object.keys(m.effects ?? {}))) {
                move.effects = [];
                for (const [frame, e] of Object.entries(m.effects)) {
                    const spot = `${at}.effects.${frame}`, n = Number(frame);
                    if (!Number.isInteger(n) || n < 0 || n >= move.anim.frames.length) { bad(spot, `a animação só tem os quadros 0 a ${move.anim.frames.length - 1}`, `the animation only has frames 0 to ${move.anim.frames.length - 1}`); continue; }
                    if (!only(spot, e, ['hitbox', ...IMPACT, 'projectile', 'at', 'velocity', 'particles', 'sound'])) continue;
                    const effect = Model.make.effect(impact(spot, Object.fromEntries(Object.entries(e).filter(([k]) => IMPACT.includes(k))), Model.make.impact()));
                    if (e.hitbox !== undefined) { if (Array.isArray(e.hitbox) && e.hitbox.length === 4) { effect.hits = true; [effect.x, effect.y, effect.w, effect.h] = e.hitbox; } else bad(`${spot}.hitbox`, 'tem de ser [x, y, largura, altura], a contar dos pés', 'must be [x, y, width, height], from the feet'); }
                    if (e.projectile !== undefined) { effect.projectile = e.projectile; pending.push([`${spot}.projectile`, e.projectile]); }
                    if (e.at !== undefined && pair(`${spot}.at`, e.at)) [effect.px, effect.py] = e.at;
                    if (e.velocity !== undefined && pair(`${spot}.velocity`, e.velocity)) { effect.moves = true; [effect.vx, effect.vy] = e.velocity; }
                    if (e.particles !== undefined) puffs.push([`${spot}.particles`, effect, 'particles', e.particles]);
                    if (e.sound !== undefined) effect.sound = sound(`${spot}.sound`, e.sound);
                    move.effects[n] = effect;
                }
            }
            move.effects = Array.from({ length: move.anim.frames.length }, (_, i) => move.effects[i] ?? Model.make.effect());
            if (index < 0) thing.moves.push(move);
        }
    }
    function anims(where, thing, value) {
        if (value.image !== undefined) thing.anims = { idle: anim(where, Object.fromEntries(['image', 'frames', 'fps'].filter(k => value[k] !== undefined).map(k => [k, value[k]])), thing.anims.idle) };
        if (value.anims !== undefined && only(`${where}.anims`, value.anims, ['idle', 'run', 'jump', 'fall', 'wall', 'hurt', 'win', 'die'])) for (const [key, a] of Object.entries(value.anims)) thing.anims[key] = anim(`${where}.anims.${key}`, a, thing.anims[key]);
    }

    // ---------- boneco ----------
    if (recipe.player !== undefined) {
        const p = recipe.player, numbers = ['health', 'speed', 'size', 'jump', 'jump_time', 'extra_jumps', 'wall_jump', 'wall_slide', 'safe_time', 'faces_left'];
        if (only('player', p, [...numbers, 'body', 'image', 'frames', 'fps', 'anims', 'moves'])) {
            anims('player', model.player, p);
            simple('player', model.player, p, numbers);
            body('player', model.player, p, model.player.anims.idle.frames[0]);
            if (p.moves !== undefined) moves('player.moves', model.player, p.moves, true);
        }
    }
    // ---------- inimigos, armadilhas, objetos, projéteis e mundos ----------
    const GROUPS = {
        enemies: { simple: ['name', 'health', 'speed', 'size', 'faces_left', 'sight', 'wave', 'stompable', 'boss', 'phases', 'rage'], more: ['behaviour', 'contact', 'hurt_sound', 'die_sound', 'anims', 'moves'] },
        traps: { simple: ['name', 'size', 'hits_enemies', 'moves', 'speed', 'time_on', 'time_off', 'closes', 'reopens'], more: ['impact', 'off', 'sound'] },
        props: { simple: ['name', 'size', 'front', 'moves', 'speed', 'pause', 'turns'], more: ['solid'] },
        projectiles: { simple: ['name', 'size', 'speed', 'angle', 'gravity', 'lifetime', 'pierces', 'bounces', 'spin'], more: ['impact', 'trail'] }
    };
    for (const [group, { simple: keys, more }] of Object.entries(GROUPS)) if (recipe[group] !== undefined && only(group, recipe[group], Object.keys(recipe[group] ?? {}))) for (const [id, value] of Object.entries(recipe[group])) {
        const where = `${group}.${id}`, list = model[group], index = list.findIndex(x => x.id === id);
        if (!/^[a-z][a-z0-9_]*$/.test(id)) { bad(where, 'o nome só pode ter letras minúsculas, números e _', 'the name can only have lowercase letters, numbers and _'); continue; }
        if (!only(where, value, ['from', ...keys, ...more, 'body', 'image', 'frames', 'fps'])) continue;
        const source = list.find(x => x.id === (value.from ?? (index >= 0 ? id : DEFAULTS[group])));
        if (!source) { bad(`${where}.from`, `não há “${value.from}”. Há: ${list.map(x => x.id).join(', ')}`, `there is no “${value.from}”. There are: ${list.map(x => x.id).join(', ')}`); continue; }
        const thing = { ...structuredClone(source), id, name: index >= 0 && !value.from ? source.name : id[0].toUpperCase() + id.slice(1).replaceAll('_', ' ') };
        if (group === 'enemies') anims(where, thing, value);
        else if (value.image !== undefined || value.fps !== undefined) thing.anim = anim(where, Object.fromEntries(['image', 'frames', 'fps'].filter(k => value[k] !== undefined).map(k => [k, value[k]])), thing.anim);
        simple(where, thing, value, keys);
        body(where, thing, value, (thing.anims?.idle ?? thing.anim).frames[0]);
        if (value.behaviour !== undefined) thing.behaviour = one(`${where}.behaviour`, value.behaviour, BEHAVIOURS);
        if (value.contact !== undefined) thing.contact = value.contact === false ? null : impact(`${where}.contact`, value.contact === true ? {} : value.contact, thing.contact ?? Model.make.impact());
        if (value.impact !== undefined) thing.impact = impact(`${where}.impact`, value.impact, thing.impact);
        if (value.off !== undefined) thing.off = anim(`${where}.off`, value.off, thing.off);
        if (value.solid !== undefined) thing.solid = one(`${where}.solid`, value.solid, [false, true, 'top']);
        if (value.trail !== undefined) puffs.push([`${where}.trail`, thing, 'trail', value.trail]);
        for (const key of ['hurt_sound', 'die_sound', 'sound']) if (value[key] !== undefined) thing[camel(key)] = sound(`${where}.${key}`, value[key]);
        if (group === 'enemies' && value.moves !== undefined) moves(`${where}.moves`, thing, value.moves, false);
        if (index >= 0) list[index] = thing; else list.push(thing);
    }
    for (const [where, id] of pending) if (!model.projectiles.some(p => p.id === id)) bad(where, `não há o projétil “${id}”. Há: ${model.projectiles.map(p => p.id).join(', ')}`, `there is no projectile “${id}”. There are: ${model.projectiles.map(p => p.id).join(', ')}`);
    if (recipe.worlds !== undefined && only('worlds', recipe.worlds, Object.keys(recipe.worlds ?? {}))) for (const [id, value] of Object.entries(recipe.worlds)) {
        const where = `worlds.${id}`, source = model.worlds.find(w => w.id === (value?.from ?? DEFAULTS.worlds));
        if (!/^[a-z][a-z0-9_]*$/.test(id)) { bad(where, 'o nome só pode ter letras minúsculas, números e _', 'the name can only have lowercase letters, numbers and _'); continue; }
        if (!only(where, value, ['from', 'name', 'tiles', 'sky', 'far', 'near']) || !source) { if (!source) bad(`${where}.from`, 'esse mundo não existe', 'that world doesn\'t exist'); continue; }
        const world = { ...source, id, name: value.name ?? id };
        for (const part of ['tiles', 'sky', 'far', 'near']) if (value[part] !== undefined) {
            const a = asset(`${where}.${part}`, value[part], 'image');
            if (a && part === 'tiles' && !a.file?.startsWith('?') && (a.w !== 64 || a.h !== 96)) bad(`${where}.tiles`, 'tem de ter 64 por 96', 'must be 64 by 96');
            if (a) world[part] = a.id;
        }
        model.worlds = [...model.worlds.filter(w => w.id !== id), world];
    }
    for (const id of ['coin', 'exit', 'checkpoint']) if (recipe[id] !== undefined && only(id, recipe[id], ['image', 'frames', 'fps', 'size', ...(id === 'checkpoint' ? ['off'] : [])])) {
        const { size, off, ...rest } = recipe[id];
        if (size !== undefined) model[id].size = size;
        if (Object.keys(rest).length) model[id].anim = anim(id, rest, model[id].anim);
        if (off !== undefined) model[id].off = anim(`${id}.off`, off, model[id].off);
        else if (rest.image !== undefined) model[id].off = model[id].off && Model.make.anim(model[id].anim.frames.slice(0, 1));
    }

    // ---------- níveis ----------
    const isWorld = (where, id) => model.worlds.some(w => w.id === id) || (bad(where, `não há o mundo “${id}”. Há: ${model.worlds.map(w => w.id).join(', ')}`, `there is no world “${id}”. There are: ${model.worlds.map(w => w.id).join(', ')}`), false);
    const world = recipe.world !== undefined && isWorld('world', recipe.world) ? recipe.world : 'forest';
    model.levels.forEach(l => { l.world = world; });
    const find = ref => { for (const [group, type] of Object.entries(KINDS)) if (model[group].some(x => x.id === ref)) return [type, ref]; return ['player', 'exit', 'coin', 'checkpoint'].includes(ref) ? [ref] : null; };
    if (recipe.levels !== undefined) {
        if (!Array.isArray(recipe.levels) || !recipe.levels.length) bad('levels', 'tem de ser uma lista com pelo menos um nível', 'must be a list with at least one level');
        else model.levels = recipe.levels.map((l, i) => {
            const where = `levels[${i}]`, out = { title: String(l?.title ?? i + 1), world, music: Model.make.sound(), tiles: [], objects: [], zones: [], env: Model.make.environment(), particles: '' };
            if (!only(where, l, ['title', 'world', 'map', 'legend', 'physics', 'env', 'zones', 'particles', 'music'])) return out;
            if (l.particles !== undefined) puffs.push([`${where}.particles`, out, 'particles', l.particles]);
            if (l.world !== undefined && isWorld(`${where}.world`, l.world)) out.world = l.world;
            for (const key of ['env', 'physics']) if (l[key] !== undefined) out.env = env(`${where}.${key}`, l[key]); // é o mesmo: env é o nome antigo
            if (l.music !== undefined) out.music = sound(`${where}.music`, l.music, 'music');
            if (!Array.isArray(l.map) || !l.map.length || !l.map.every(r => typeof r === 'string')) { bad(`${where}.map`, 'tem de ser uma lista de linhas de texto', 'must be a list of text rows'); return out; }
            const width = Math.max(20, ...l.map.map(r => r.length)), above = Math.max(0, 12 - l.map.length), rows = [...Array(above).fill(''), ...l.map].map(r => r.replaceAll(' ', '.').padEnd(width, '.')), legend = {};
            for (const [letter, v] of Object.entries(l.legend ?? {})) {
                const spot = `${where}.legend.${letter}`, value = typeof v === 'string' ? { use: v } : v;
                if (letter.length !== 1 || '.#= '.includes(letter)) { bad(spot, 'tem de ser uma letra só, e não . # ou =', 'must be a single character, and not . # or ='); continue; }
                if (!only(spot, value, ['use', 'dx', 'dy', 'delay', 'to'])) continue;
                const found = find(value.use);
                if (!found) { bad(`${spot}.use`, `não há “${value.use}”`, `there is no “${value.use}”`); continue; }
                const to = { next: -1, end: 0 }[value.to ?? 'next'] ?? value.to;
                if (!Number.isInteger(to)) bad(`${spot}.to`, 'tem de ser next, end ou o número de um nível', 'must be next, end or a level number');
                legend[letter] = { type: found[0], ref: found[1] ?? '', dx: value.dx ?? 0, dy: value.dy ?? 0, to, ...(value.delay && { delay: value.delay }) };
            }
            for (const [letter, [type, ref = '']] of Object.entries({ ...Model.create.letters, ...MORE_LETTERS })) legend[letter] ??= { type, ref, dx: 0, dy: 0, to: -1 };
            out.tiles = rows.map((row, y) => row.replace(/[^.#=]/g, (letter, x) => {
                if (Object.hasOwn(legend, letter)) out.objects.push({ ...legend[letter], x, y });
                else bad(`${where}.map`, `a letra “${letter}” (linha ${y - above + 1}, coluna ${x + 1}) não está na legenda`, `the character “${letter}” (row ${y - above + 1}, column ${x + 1}) isn't in the legend`);
                return '.';
            }));
            out.zones = (l.zones ?? []).map((z, n) => {
                const spot = `${where}.zones[${n}]`;
                if (!only(spot, z, ['name', 'x', 'y', 'w', 'h', 'physics', 'particles', 'env']) || !['x', 'y', 'w', 'h'].every(k => Number.isFinite(z[k]))) { bad(spot, 'precisa de x, y, w e h, em quadrados do mapa', 'needs x, y, w and h, in map tiles'); return null; }
                const zone = { name: z.name ?? `Zone ${n + 1}`, x: z.x, y: z.y + above, w: z.w, h: z.h, env: z.physics !== undefined ? env(`${spot}.physics`, z.physics) : env(`${spot}.env`, z.env), particles: '' };
                if (z.particles !== undefined) puffs.push([`${spot}.particles`, zone, 'particles', z.particles]);
                return zone;
            }).filter(Boolean);
            return out;
        });
    }

    // ---------- partículas ----------
    const PARTICLE = ['name', 'color', 'color_end', 'amount', 'size', 'size_end', 'life', 'speed', 'angle', 'spread', 'gravity', 'area', 'spin', 'fade'];
    if (recipe.particles !== undefined && only('particles', recipe.particles, Object.keys(recipe.particles ?? {}))) for (const [id, value] of Object.entries(recipe.particles)) {
        const where = `particles.${id}`, index = model.particles.findIndex(p => p.id === id), source = model.particles.find(p => p.id === (value?.from ?? id));
        if (value === null || value === false) { if (index >= 0) model.particles.splice(index, 1); continue; }
        if (!/^[a-z][a-z0-9_]*$/.test(id)) { bad(where, 'o nome só pode ter letras minúsculas, números e _', 'the name can only have lowercase letters, numbers and _'); continue; }
        if (!only(where, value, ['from', 'shape', 'image', 'on', ...PARTICLE])) continue;
        if (value.from !== undefined && !source) { bad(`${where}.from`, `não há “${value.from}”. Há: ${model.particles.map(p => p.id).join(', ')}`, `there is no “${value.from}”. There are: ${model.particles.map(p => p.id).join(', ')}`); continue; }
        const p = { ...(source ? structuredClone(source) : Model.make.particle(id, id)), id };
        if (index < 0) Object.assign(p, { name: id[0].toUpperCase() + id.slice(1).replaceAll('_', ' '), on: [] });
        if (value.color !== undefined && value.color_end === undefined) p.colorEnd = value.color;
        simple(where, p, value, PARTICLE);
        for (const key of ['color', 'colorEnd']) if (!/^#[0-9a-f]{6}$/i.test(p[key])) bad(`${where}.color`, 'tem de ser "#rrggbb"', 'must be "#rrggbb"');
        if (!(p.life > 0)) bad(`${where}.life`, 'tem de ser maior do que 0', 'must be greater than 0');
        if (value.shape !== undefined) one(`${where}.shape`, value.shape, ['square', 'circle', 'line', 'image']), p.shape = value.shape;
        if (value.image !== undefined) { p.shape = 'image'; p.image = anim(where, { image: value.image, frames: 1 }, null)?.frames[0] ?? null; if (value.size === undefined) p.size = 10; }
        if (value.on !== undefined) { if (Array.isArray(value.on)) { p.on = value.on; for (const e of p.on) one(`${where}.on`, e, Model.MOMENTS); } else bad(`${where}.on`, 'tem de ser uma lista', 'must be a list'); }
        if (index >= 0) model.particles[index] = p; else model.particles.push(p);
    }
    for (const [where, target, key, id] of puffs) model.particles.some(p => p.id === id) ? target[key] = id : bad(where, `não há as partículas “${id}”. Há: ${model.particles.map(p => p.id).join(', ')}`, `there are no “${id}” particles. There are: ${model.particles.map(p => p.id).join(', ')}`);

    // ---------- ecrãs, sons e teclas ----------
    for (const s of Object.values(model.screens)) s.background.world = model.levels[0].world;
    if (recipe.screens !== undefined && only('screens', recipe.screens, Object.keys(model.screens))) for (const [id, s] of Object.entries(recipe.screens)) {
        const where = `screens.${id}`, screen = model.screens[id];
        if (!screen || !only(where, s, ['world', 'color', 'image', 'dim', 'music'])) continue;
        if (s.world !== undefined && isWorld(`${where}.world`, s.world)) Object.assign(screen.background, { kind: 'world', world: s.world });
        if (s.color !== undefined) Object.assign(screen.background, { kind: 'color', color: s.color });
        if (s.image !== undefined) { const a = asset(`${where}.image`, s.image, 'image'); if (a) Object.assign(screen.background, { kind: 'image', image: a.id }); }
        if (s.dim !== undefined) screen.background.dim = s.dim;
        if (s.music !== undefined) screen.music = sound(`${where}.music`, s.music, 'music');
    }
    const style = Object.keys(model.style).map(k => k.replace(/[A-Z]/g, c => '_' + c.toLowerCase()));
    if (recipe.style !== undefined && only('style', recipe.style, style)) simple('style', model.style, recipe.style, style);
    if (recipe.volumes !== undefined && only('volumes', recipe.volumes, Object.keys(model.volumes))) simple('volumes', model.volumes, recipe.volumes, Object.keys(model.volumes));
    if (recipe.keys !== undefined && only('keys', recipe.keys, Object.keys(model.keys))) simple('keys', model.keys, recipe.keys, Object.keys(model.keys));
    if (recipe.sounds !== undefined && only('sounds', recipe.sounds, Object.keys(Model.EVENTS))) for (const [event, value] of Object.entries(recipe.sounds)) model.sounds[event] = sound(`sounds.${event}`, value, Model.EVENTS[event]?.toLowerCase());

    // ---------- o que impede o jogo de funcionar ----------
    if (!problems.length) {
        const n = v => v.n !== undefined ? `levels[${v.n - 1}]` : v.name ?? 'player';
        const TEXTS = { one_player: ['tem de haver um P (o começo), e só um', 'there must be exactly one P (the start)'], one_goal: ['falta um F (a saída)', 'there is no F (the exit)'], no_ground: ['falta o chão', 'there is no ground'], bad_exit: ['uma saída leva a um nível que não existe', 'an exit leads to a missing level'],
            no_idle: ['falta a animação idle', 'the idle animation is missing'], no_frames: ['falta uma imagem', 'an image is missing'], many_moves: ['no máximo 6 movimentos', 'at most 6 moves'] };
        for (const [key, v] of Model.problems(model)) bad(n(v), ...TEXTS[key]);
    }
    if (!problems.length) model.levels.forEach((l, i) => { const missing = unreachable(model, l); if (missing) warnings.push(`levels[${i}]: ${say(`parece que não se consegue chegar ${missing.exit ? 'à saída' : `a ${missing.coins} moeda(s)`}. O mais longe a que se chega é a coluna ${missing.far + 1}`, `it looks like ${missing.exit ? "the exit can't be reached" : `${missing.coins} coin(s) can't be reached`}. The furthest reachable column is ${missing.far + 1}`)}`); });
    return { model, problems, warnings };
}

/** Uma conta por alto: até onde se chega a andar e a saltar. Só avisa quando é mesmo longe demais, por isso não substitui jogar. */
function unreachable(model, level, strict = false) { // strict: só conta o que dá de certeza, sem folga, sem impulsos e sem saltar em cima de inimigos
    const p = model.player, { tiles, objects, env } = level, width = tiles[0].length, height = tiles.length, zones = level.zones.map(z => z.env);
    const best = key => Math.max(env[key], ...zones.map(z => z[key])), least = key => Math.min(env[key], ...zones.map(z => z[key]));
    if (p.wallJump || p.moves.some(m => m.effects.some(e => e.moves && e.vy < 0))) return null; // sobe-se de maneiras que esta conta não vê
    const jumps = 1 + p.extraJumps, up = p.jump * best('jump') * (1 + 0.8 * p.extraJumps) + (strict ? 0.1 : 0.8);
    const dash = strict ? 0 : Math.max(0, ...p.moves.map(m => m.effects.reduce((s, e) => s + (e.moves ? Math.abs(e.vx) / 16 / m.anim.fps : 0), 0)));
    const speed = p.speed * best('speed') + Math.max(Math.abs(env.windX), ...zones.map(z => Math.abs(z.windX))) / 16, half = p.jumpTime * Math.sqrt(best('jump') / Math.max(0.05, least('gravity'))), across = speed * half * 2 * jumps + dash + (strict ? 0.5 : 2);
    const stand = new Set(), key = (x, y) => y * width + x, solid = (x, y) => '#='.includes(tiles[y]?.[x] ?? '.');
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (tiles[y][x] !== '#' && solid(x, y + 1)) stand.add(key(x, y));
    const bouncy = objects.filter(o => o.type === 'enemy' && model.enemies.find(e => e.id === o.ref)?.stompable), blocks = objects.filter(o => o.type === 'prop' && model.props.find(q => q.id === o.ref)?.solid);
    for (const o of [...blocks, ...(strict ? [] : bouncy)]) {
        const w = Math.ceil((model.props.find(q => q.id === o.ref)?.body.w ?? 16) / 32), steps = Math.max(1, Math.ceil(Math.hypot(o.dx, o.dy)));
        for (let s = 0; s <= steps; s++) for (let k = -w; k <= w; k++) {
            const x = Math.round(o.x + o.dx * s / steps) + k, y = Math.round(o.y + o.dy * s / steps) - 1;
            if (x >= 0 && x < width && y >= 0 && y < height) stand.add(key(x, y));
        }
    }
    const start = objects.find(o => o.type === 'player'), seen = new Set(), queue = [];
    const visit = (x, y) => { if (!seen.has(key(x, y))) { seen.add(key(x, y)); queue.push([x, y]); } };
    for (let y = start.y; y < height; y++) if (stand.has(key(start.x, y))) { visit(start.x, y); break; }
    // a subir, só se toca lá em cima quando já se passou o meio do salto: sobra menos tempo para o lado
    const reach = (dx, dy) => dy >= -up && Math.abs(dx) <= across - (dy < 0 ? speed * half * (1 - Math.sqrt(1 + dy / up)) : 0) + Math.max(0, dy) * speed * half / Math.max(1, p.jump) ; // cair dá mais tempo
    const spots = [...stand].map(k => [k % width, Math.floor(k / width)]);
    for (let i = 0; i < queue.length; i++) { const [x, y] = queue[i]; for (const [a, b] of spots) if (!seen.has(key(a, b)) && reach(a - x, b - y)) visit(a, b); }
    const near = o => queue.some(([x, y]) => reach(o.x - x, o.y - y - 1)), far = Math.max(0, ...queue.map(([x]) => x));
    if (!objects.some(o => o.type === 'exit' && near(o))) return { exit: true, far };
    const coins = objects.filter(o => o.type === 'coin' && !near(o)).length;
    return coins ? { coins, far } : null;
}
return { read, unreachable };
})();
