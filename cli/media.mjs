// Imagens e sons sem browser: tamanhos, pontos de um PNG e amostras de um WAV.
import { deflateSync, inflateSync } from 'node:zlib';

/** [largura, altura] de um PNG, JPG ou WebP, ou null. */
export function sizeOf(b) {
    if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
    if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
        const kind = b.toString('latin1', 12, 16);
        if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
        if (kind === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, (v >>> 14 & 0x3fff) + 1]; }
        return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    }
    if (b[0] === 0xff && b[1] === 0xd8) for (let i = 2; i + 9 < b.length;) {
        if (b[i] !== 0xff) { i++; continue; }
        const mark = b[i + 1];
        if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
        i += mark === 0xff ? 1 : mark === 0x01 || mark >= 0xd0 && mark <= 0xd8 ? 2 : 2 + b.readUInt16BE(i + 2);
    }
    return null;
}

/** { w, h, data } com 4 bytes por ponto. */
export function readPng(b) {
    const [w, h] = sizeOf(b), depth = b[24], type = b[25], parts = [];
    let palette, clear;
    if (b.readUInt32BE(0) !== 0x89504e47 || b[28] || depth > 8 && depth !== 16) throw new Error('png');
    for (let i = 8; i < b.length;) {
        const size = b.readUInt32BE(i), kind = b.toString('latin1', i + 4, i + 8), body = b.subarray(i + 8, i + 8 + size);
        if (kind === 'IDAT') parts.push(body); else if (kind === 'PLTE') palette = body; else if (kind === 'tRNS') clear = body;
        i += 12 + size;
    }
    const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type], raw = inflateSync(Buffer.concat(parts)), step = Math.max(1, channels * depth >> 3), line = Math.ceil(w * channels * depth / 8), data = Buffer.alloc(w * h * 4);
    let before = Buffer.alloc(line);
    for (let y = 0; y < h; y++) {
        const filter = raw[y * (line + 1)], row = Buffer.from(raw.subarray(y * (line + 1) + 1, (y + 1) * (line + 1)));
        for (let x = 0; x < line; x++) {
            const a = x >= step ? row[x - step] : 0, up = before[x], c = x >= step ? before[x - step] : 0;
            const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c);
            row[x] += [0, a, up, a + up >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][filter];
        }
        before = row;
        const at = n => depth === 8 ? row[n] : depth === 16 ? row[n * 2] : row[n * depth >> 3] >> 8 - depth - n * depth % 8 & (1 << depth) - 1;
        const exact = n => depth === 16 ? row.readUInt16BE(n * 2) : at(n), light = n => depth < 8 ? at(n) * 255 / ((1 << depth) - 1) : at(n);
        for (let x = 0; x < w; x++) {
            const n = x * channels, o = (y * w + x) * 4;
            let color;
            if (type === 3) { const i = at(n); color = [palette[i * 3], palette[i * 3 + 1], palette[i * 3 + 2], clear?.[i] ?? 255]; }
            else if (type === 0 || type === 4) { const g = light(n); color = [g, g, g, type === 4 ? at(n + 1) : clear && exact(n) === clear.readUInt16BE(0) ? 0 : 255]; }
            else color = [at(n), at(n + 1), at(n + 2), type === 6 ? at(n + 3) : clear && [0, 1, 2].every(k => exact(n + k) === clear.readUInt16BE(k * 2)) ? 0 : 255];
            data.set(color, o);
        }
    }
    return { w, h, data };
}

export function writePng({ w, h, data }) {
    const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xEDB88320 : n >>> 1; return n >>> 0; });
    const chunk = (kind, body) => {
        const out = Buffer.alloc(12 + body.length);
        out.writeUInt32BE(body.length); out.write(kind, 4, 'latin1'); body.copy(out, 8);
        let c = ~0;
        for (const byte of out.subarray(4, 8 + body.length)) c = table[(c ^ byte) & 255] ^ c >>> 8;
        out.writeUInt32BE(~c >>> 0, 8 + body.length);
        return out;
    };
    const head = Buffer.alloc(13), rows = Buffer.alloc(h * (w * 4 + 1));
    head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
    for (let y = 0; y < h; y++) data.copy(rows, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
    return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

/** O ícone: um quadro de uma imagem ao meio de um quadrado de cantos redondos. */
export function icon(sheet, frame, count, side = 512) {
    const width = Math.floor(sheet.w / count), data = Buffer.alloc(side * side * 4), scale = side * 0.78 / Math.max(width, sheet.h), radius = side * 0.19;
    const left = (side - width * scale) / 2, top = (side - sheet.h * scale) / 2;
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
        const dx = Math.max(radius - x - 0.5, x + 0.5 - side + radius, 0), dy = Math.max(radius - y - 0.5, y + 0.5 - side + radius, 0);
        if (Math.hypot(dx, dy) > radius) continue;
        const color = [169, 224, 212], u = Math.floor((x - left) / scale), v = Math.floor((y - top) / scale);
        if (u >= 0 && u < width && v >= 0 && v < sheet.h) { const at = (v * sheet.w + frame * width + u) * 4, a = sheet.data[at + 3] / 255; for (let k = 0; k < 3; k++) color[k] = Math.round(sheet.data[at + k] * a + color[k] * (1 - a)); }
        data.set([...color, 255], (y * side + x) * 4);
    }
    return writePng({ w: side, h: side, data });
}

/** Um WAV com a forma do AudioBuffer do browser. */
export function readWav(b) {
    if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') throw new Error('wav');
    let format, data;
    for (let i = 12; i + 8 <= b.length;) {
        const kind = b.toString('latin1', i, i + 4), size = b.readUInt32LE(i + 4), body = b.subarray(i + 8, i + 8 + size);
        if (kind === 'fmt ') format = { type: body.readUInt16LE(0) === 0xfffe ? body.readUInt16LE(24) : body.readUInt16LE(0), channels: body.readUInt16LE(2), rate: body.readUInt32LE(4), bits: body.readUInt16LE(14) };
        if (kind === 'data') data = body;
        i += 8 + size + size % 2;
    }
    if (!format || !data || ![1, 3].includes(format.type)) throw new Error('wav');
    const bytes = format.bits / 8, count = Math.floor(data.length / bytes / format.channels), read = format.type === 3 ? at => bytes === 8 ? data.readDoubleLE(at) : data.readFloatLE(at) : bytes === 1 ? at => data[at] / 128 - 1 : at => data.readIntLE(at, bytes) / 2 ** (format.bits - 1);
    const channel = c => Float32Array.from({ length: count }, (_, i) => read((i * format.channels + c) * bytes));
    return { numberOfChannels: format.channels, sampleRate: format.rate, getChannelData: channel };
}
