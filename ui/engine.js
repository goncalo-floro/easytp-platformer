"use strict";
// Corre o jogo a sério, em Godot, dentro da interface. O jogo da pessoa vai num .zip que fica por cima do de exemplo.
globalThis.Engine2D = (() => {
  const encoder = new TextEncoder();
  const base64 = bytes => { let text = ""; for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(text); };

  // ---------- zip, sem comprimir ----------
  const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xEDB88320 : n >>> 1; return n >>> 0; });
  const crc = bytes => { let c = ~0; for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ c >>> 8; return ~c >>> 0; };
  function zip(files) {
    const parts = [], index = [];
    let offset = 0, listed = 0;
    for (const [path, content] of Object.entries(files)) {
      const name = encoder.encode(path), data = typeof content === "string" ? encoder.encode(content) : content, sum = crc(data);
      const fields = [20, 0x800, 0, 0, 33], head = new DataView(new ArrayBuffer(30)), entry = new DataView(new ArrayBuffer(46));
      head.setUint32(0, 0x04034b50, true); entry.setUint32(0, 0x02014b50, true); entry.setUint16(4, 20, true);
      for (const [view, at] of [[head, 4], [entry, 6]]) {
        fields.forEach((v, i) => view.setUint16(at + i * 2, v, true));
        [sum, data.length, data.length].forEach((v, i) => view.setUint32(at + 10 + i * 4, v, true));
        view.setUint16(at + 22, name.length, true);
      }
      entry.setUint32(42, offset, true);
      parts.push(head, name, data); index.push(entry, name);
      offset += 30 + name.length + data.length; listed += 46 + name.length;
    }
    const end = new DataView(new ArrayBuffer(22)), count = Object.keys(files).length;
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, count, true); end.setUint16(10, count, true); end.setUint32(12, listed, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...index, end]).arrayBuffer();
  }

  // ---------- imagens e sons da pessoa, como recursos que o Godot lê sem os importar ----------
  /** A imagem seguida de cópias cada vez mais pequenas, para as grandes não ficarem aos bocadinhos. */
  function shrink(pixels, w, h) {
    const all = [pixels];
    while (w > 1 || h > 1) {
      const from = all.at(-1), nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), to = new Uint8Array(nw * nh * 4);
      for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
        const right = Math.min(x * 2 + 1, w - 1), low = Math.min(y * 2 + 1, h - 1), spots = [(y * 2 * w + x * 2) * 4, (y * 2 * w + right) * 4, (low * w + x * 2) * 4, (low * w + right) * 4], at = (y * nw + x) * 4;
        for (let c = 0; c < 4; c++) to[at + c] = (from[spots[0] + c] + from[spots[1] + c] + from[spots[2] + c] + from[spots[3] + c] + 2) >> 2;
      }
      all.push(to); w = nw; h = nh;
    }
    const out = new Uint8Array(all.reduce((n, a) => n + a.length, 0));
    all.reduce((at, a) => { out.set(a, at); return at + a.length; }, 0);
    return out;
  }
  async function texture(asset, smooth) {
    const pixels = await Assets.pixels(asset), data = base64(smooth ? shrink(pixels, asset.w, asset.h) : pixels);
    return `[gd_resource type="ImageTexture" load_steps=2 format=4]\n\n[sub_resource type="Image" id="1"]\ndata = {\n"data": PackedByteArray("${data}"),\n"format": "RGBA8",\n"height": ${asset.h},\n"mipmaps": ${Boolean(smooth)},\n"width": ${asset.w}\n}\n\n[resource]\nimage = SubResource("1")\n`;
  }
  async function audio(asset) {
    if (asset.path.endsWith(".mp3")) return `[gd_resource type="AudioStreamMP3" format=4]\n\n[resource]\ndata = PackedByteArray("${base64(await Assets.bytes(asset))}")\n`;
    const buffer = await Assets.audio(asset), stereo = buffer.numberOfChannels > 1, left = buffer.getChannelData(0), right = stereo ? buffer.getChannelData(1) : left;
    const pcm = new Int16Array(left.length * (stereo ? 2 : 1)), level = v => Math.max(-1, Math.min(1, v)) * 32767;
    if (stereo) for (let i = 0; i < left.length; i++) { pcm[i * 2] = level(left[i]); pcm[i * 2 + 1] = level(right[i]); } else for (let i = 0; i < left.length; i++) pcm[i] = level(left[i]);
    return `[gd_resource type="AudioStreamWAV" format=4]\n\n[resource]\ndata = PackedByteArray("${base64(new Uint8Array(pcm.buffer))}")\nformat = 1\nmix_rate = ${buffer.sampleRate}\nstereo = ${stereo}\n`;
  }
  async function pack(model) {
    const files = (model.kind === "3d" ? Godot3D : Godot).build(model, { preview: true }), used = Object.values(files).join("\n");
    const list = [...Object.values(model.assets), ...(model.hero === "sprout" ? [] : [Assets.hero(model.hero)])];
    for (const asset of list) if (used.includes(`${asset.path}.tres`)) files[`${asset.path}.tres`] = await (asset.kind === "image" ? texture(asset, model.smooth) : audio(asset));
    for (const asset of Object.values(model.assets)) if (asset.kind === "model") files[asset.path] = await Assets.bytes(asset); // o jogo lê os .glb tal como são
    return zip(files);
  }
  const packOf = model => model.kind === "3d" ? "godot3d.pck" : "godot.pck";

  // ---------- correr ----------
  let wasm = null; // descomprimido uma só vez
  const engine = () => wasm ??= fetch("engine/godot.wasm.gz").then(r => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); }).catch(e => { wasm = null; throw e; });
  const PAGE = `<!DOCTYPE html><meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden;background:#2b2238}canvas{display:block;outline:0;width:100%;height:100%}</style><canvas id="canvas" tabindex="0"></canvas><script src="engine/godot.js"><\/script><script>
    delete Navigator.prototype.serviceWorker; // aqui não se pode usar, e o Godot tenta
    const holdMouse = HTMLCanvasElement.prototype.requestPointerLock; // o browser pode recusar prender o rato, e isso não é um erro do jogo
    if (holdMouse) HTMLCanvasElement.prototype.requestPointerLock = function (...a) { try { holdMouse.apply(this, a)?.catch?.(() => {}); } catch { /* fica solto */ } };
    const addModule = AudioWorklet.prototype.addModule; // no site o som vem de outro endereço, e nem todos os browsers o aceitam da mesma maneira
    AudioWorklet.prototype.addModule = async function (url, ...rest) { try { return await addModule.call(this, url, ...rest); } catch { /* outra forma */ } return addModule.call(this, URL.createObjectURL(await (await fetch(url)).blob()), ...rest); };
    const tell = (type, text) => parent.postMessage({ game: 1, type, text: String(text ?? "") }, "*");
    addEventListener("message", async ({ data, source }) => {
      if (source !== parent || !data.wasm) return;
      const real = fetch;
      window.fetch = (url, ...rest) => String(url?.url ?? url).endsWith(".wasm") ? Promise.resolve(new Response(data.wasm, { headers: { "Content-Type": "application/wasm" } })) : real(url, ...rest);
      try {
        const engine = new Engine({ canvas: document.getElementById("canvas"), executable: "engine/godot", mainPack: "engine/" + data.pack, args: ["--", ...data.args], canvasResizePolicy: 2, persistentPaths: [], focusCanvas: true, fileSizes: {}, gdextensionLibs: [],
          onPrintError: (...a) => tell("error", a.join(" ")), onPrint: (...a) => tell("print", a.join(" ")), onExit: () => tell("exit") });
        await engine.init("engine/godot");
        engine.copyToFS("/game.zip", data.zip);
        await engine.startGame();
        document.getElementById("canvas").getContext("webgl2") ? tell("started") : tell("failed", "webgl");
      } catch (e) { tell("failed", e?.message ?? e); }
    });
    tell("ready");
  <\/script>`;

  /** Põe o jogo a correr dentro de box. Devolve uma função para o parar. */
  function run(box, model, args, tellAbout) {
    const frame = Object.assign(document.createElement("iframe"), { srcdoc: PAGE, title: "Godot", allow: "autoplay; fullscreen; gamepad" });
    let stopped = false;
    const failed = e => { if (!stopped) tellAbout("failed", e?.message ?? String(e)); };
    const listen = async event => {
      if (event.source !== frame.contentWindow || event.data?.game !== 1) return;
      if (event.data.type !== "ready") { if (event.data.type === "started") frame.contentWindow.focus(); return tellAbout(event.data.type, event.data.text); }
      try {
        const [program, game] = await Promise.all([engine(), pack(model)]);
        if (!stopped) frame.contentWindow.postMessage({ wasm: program, zip: game, args, pack: packOf(model) }, "*", [game]);
      } catch (e) { failed(e); }
    };
    addEventListener("message", listen);
    box.replaceChildren(frame);
    return () => { stopped = true; removeEventListener("message", listen); frame.remove(); };
  }
  // ---------- exportar para a web ----------
  /** game.data.js: o motor e o jogo, tudo dentro de um ficheiro, para a página abrir mesmo sem um servidor. */
  async function web(model, read = async name => { const r = await fetch(`engine/${name}`); if (!r.ok) throw new Error(r.status); return r; }) {
    const squeeze = async data => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
    const bytes = async name => (await read(name)).arrayBuffer();
    const files = { "godot.wasm": new Uint8Array(await bytes("godot.wasm.gz")), "godot.pck": await squeeze(await bytes(packOf(model))), "game.zip": await squeeze(await pack(model)) };
    for (const name of ["godot.audio.worklet.js", "godot.audio.position.worklet.js"]) files[name] = await squeeze(await bytes(name));
    return new Blob([await (await read("godot.js")).text(), "\nconst FILES = {\n", ...Object.entries(files).flatMap(([name, data]) => [JSON.stringify(name), ': "', base64(data), '",\n']), "};\n"], { type: "text/javascript" });
  }
  return { run, pack, zip, web };
})();
