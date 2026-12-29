// Abre num Chrome sem janela um jogo já pronto, joga um bocadinho do primeiro nível e diz se está bem. Não instala nada.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const wait = ms => new Promise(r => setTimeout(r, ms));
function chrome() {
    const env = process.env, kits = [env.PLAYWRIGHT_BROWSERS_PATH, path.join(env.HOME ?? '', '.cache/ms-playwright'), path.join(env.HOME ?? '', 'Library/Caches/ms-playwright'), path.join(env.LOCALAPPDATA ?? '', 'ms-playwright')].filter(p => p && existsSync(p)), own = kits.flatMap(p => readdirSync(p).filter(d => /^chromium-/.test(d)).flatMap(d => ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-win64/chrome.exe', 'chrome-win/chrome.exe', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium'].map(f => path.join(p, d, f))));
    return [env.CHROMIUM, ...own, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ...[env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(Boolean).flatMap(p => [path.join(p, 'Google/Chrome/Application/chrome.exe'), path.join(p, 'Microsoft/Edge/Application/msedge.exe')])].find(p => p && existsSync(p));
}
/** { problems, picture }. page é o index.html, levels quantos níveis tem. */
export async function attempt(page, picture) {
    const program = chrome(); if (!program || typeof WebSocket === 'undefined') return null;
    const home = mkdtempSync(path.join(tmpdir(), 'jogo-')), root = process.getuid?.() === 0 ? ['--no-sandbox'] : [], app = spawn(program, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--window-size=960,540', '--enable-unsafe-swiftshader', '--mute-audio', '--no-first-run', '--disable-background-networking', ...root, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] }), problems = [];
    let socket;
    try {
        const url = await new Promise((ok, no) => { let text = ''; app.stderr.on('data', d => { text += d; const m = /ws:\/\/\S+/.exec(text); if (m) ok(m[0]); }); app.on('exit', () => no(new Error('chrome'))); setTimeout(() => no(new Error('chrome')), 20000).unref(); });
        const [tab] = (await (await fetch(`http://${new URL(url).host}/json`)).json()).filter(t => t.type === 'page'); socket = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((ok, no) => { socket.onopen = ok; socket.onerror = no; });
        let id = 0; const asked = new Map(); socket.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { asked.get(m.id)?.(m.result); asked.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] ?? m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') problems.push(m.params.args.map(a => a.value ?? a.description).join(' ').split('\n')[0]); };
        const ask = (method, params = {}) => new Promise(ok => { asked.set(++id, ok); socket.send(JSON.stringify({ id, method, params })); }), read = async js => (await ask('Runtime.evaluate', { expression: js, returnByValue: true })).result?.value, shot = async () => (await ask('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data;
        await ask('Runtime.enable'); await ask('Page.enable'); await ask('Page.navigate', { url: `${pathToFileURL(page)}#level=1` });
        let text = null; for (let n = 0; n < 120; n++) { await wait(500); text = await read("document.getElementById('message') && (document.getElementById('message').hidden ? '' : document.getElementById('message').textContent)"); if (text === '' || text && !/^(A carregar|Loading|\.\.\.)/.test(text)) break; }
        if (text !== '') problems.push(text || 'index.html'); else {
            await wait(1500); const before = await shot(), key = type => ask('Input.dispatchKeyEvent', { type, key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
            await key('rawKeyDown'); await wait(900); const now = await shot(); await key('keyUp'); if (now === before) problems.push('ArrowRight');
            if (picture) writeFileSync(picture, Buffer.from(before, 'base64'));
        }
    } finally { socket?.close(); app.kill(); await wait(300); try { rmSync(home, { recursive: true, force: true }); } catch { /* o Chrome ainda está a fechar */ } }
    return { problems: [...new Set(problems)] };
}
