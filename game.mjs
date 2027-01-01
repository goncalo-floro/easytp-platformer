#!/usr/bin/env node
// Faz um jogo a partir de uma descrição curta, sem abrir a interface. Uso: node game.mjs help
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { start } from './cli/help.mjs';
import { icon, readPng, readWav } from './cli/media.mjs';
import { engine } from './cli/engine.mjs';
import { read } from './cli/recipe.mjs';
import './ui/godot.js';
import './ui/godot3d.js';
import './ui/pygame.js';
import './ui/targets.js';
import './ui/film.js';
import './ui/engine.js';

let from; // onde está cada ficheiro do motor do browser
const ROOT = path.dirname(fileURLToPath(import.meta.url)), TOOL = JSON.parse(readFileSync(path.join(ROOT, 'tool.json'), 'utf8'));
const portuguese = /^pt/i.test(process.env.EASY_TEMPLATES_LANG || process.env.LC_ALL || process.env.LANG || Intl.DateTimeFormat().resolvedOptions().locale), say = (pt, en) => portuguese ? pt : en;
const stop = text => { console.error(text); process.exit(1); };
const hero = name => ({ ...Model.BUILTIN.player, file: path.join(ROOT, 'extras', 'hero', name, 'assets', 'sprites', 'player.png') });
const png = asset => { try { return readPng(readFileSync(asset.file)); } catch { return stop(`${asset.from ?? asset.name}: ${say('para isto a imagem tem de ser PNG. As outras só dão na interface.', 'the image must be PNG for this. Others only work in the interface.')}`); } };
// O que a interface pede ao browser, feito aqui com os ficheiros.
globalThis.Assets = {
    hero, pixels: async asset => png(asset).data, bytes: async asset => new Uint8Array(readFileSync(asset.file)),
    audio: async asset => { try { return readWav(readFileSync(asset.file)); } catch { return stop(`${asset.from}: ${say('para isto o som tem de ser WAV ou MP3. Os OGG só dão na interface.', 'the sound must be WAV or MP3 for this. OGG only works in the interface.')}`); } }
};

const walk = folder => !existsSync(folder) ? [] : readdirSync(folder, { recursive: true, withFileTypes: true }).filter(e => e.isFile() && !['.gitkeep', '.DS_Store'].includes(e.name)).map(e => path.relative(folder, path.join(e.parentPath ?? e.path, e.name)).split(path.sep).join('/'));

/** O mesmo que o Easy Templates faz: junta as pastas da base e das opções, e troca {{nome}} e as outras. */
export function skeleton(base, options, name, description) {
    const chosen = Object.fromEntries(Object.entries(TOOL.options).map(([id, o]) => [id, options[id] ?? o.default ?? { choice: Object.keys(o.choices ?? {})[0], number: o.min ?? 0 }[o.type] ?? false]));
    const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'projeto', values = { nome: name, slug, descricao: description, ...Object.fromEntries(Object.entries(chosen).map(([k, v]) => [k, String(v)])) };
    const render = (text, file = '') => text.replace(/\{\{\s*([a-z][a-z0-9-]*)\s*\}\}/g, (all, key) => !Object.hasOwn(values, key) ? all : /\.(json|toml|godot|tscn|tres|gd|cs|js|py)$/i.test(file) ? JSON.stringify(values[key]).slice(1, -1) : values[key]);
    const part = (...at) => { const folder = path.join(ROOT, ...at); return existsSync(`${folder}@${base}`) ? `${folder}@${base}` : folder; };
    const folders = [path.join(ROOT, 'bases', base), part('common'), ...Object.entries(chosen).flatMap(([id, v]) => TOOL.options[id].type === 'choice' ? [path.join(part('extras', id), v)] : v === true ? [part('extras', id)] : [])], files = {};
    for (const folder of folders) for (const file of walk(folder)) {
        const data = readFileSync(path.join(folder, file));
        files[render(file)] = data.length <= 1048576 && !data.includes(0) ? Buffer.from(render(data.toString('utf8'), file)) : data;
    }
    files['.easytp.json'] = Buffer.from(JSON.stringify({ tool: TOOL.id, version: TOOL.version, base, options: chosen }, null, 2) + '\n');
    return files;
}

