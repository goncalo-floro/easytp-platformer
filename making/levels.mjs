// Escreve os níveis de exemplo. Uso: node making/levels.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import '../ui/levels.js';

const folder = new URL('../extras/example-levels/src/levels/', import.meta.url);
mkdirSync(folder, { recursive: true });
Levels.EXAMPLES.forEach((map, i) => {
    const wrong = Levels.problems(map);
    if (wrong.length) throw new Error(`Nível ${i + 1}: ${wrong}`);
    writeFileSync(new URL(`level_${i + 1}.tscn`, folder), Levels.scene(map, i + 1));
});
