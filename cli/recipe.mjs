// Lê a descrição no comando: o trabalho está em ui/recipe.js, e aqui só se procuram as imagens e os sons no disco.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { sizeOf } from './media.mjs';
import '../ui/tileset.js';
import '../ui/model.js';
import '../ui/recipe.js';
import '../ui/figures.js';
import '../ui/model3d.js';
import '../ui/recipe3d.js';

export const read = (recipe, folder, say) => recipe?.kind === '3d' ? Recipe3D.read(recipe, say, name => { const file = path.resolve(folder, name); return existsSync(file) ? file : null; }) : Recipe.read(recipe, name => {
    const file = path.resolve(folder, name);
    return existsSync(file) ? { file, size: /\.(png|jpe?g|webp)$/i.test(name) ? sizeOf(readFileSync(file)) : null } : null;
}, say);
export const { unreachable } = Recipe;