/** Os ficheiros que vêm da descrição, e que o update volta a escrever. */
async function generated(recipe, folder, model, base, platforms, tested = false) {
    const files = {}, used = Object.values(model.assets), three = model.kind === '3d', frame = three ? null : model.player.anims.idle.frames[0], drawn = three ? null : Model.asset(model, frame.image), sheet = three ? {} : drawn.file ? drawn : frame.image === 'player' ? hero(model.hero) : { ...drawn, file: path.join(ROOT, 'common', drawn.path) };
    const picture = side => /\.png$/i.test(sheet.file ?? '') ? icon(readPng(readFileSync(sheet.file)), frame.i, frame.n, side) : readFileSync(path.join(ROOT, 'extras', 'hero', model.hero, 'assets', 'icon.png'));
    if (base === 'ready') {
        if (platforms.includes('windows')) files['windows/game/game.zip'] = Buffer.from(await Engine2D.pack(model));
        if (platforms.includes('web')) {
            const page = await Engine2D.web(model, async name => new Response(readFileSync(from(name))));
            files['browser/game.data.js'] = Buffer.from(await page.arrayBuffer()); files['browser/icon.png'] = picture(512);
            if (tested) files['browser/web-tests/tests.json'] = Buffer.from(Targets.tests(model.levels.length, model.language));
        }
        return files;
    }
    for (const [name, text] of Object.entries(base === 'pygame' ? Pygame.build(model) : { ...(three ? Godot3D : Godot).build(model), ...Targets.presets(platforms) })) files[name] = Buffer.from(text);
    for (const a of used) files[a.path] = readFileSync(a.file);
    files['assets/icon.png'] = picture(base === 'pygame' ? 128 : 512);
    files['platformer.json'] = Buffer.from(JSON.stringify(model, (key, value) => key === 'file' ? undefined : value));
    // A descrição vai no projeto, com os caminhos das cópias, para se poder continuar a partir dela.
    const moved = value => typeof value === 'string' ? used.find(a => a.file === path.resolve(folder, value))?.path ?? value : Array.isArray(value) ? value.map(moved) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, moved(v)])) : value;
    files['recipe.json'] = Buffer.from(JSON.stringify(moved(recipe), null, 2) + '\n');
    return files;
}

function load(file) {
    if (!file) stop(say('Diz qual é a descrição: recipe.json', 'Say which recipe: recipe.json'));
    let recipe;
    try { recipe = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { stop(`${file}: ${e.message}`); }
    const result = read(recipe, path.dirname(path.resolve(file)), say);
    for (const text of result.warnings) console.error(`${say('aviso', 'warning')}  ${text}`);
    if (result.problems.length) stop(result.problems.map(text => `${say('erro', 'error')}  ${text}`).join('\n'));
    const { model } = result, text = JSON.stringify({ ...model, assets: 0 });
    model.assets = Object.fromEntries(Object.entries(model.assets).filter(([id]) => text.includes(`"${id}"`)));
    return { recipe, model, folder: path.dirname(path.resolve(file)) };
}
function write(target, files) {
    for (const [name, data] of Object.entries(files)) {
        const file = path.join(target, ...name.split('/'));
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, data);
    }
}
const keep = (files, made) => { const mark = JSON.parse(files['.easytp.json']); files['.easytp.json'] = Buffer.from(JSON.stringify({ ...mark, generated: Object.keys(made) }, null, 2) + '\n'); };

