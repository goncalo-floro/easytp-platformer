// O motor do browser é grande demais para um plugin. O que faltar vem da release desta versão no GitHub, uma só vez, e confirma-se que é mesmo o certo.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

/** Devolve uma função que diz onde está cada ficheiro do motor. Lança um erro se não houver maneira de o ter. */
export async function engine(root, version, tell) {
    const own = path.join(root, 'ui', 'engine'), hashes = JSON.parse(readFileSync(path.join(own, 'sha256.json'), 'utf8')), good = (name, data) => createHash('sha256').update(data).digest('hex') === hashes[name];
    const keep = path.join(process.env.XDG_CACHE_HOME || path.join(homedir(), '.cache'), 'easytp', `platformer-${version}`), at = {}, from = `https://raw.githubusercontent.com/goncalo-floro/easytp-platformer/v${version}/ui/engine/`;
    const missing = Object.keys(hashes).filter(name => { const file = path.join(keep, name); if (existsSync(path.join(own, name))) return false; at[name] = file; return !existsSync(file) || !good(name, readFileSync(file)); });
    if (missing.length) { tell(from); mkdirSync(keep, { recursive: true }); }
    for (const name of missing) {
        let data;
        try { const r = await fetch(from + name); if (!r.ok) throw new Error(r.status); data = Buffer.from(await r.arrayBuffer()); }
        catch { data = execFileSync('curl', ['-fsSL', '--max-time', '180', from + name], { maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'] }); } // o fetch não usa o proxy da máquina, o curl usa
        if (!good(name, data)) throw new Error('sha256');
        writeFileSync(at[name], data);
    }
    return name => at[name] ?? path.join(own, name);
}
