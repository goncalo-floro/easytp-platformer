// Escreve o jogo de exemplo, para quem usa só os comandos. Uso: node making/build.mjs
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../ui/tileset.js';
import '../ui/model.js';
import '../ui/godot.js';
import '../ui/pygame.js';

const extras = fileURLToPath(new URL('../extras/', import.meta.url));
const write = (folder, files) => {
    for (const [name, text] of Object.entries(files)) {
        const file = path.join(extras, folder, name);
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, text);
    }
};
for (const folder of ['example', 'language', 'example@pygame', 'language@pygame']) rmSync(path.join(extras, folder), { recursive: true, force: true });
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