/** De um desenho faz a descrição, e mostra o mapa. */
async function sketch(file, to, values, quiet) {
    if (!file || !existsSync(file)) stop(say('Diz qual é o desenho: node game.mjs draw desenho.jpg recipe.json', 'Say which drawing: node game.mjs draw drawing.jpg recipe.json'));
    const { draw } = await import('./cli/draw.mjs'), names = Object.fromEntries((values.names ?? []).flatMap(t => t.split(',')).map(t => t.split('=').map(x => x.trim())).filter(p => p.length === 2));
    let made; try { made = draw(readFileSync(file), { say, names, name: values.name, cols: values.cols ? Math.max(12, Math.min(200, +values.cols || 40)) : undefined }); } catch { stop(say(`Não consigo abrir ${file}. Dá um PNG ou um JPG`, `Can't open ${file}. Give a PNG or a JPG`)); }
    const { recipe, unknown, doubts, floor } = made, odd = Object.entries(unknown);
    if (existsSync(to)) stop(say(`Já existe ${to}`, `${to} already exists`));
    writeFileSync(to, JSON.stringify(recipe, null, 2) + '\n'); console.log(`${quiet ? '' : `${to}\n`}${recipe.levels[0].map.join('\n')}`);
    if (floor) console.error(say('aviso  o chão não tinha nome: usei a forma comprida que está por baixo', 'warning  the ground had no name: I used the long shape at the bottom'));
    if (odd.length) console.error(say(`aviso  não sei o que são: ${odd.map(([n, c]) => `${n} (${c})`).join(', ')}. Diz com --names "${odd[0][0]}=inimigo"`, `warning  I don't know what these are: ${odd.map(([n, c]) => `${n} (${c})`).join(', ')}. Say it with --names "${odd[0][0]}=enemy"`));
    if (doubts.length) console.error(say(`aviso  li mal: ${doubts.join(', ')}`, `warning  not sure I read: ${doubts.join(', ')}`));
    const { model } = load(to), { unreachable } = await import('./cli/recipe.mjs'); if (!unreachable(model, model.levels[0], true)) { const all = recipe.levels[0].map.join(''), n = l => all.split(l).length - 1, jump = recipe.player?.jump ?? 3; console.log(say(`Dá para apanhar tudo e chegar à saída, às vezes dando a volta por outra plataforma. ${n('o')} moedas, ${[...'wfpB'].reduce((s, l) => s + n(l), 0)} inimigos, saltos de ${jump} quadrados, 3 corações: cair tira um.`, `Everything can be collected, and the exit can be reached, sometimes by going round another platform. ${n('o')} coins, ${[...'wfpB'].reduce((s, l) => s + n(l), 0)} enemies, jumps of ${jump} tiles, 3 hearts: falling takes one.`)); }
}
/** Abre um jogo do browser, joga um bocadinho e diz se está bem. */
async function attempt(page, must) {
    const { attempt: play } = await import('./cli/try.mjs'), picture = must && path.join(path.dirname(page), '..', 'try.jpg'); let r; try { r = await play(path.resolve(page), picture); } catch (e) { r = { problems: [e.message] }; }
    if (!must && (!r || r.problems.includes('chrome'))) return; // sem browser, não há como ver
    if (!r) stop(say('Para isto é preciso Node 22 e o Chrome ou o Edge. O jogo abre-se com dois cliques no index.html.', 'This needs Node 22 and Chrome or Edge. The game opens with a double click on index.html.'));
    if (r.problems.length) stop(r.problems.map(t => `${say('erro', 'error')}  ${t}`).join('\n'));
    (must ? console.log : console.error)(say('OK: abre, começa o nível 1 e o personagem anda.', 'OK: it opens, level 1 starts and the character moves.') + (must ? say(` Imagem: ${path.normalize(picture)}`, ` Picture: ${path.normalize(picture)}`) : ''));
}

/** Com o Godot instalado, abre o projeto e corre cada nível sozinho. */
function runGodot(target) {
    const run = (...args) => spawnSync(process.env.GODOT || 'godot', ['--headless', '--path', target, ...args], { encoding: 'utf8', timeout: 180000 });
    if (run('--import').error) return; // sem Godot, não há como ver
    const { stdout, stderr } = run('res://src/check.tscn'), bad = `${stdout}\n${stderr}`.split('\n').filter(l => /SCRIPT ERROR|Parse Error|Failed loading/.test(l));
    if (bad.length || !/^OK/m.test(stdout)) stop(`${say('O Godot encontrou erros', 'Godot found mistakes')}:\n${bad.slice(0, 5).join('\n') || stdout.slice(-600)}`);
    console.error(say('OK: o Godot abriu o projeto e correu os níveis todos, sem erros.', 'OK: Godot opened the project and ran every level, without mistakes.'));
}

