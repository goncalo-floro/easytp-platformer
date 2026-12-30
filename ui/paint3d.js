"use strict";
// Desenha o 3D num canvas normal: os bonecos de figures.js e os níveis. O jogo a sério corre no Godot; isto é só para o editor.
globalThis.Paint3D = (() => {
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k))); return `rgb(${f(n >> 16)} ${f(n >> 8 & 255)} ${f(n & 255)})`; };
  /** Uma vista: yaw roda à volta, pitch olha de cima, scale são os pontos de cada quadrado, e x, y o sítio do (0, 0, 0). */
  function view({ yaw = 0, pitch = .7, scale = 32, x = 0, y = 0 }) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    return { yaw, pitch, scale, x, y, cp, sp,
      /** O sítio (x, z) que está neste ponto do ecrã, a uma altura. */
      back(px, py, high) { const a = (px - x) / scale, b = ((py - y) / scale + high * cp) / sp; return [a * cy + b * sy, b * cy - a * sy]; },
      at(px, py, pz) { const a = px * cy - pz * sy, b = px * sy + pz * cy; return [x + a * scale, y + (b * sp - py * cp) * scale]; },
      deep: (px, py, pz) => (px * sy + pz * cy) * cp + py * sp, near: (dx, dz) => dx * sy + dz * cy };
  }
  const path = (g, points, fill, line) => { g.beginPath(); points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 1; g.stroke(); } };
  function block(g, v, x, y, z, w, h, d, color, turn = 0) {
    const c = Math.cos(turn), s = Math.sin(turn), p = (a, b, e) => v.at(x + a * w / 2 * c + e * d / 2 * s, y + b * h / 2, z - a * w / 2 * s + e * d / 2 * c);
    for (const [nx, nz, a] of [[s, c, [[-1, 1], [1, 1]]], [-s, -c, [[1, -1], [-1, -1]]], [c, -s, [[1, 1], [1, -1]]], [-c, s, [[-1, -1], [-1, 1]]]]) if (v.near(nx, nz) > .001) path(g, [p(a[0][0], 1, a[0][1]), p(a[1][0], 1, a[1][1]), p(a[1][0], -1, a[1][1]), p(a[0][0], -1, a[0][1])], shade(color, .72 + .14 * nz + .06 * nx));
    path(g, [p(-1, 1, -1), p(1, 1, -1), p(1, 1, 1), p(-1, 1, 1)], shade(color, 1.06));
  }
  /** Uma coisa inteira, com os pés em (x, y, z) e virada para turn. pose: { step, up } mexe as pernas. */
  function figure(g, v, thing, x, y, z, { turn = 0, w = 1, d = 1, alpha = 1, time = 0, run = 0 } = {}) {
    const list = Figures.LIST[thing.figure] ?? Figures.LIST.crate, k = list.stretch ? 1 : thing.size ?? 1, c = Math.cos(turn), s = Math.sin(turn), wide = list.stretch ? w : 1, deep = list.stretch ? d : 1, step = Math.sin(time * 13) * run;
    const parts = Figures.parts(thing).map(([shape, color, px, py, pz, sw, sh, sd, tag = "", tilt = 0, round = 0]) => {
      if (tag === "left") { py += Math.max(step, 0) * .12; pz += step * .2; } if (tag === "right") { py += Math.max(-step, 0) * .12; pz -= step * .2; }
      if (tag === "arm_left") pz -= step * .2; if (tag === "arm_right") pz += step * .2; if (tag === "head") py += Math.abs(step) * .05 + Math.sin(time * 2.5) * .012;
      px *= wide * k; py *= k; pz *= deep * k; sw *= wide * k; sh *= k; sd *= deep * k;
      const ax = x + px * c + pz * s, ay = y + py, az = z - px * s + pz * c;
      return { shape, color, ax, ay, az, sw, sh, sd, tilt, own: turn + round * Math.PI / 180, deep: v.deep(ax, ay, az) + (shape === "ball" ? Math.min(sw, sd) * .3 : 0) };
    }).sort((a, b) => a.deep - b.deep);
    g.save(); g.globalAlpha *= alpha;
    for (const p of parts) {
      const [cx, cy] = v.at(p.ax, p.ay, p.az), t = p.own + v.yaw, half = Math.hypot(p.sw / 2 * Math.cos(t), p.sd / 2 * Math.sin(t)), into = Math.hypot(p.sw / 2 * Math.sin(t), p.sd / 2 * Math.cos(t)), S = v.scale;
      if (p.shape === "box") { block(g, v, p.ax, p.ay, p.az, p.sw, p.sh, p.sd, p.color, p.own); continue; }
      if (p.shape === "ball") {
        const ry = Math.hypot(p.sh / 2 * v.cp, into * v.sp);
        g.save(); g.translate(cx, cy); g.rotate(-p.tilt * Math.PI / 180 * Math.cos(t)); const r = Math.max(half, ry) * S, light = g.createRadialGradient(-half * S * .35, -ry * S * .45, 0, 0, 0, r * 1.15);
        light.addColorStop(0, shade(p.color, 1.18)); light.addColorStop(.6, p.color); light.addColorStop(1, shade(p.color, .74)); g.fillStyle = light; g.beginPath(); g.ellipse(0, 0, Math.max(.4, half * S), Math.max(.4, ry * S), 0, 0, 7); g.fill(); g.restore(); continue;
      }
      if (p.shape === "disc") { const facing = Math.abs(Math.cos(t)); g.fillStyle = shade(p.color, .75); g.beginPath(); g.ellipse(cx + p.sd * S / 2 * Math.sin(t), cy, Math.max(p.sw / 2 * facing, p.sd / 2) * S, p.sh / 2 * v.cp * S + 1, 0, 0, 7); g.fill(); g.fillStyle = p.color; g.beginPath(); g.ellipse(cx, cy, Math.max(p.sw / 2 * facing, p.sd / 2) * S, p.sh / 2 * S * .96, 0, 0, 7); g.fill(); continue; }
      if (p.tilt && p.shape !== "disc") { // um cilindro ou um cone deitado: desenha-se de lado
        const lean = p.tilt * Math.PI / 180, up = [-Math.sin(lean) * Math.cos(p.own), Math.cos(lean), Math.sin(lean) * Math.sin(p.own)], ends = [1, -1].map(e => v.at(p.ax + up[0] * p.sh / 2 * e, p.ay + up[1] * p.sh / 2 * e, p.az + up[2] * p.sh / 2 * e)), dx = ends[0][0] - ends[1][0], dy = ends[0][1] - ends[1][1], long = Math.hypot(dx, dy) || 1, r = Math.max(p.sw, p.sd) / 2 * S, nx = -dy / long * r, ny = dx / long * r, tip = p.shape === "cone" ? 0 : 1;
        path(g, [[ends[0][0] + nx * tip, ends[0][1] + ny * tip], [ends[0][0] - nx * tip, ends[0][1] - ny * tip], [ends[1][0] - nx, ends[1][1] - ny], [ends[1][0] + nx, ends[1][1] + ny]], shade(p.color, .92)); continue;
      }
      const flat = into * v.sp * S, top = cy - p.sh / 2 * v.cp * S, low = cy + p.sh / 2 * v.cp * S, R = half * S, side = g.createLinearGradient(cx - R, 0, cx + R, 0);
      side.addColorStop(0, shade(p.color, 1.04)); side.addColorStop(1, shade(p.color, .7)); g.fillStyle = side; g.beginPath();
      if (p.shape === "cone") { g.moveTo(cx, top); g.lineTo(cx + R, low); g.ellipse(cx, low, R, flat, 0, 0, Math.PI); g.closePath(); g.fill(); continue; }
      g.moveTo(cx - R, top); g.lineTo(cx - R, low); g.ellipse(cx, low, R, flat, 0, Math.PI, 0, true); g.lineTo(cx + R, top); g.closePath(); g.fill(); g.fillStyle = shade(p.color, 1.08); g.beginPath(); g.ellipse(cx, top, R, flat, 0, 0, 7); g.fill();
    }
    g.restore();
  }
  /** Um quadradinho com a coisa ao meio, para as listas. */
  function thumb(g, thing, size = 32, time = 0) {
    const list = Figures.LIST[thing.figure] ?? Figures.LIST.crate, tall = Math.max(...list.parts.map(p => p[3] + p[6] / 2)), wide = Math.max(...list.parts.map(p => Math.abs(p[2]) + p[5] / 2)) * 2, scale = size * .86 / Math.max(tall, wide, .9);
    figure(g, view({ yaw: .5, pitch: .35, scale, x: size / 2, y: size * .52 + (tall / 2 + Math.min(0, tall - .1)) * scale * .94 }), { ...thing, size: 1 }, 0, 0, 0, { time });
  }
  /** As cores de um mundo, por trás de tudo. */
  function sky(g, w, h, world, above = false) {
    const low = world.around === 1 ? shade(world.skyLow, 1.45) : world.around === 2 ? mix(world.ground2, world.side, .45) : world.water, f = g.createLinearGradient(0, 0, 0, h), line = h * .56;
    if (above) { f.addColorStop(0, mix(low, world.skyLow, .55)); f.addColorStop(.55, low); g.fillStyle = f; g.fillRect(0, 0, w, h); return; } // de cima só se vê o que está em baixo
    f.addColorStop(0, world.skyTop); f.addColorStop(.56, world.skyLow); g.fillStyle = f; g.fillRect(0, 0, w, h);
    g.fillStyle = mix(world.hills, world.skyLow, .5); for (const [x, wide, tall] of world.around ? [[0, .3, .2], [.35, .36, .14], [.72, .3, .22], [1, .3, .16]] : [[.12, .16, .09], [.8, .22, .12]]) { g.beginPath(); g.ellipse(w * x, line, w * wide, h * tall, 0, Math.PI, 0); g.fill(); }
    const ground = g.createLinearGradient(0, line, 0, h); ground.addColorStop(0, world.skyLow); ground.addColorStop(.5, low); g.fillStyle = ground; g.fillRect(0, line, w, h - line);
  }
  const mix = (a, b, k) => { const n = c => c[0] === "#" ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\d.]+/g).map(Number), x = n(a), y = n(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(" ")})`; };
  /** Um nível inteiro: floors são os andares, de baixo para cima, cada um { tiles, thick }. things: [{ thing, x, y, z, w, d, turn, alpha }].
   * picks recebe os topos do andar active, para se saber onde está o rato. Os andares por cima dele ficam transparentes. plane é a altura em que se pinta no vazio. */
  function level(g, v, floors, world, things, { picks, grid = true, time = 0, active = 0, plane = 0 } = {}) {
    if (typeof floors[0] === "string") floors = [{ tiles: floors, thick: 0 }];
    const cells = [], height = (f, x, z) => { const c = floors[f].tiles[z]?.[x]; return !c || c === "." || c === "~" ? null : Model3D.heightOf(c); }, back = (x, z) => v.near(x, z);
    floors[0].tiles.forEach((row, z) => [...row].forEach((c, x) => cells.push({ x, z, deep: back(x, z) })));
    cells.sort((a, b) => a.deep - b.deep || a.x - b.x);
    const put = t => figure(g, v, t.thing, t.x, t.y, t.z, { turn: t.turn ?? 0, w: t.w, d: t.d, alpha: t.alpha ?? 1, time: time + t.x * .7 }), under = new Map(), waiting = [];
    // Uma coisa com um andar por cima desenha-se antes desse andar. As outras, depois do que está atrás delas
    for (const t of things) {
      const x = Math.round(t.x), z = Math.round(t.z);
      if (floors.some((f, i) => i && height(i, x, z) !== null && height(i, x, z) - f.thick >= t.y + .1)) { const k = `${x},${z}`; under.set(k, [...under.get(k) ?? [], t]); } else waiting.push({ ...t, deep: back(t.x, t.z) + .02 + Math.max(0, t.y) * .001 });
    }
    waiting.sort((a, b) => a.deep - b.deep);
    for (const { x, z, deep } of cells) {
      while (waiting.length && waiting[0].deep < deep - .55) put(waiting.shift());
      const top = (h, points = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) => points.map(([a, b]) => v.at(x + a, h, z + b)), hidden = (under.get(`${x},${z}`) ?? []).sort((a, b) => a.y - b.y);
      for (let f = 0; f < floors.length; f++) {
        const y = height(f, x, z), { thick } = floors[f], water = floors[f].tiles[z]?.[x] === "~";
        while (hidden.length && (y === null ? false : hidden[0].y < y)) put(hidden.shift());
        if (y === null) {
          if (f !== active && !water) continue;
          const spot = top(water ? .55 : f ? plane : 0);
          if (water) path(g, spot, world.water); else if (grid) path(g, spot, f ? "rgb(255 255 255 / .06)" : "rgb(255 255 255 / .1)", `rgb(255 255 255 / ${f ? .3 : .45})`);
          if (f === active) picks?.push({ x, z, y: null, spot });
          continue;
        }
        const old = g.globalAlpha; if (f > active) g.globalAlpha = old * .28;
        for (const [nx, nz, a, b] of [[0, 1, [-.5, .5], [.5, .5]], [0, -1, [.5, -.5], [-.5, -.5]], [1, 0, [.5, .5], [.5, -.5]], [-1, 0, [-.5, -.5], [-.5, .5]]]) {
          if (v.near(nx, nz) <= .001) continue;
          const next = height(f, x + nx, z + nz), light = nz ? 1 : .86, face = (h0, h1, color) => h0 > h1 && path(g, [v.at(x + a[0], h0, z + a[1]), v.at(x + b[0], h0, z + b[1]), v.at(x + b[0], h1, z + b[1]), v.at(x + a[0], h1, z + a[1])], color);
          if (next !== null && next >= y) { if (thick && next - thick > y - thick) face(Math.min(next - thick, y), y - thick, shade(world.side, .8 * light)); continue; }
          const low = thick ? Math.max(y - thick, next ?? -9) : next ?? -.6;
          face(y, low, shade(next === null && !thick ? world.deep : world.side, light)); if (!thick) face(y, Math.max(low, next === null ? y * .35 : low), shade(world.side, light)); face(y, Math.max(low, y - .22), shade(world.ground2, .82 * light));
        }
        const spot = top(y); path(g, spot, shade((x + z) % 2 ? world.ground : world.ground2, 1 + (y - 1) * .035), grid ? "rgb(43 34 56 / .16)" : undefined); if (f === active) picks?.push({ x, z, y, spot });
        g.globalAlpha = old;
      }
      hidden.forEach(put);
    }
    waiting.forEach(put);
  }
  const inside = ([px, py], points) => points.reduce((odd, [x, y], i) => { const [a, b] = points[(i + 1) % points.length]; return (y > py) !== (b > py) && px < (a - x) * (py - y) / (b - y) + x ? !odd : odd; }, false);
  return { view, figure, thumb, sky, level, inside, shade, path };
})();
