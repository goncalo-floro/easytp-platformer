// Escreve o jogo de exemplo, para quem usa só os comandos. Uso: node making/build.mjs
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../ui/tileset.js';
import '../ui/model.js';
import '../ui/godot.js';
import '../ui/pygame.js';
import '../ui/figures.js';
import '../ui/model3d.js';
import '../ui/godot3d.js';

const extras = fileURLToPath(new URL('../extras/', import.meta.url));
const write = (folder, files) => {
    for (const [name, text] of Object.entries(files)) {
        const file = path.join(extras, folder, name);
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, text);
    }
};
for (const folder of ['example', 'language', 'example@pygame', 'language@pygame', 'example@godot3d', 'language@godot3d', 'hero@godot3d']) rmSync(path.join(extras, folder), { recursive: true, force: true });
// O que tem textos é diferente em cada língua. O resto é igual.
const perLanguage = name => name.startsWith('src/ui/') || name === 'src/core/controls.tres' || name.startsWith('data/');
for (const language of ['pt', 'en']) {
    const model = Model.create(language);
    if (Model.problems(model).length) throw new Error(JSON.stringify(Model.problems(model)));
    // As opções do tool.json entram onde a interface poria os números, e o mundo escolhido no lugar da floresta.
    const files = Object.entries(Godot.build(model, { wrap: option => `{{${option}}}` })).map(([name, text]) =>
        [name, /src\/(levels\/level_|ui\/(main|won|lost))/.test(name) ? text.replaceAll('worlds/forest/', 'worlds/{{theme}}/').replaceAll('levels/forest_tiles', 'levels/{{theme}}_tiles') : text]);
    const data = Object.entries(Pygame.build(model, { wrap: option => `{{${option}}}` })).map(([name, text]) => [name, text.replace(/"(\{\{[a-z-]+\}\})"/g, '$1').replace('"world": "forest"', '"world": "{{theme}}"')]), isLevel = ([name]) => name.startsWith('data/levels/');
    write(`language@pygame/${language}`, Object.fromEntries(data.filter(file => !isLevel(file))));
    if (language === 'pt') write('example@pygame', Object.fromEntries(data.filter(isLevel))); // quem não quer o exemplo não fica com os níveis dele
    write(`language/${language}`, Object.fromEntries(files.filter(([name]) => perLanguage(name))));
    if (language === 'pt') write('example', Object.fromEntries(files.filter(([name]) => !perLanguage(name))));
}

// ---------- 3D: o exemplo, e o que é igual ao 2D ----------
const bases = fileURLToPath(new URL('../bases/', import.meta.url));
for (const file of ['.gitignore', 'src/core/audio_buses.tres', 'src/core/controls.gd', 'src/core/game.gd', 'src/core/settings.gd', 'src/core/sound.gd', 'src/core/sound_bank.gd', ...['boss', 'choice', 'counter', 'fullscreen', 'hearts', 'keys', 'levels', 'pause', 'screen', 'volume', 'wide'].map(n => `src/ui/${n}.gd`)]) cpSync(path.join(bases, 'godot', file), path.join(bases, 'godot3d', file));
for (const name of ['heart', 'heart_empty', 'coin']) cpSync(path.join(bases, '..', 'common', 'assets', 'sprites', `${name}.png`), path.join(bases, '..', 'common@godot3d', 'assets', 'sprites', `${name}.png`));
for (const language of ['pt', 'en']) {
    const model = Model3D.create(language);
    if (Model3D.problems(model).length || model.levels.some(l => Model3D.missed(model, l).length)) throw new Error('o exemplo em 3D não está bem');
    const files = Object.entries(Godot3D.build(model)), own = name => /^src\/(ui\/|core\/controls)/.test(name);
    write(`language@godot3d/${language}`, Object.fromEntries(files.filter(([name]) => own(name))));
    if (language === 'pt') write('example@godot3d', Object.fromEntries(files.filter(([name]) => !own(name) && name !== 'src/core/figures.tres')));
}
for (const hero of Figures.HEROES) {
    const model = Model3D.create('pt'); model.player.figure = hero;
    write(`hero@godot3d/${hero}`, { 'src/core/figures.tres': Godot3D.build(model)['src/core/figures.tres'] });
    cpSync(path.join(extras, 'hero', hero, 'assets', 'icon.png'), path.join(extras, 'hero@godot3d', hero, 'assets', 'icon.png'));
}

// ---------- o jogo já montado (godot3d.pck) tem de ser feito a partir disto, e não de uma versão mais antiga ----------
{
    const root = fileURLToPath(new URL('../', import.meta.url)), hash = createHash('sha256'), mark = path.join(root, 'making', 'engine3d.txt');
    for (const folder of ['bases/godot3d', 'common@godot3d']) for (const name of readdirSync(path.join(root, folder), { recursive: true }).map(n => n.replaceAll('\\', '/')).sort()) if (/\.(gd|gdshader|godot|tres|tscn)$/.test(name)) hash.update(name + readFileSync(path.join(root, folder, name), 'utf8').replaceAll('\r', ''));
    const now = hash.digest('hex');
    if (process.argv.includes('--engine')) writeFileSync(mark, now + '\n');
    else if (readFileSync(mark, 'utf8').trim() !== now) { console.error('O godot3d.pck está desatualizado: corre GODOT=caminho python making/engine.py 3d'); process.exitCode = 1; }
}