/** Vai buscar o motor do browser, se faltar. */
async function bring() {
    try { from = await engine(ROOT, TOOL.version, url => console.error(say(`A descarregar o motor do jogo, só desta vez (9 MB): ${url}`, `Downloading the game engine, just this once (9 MB): ${url}`))); } catch { stop(say('Não consegui descarregar o motor do jogo. Faz com --base godot ou pygame. Depois abre https://goncalo-floro.github.io/easytp-platformer/, escolhe “Abrir ou recomeçar”, abre o platformer.json do projeto e exporta “Já pronto a jogar”.', `Couldn't download the game engine. Use --base godot or pygame. Then open https://goncalo-floro.github.io/easytp-platformer/, choose “Open or start over”, open the project's platformer.json and export “Ready to play”.`)); }
}

// "Fase 2: O Regresso?" continua a ser o nome, mas a pasta não pode ter esses sinais
const folderName = name => String(name).replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').replace(/^(con|prn|aux|nul|com\d|lpt\d)$/i, '$1 1').slice(0, 80).trim();

/** Num jogo já pronto, a descrição também fica lá, para o mudar e para a Montra saber que níveis tem. */
function described(recipe, folder, model, target) {
    const used = Object.values(model.assets).map(a => a.file).filter(Boolean), moved = v => typeof v === 'string' ? used.includes(path.resolve(folder, v)) ? path.relative(target, path.resolve(folder, v)).split(path.sep).join('/') : v : Array.isArray(v) ? v.map(moved) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, moved(x)])) : v;
    return Buffer.from(JSON.stringify(moved(recipe), null, 2) + '\n');
}

