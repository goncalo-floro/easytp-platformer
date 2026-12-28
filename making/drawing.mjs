// Traz da ferramenta Level Design o que lê uma imagem. Uso: node making/drawing.mjs ../easytp-leveldesign
import { copyFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const from = path.resolve(process.argv[2] ?? '../easytp-leveldesign', 'ui'), to = fileURLToPath(new URL('../ui/drawing/', import.meta.url));
for (const name of ['weights-1.js', 'weights-2.js', 'letters.js', 'words.js', 'reader.js']) copyFileSync(path.join(from, name), path.join(to, name));
for (const name of ['image.mjs', 'jpeg.cjs']) copyFileSync(path.join(from, '..', 'cli', name), path.join(to, '..', '..', 'cli', name)); // para o comando