async function main() {
    let { values, positionals: [command = 'help', file, where] } = start(ROOT, { '': ['RECIPE.md', 'FORMAT.md'], '3d': ['RECIPE3D.md', 'RECIPE3D.md'] }, { base: { type: 'string' }, for: { type: 'string' }, name: { type: 'string' }, names: { type: 'string', multiple: true }, cols: { type: 'string' }, 'no-tests': { type: 'boolean' } });
    if (command === 'draw') return sketch(file, where ?? 'recipe.json', values);
    if (command === 'check') { const { model } = load(file); return console.log(`OK: ${model.levels.length} ${say('níveis', 'levels')}${model.kind === '3d' && model.levels.every(l => !Model3D.missed(model, l).length) ? say('. Chega-se a todas as moedas, pontos de controlo e saídas', '. Every coin, checkpoint and exit can be reached') : ''}`); }
    if (command === 'new') {
        const drawn = /\.(png|jpe?g)$/i.test(file ?? '');
        if (drawn) { const at = path.join(mkdtempSync(path.join(tmpdir(), 'jogo-')), 'recipe.json'); await sketch(file, at, values, true); file = at; }
        const { recipe, model, folder } = load(file), three = model.kind === '3d', base = three && (values.base ?? 'godot') === 'godot' ? 'godot3d' : values.base ?? 'godot', can = Object.fromEntries(Targets.list((pt, en) => en, three).map(([id, , , list]) => [id, list]));
        can.ready = ['web', 'windows'];
        if (!can[base]) stop(say(`--base tem de ser ${Object.keys(can).join(', ')}`, `--base must be ${Object.keys(can).join(', ')}`));
        const platforms = (values.for ?? (base === 'ready' ? 'web' : 'windows,web')).split(',').filter(p => values.for || can[base].includes(p)), wrong = platforms.filter(p => !can[base].includes(p));
        if (wrong.length) stop(say(`--for ${wrong}: com ${base} podes usar ${can[base].join(',')}`, `--for ${wrong}: with ${base} you can use ${can[base].join(',')}`));
        const name = folderName(values.name ?? recipe.name ?? '') || say('O meu jogo', 'My game'), target = path.resolve(where ?? '.', name);
        if (existsSync(target)) stop(say(`Já existe ${target}. Para o atualizar: node game.mjs update ${file} "${target}"`, `${target} already exists. To update it: node game.mjs update ${file} "${target}"`));
        if (base === 'ready' && platforms.includes('web')) await bring();
        const program = three ? 'windows3d' : 'windows', onWindows = platforms.includes('windows') && existsSync(path.join(ROOT, 'extras', `${program}@${base}`));
        if (base === 'ready' && platforms.includes('windows') && !onWindows) stop(say('Esta cópia não traz o programa de Windows. Descarrega o repositório com git clone.', 'This copy doesn\'t include the Windows program. Get the repository with git clone.'));
        const tests = base === 'ready' && platforms.includes('web') && !values['no-tests'], files = skeleton(base, { tests, hero: model.hero, language: model.language === 'pt' ? 'pt' : 'en', example: false, [program]: onWindows, web: base === 'ready' && platforms.includes('web') }, name, recipe.description ?? ''), made = await generated(recipe, folder, model, base, platforms, tests);
        keep(files, made);
        if (base === 'ready') made['recipe.json'] = described(recipe, folder, model, target);
        write(target, { ...files, ...made });
        console.log(target);
        if (drawn) rmSync(path.dirname(file), { recursive: true, force: true });
        if (tests) await attempt(path.join(target, 'browser', 'index.html'));
        if (/^godot/.test(base)) runGodot(target);
        return;
    }
    if (command === 'try') {
        const page = [file, path.join(file ?? '', 'browser', 'index.html'), path.join(file ?? '', 'index.html')].find(p => p && existsSync(p) && /\.html$/.test(p)); if (!page) stop(say('Diz qual é a pasta de um jogo feito com --base ready', 'Say which folder has a game made with --base ready'));
        return attempt(page, true);
    }
    if (command === 'update') {
        const { recipe, model, folder } = load(file), asked = path.resolve(where ?? folder), inside = path.join(asked, folderName(values.name ?? recipe.name ?? '')), target = existsSync(path.join(asked, '.easytp.json')) || !existsSync(path.join(inside, '.easytp.json')) ? asked : inside; // também serve a pasta que se deu ao new
        let mark;
        try { mark = JSON.parse(readFileSync(path.join(target, '.easytp.json'), 'utf8')); } catch { stop(say(`${target} não é um projeto feito com esta ferramenta`, `${target} isn't a project made with this tool`)); }
        if (mark.tool !== TOOL.id || !mark.generated) stop(say('Só dá para atualizar projetos feitos com node game.mjs new', 'Only projects made with node game.mjs new can be updated'));
        if (mark.base === 'ready' && mark.options.web) await bring();
        const presets = mark.base === 'ready' ? ['windows', 'web'].filter(p => mark.options[p] || mark.options[`${p}3d`]) : mark.generated.filter(f => f.startsWith('build/') && f.endsWith('.gitkeep')).map(f => f.split('/')[1]), made = await generated(recipe, folder, model, mark.base, presets, mark.options.tests);
        if (mark.base === 'ready') made['recipe.json'] = described(recipe, folder, model, target);
        // As plataformas são da pessoa: o Godot guarda lá as escolhas que ela fizer.
        for (const name of Object.keys(made)) if (name === 'export_presets.cfg' || name.startsWith('build/')) delete made[name];
        const old = mark.generated.filter(f => !(f in made) && f !== 'export_presets.cfg' && !f.startsWith('build/') && /^(src|data|assets)\//.test(f) && !f.split('/').includes('..'));
        for (const name of old) rmSync(path.join(target, name), { force: true });
        write(target, { ...made, '.easytp.json': Buffer.from(JSON.stringify({ ...mark, generated: [...new Set([...mark.generated.filter(f => !old.includes(f)), ...Object.keys(made)])] }, null, 2) + '\n') });
        return console.log(`${target}: ${Object.keys(made).length} ${say('ficheiros escritos', 'files written')}, ${old.length} ${say('apagados', 'deleted')}`), mark.base === 'ready' && mark.options.web ? attempt(path.join(target, 'browser', 'index.html')) : /^godot/.test(mark.base) ? runGodot(target) : undefined;
    }
}
if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
