"use strict";
// Arranca o jogo. O motor (Godot) e o jogo estão em game.data.js.
const holdMouse = HTMLCanvasElement.prototype.requestPointerLock; // o browser pode recusar prender o rato, e isso não é um erro do jogo
if (holdMouse) HTMLCanvasElement.prototype.requestPointerLock = function (...a) { try { holdMouse.apply(this, a)?.catch?.(() => {}); } catch { /* fica solto */ } };
const NAME = "{{nome}}";
const say = (pt, en) => /^pt/i.test(navigator.language) ? pt : en;
const message = document.getElementById("message"), canvas = document.getElementById("canvas");
message.textContent = say("A carregar...", "Loading...");
document.getElementById("turn").textContent = say("Vira o telemóvel de lado", "Turn your phone sideways");
if (location.protocol.startsWith("http")) document.head.append(Object.assign(document.createElement("link"), { rel: "manifest", href: "manifest.json" })); // para se poder instalar como app

(async () => {
  if (typeof FILES === "undefined") throw new Error(say("Falta o game.data.js. Esta página faz-se na interface do Platformer, em Exportar.", "game.data.js is missing. This page is made in the Platformer interface, with Export."));
  if (!document.createElement("canvas").getContext("webgl2")) throw new Error(say("Este browser não tem o WebGL 2 ligado. Liga a aceleração por hardware nas definições dele, ou usa outro.", "This browser has WebGL 2 turned off. Turn on hardware acceleration in its settings, or use another one."));
  const data = {};
  for (const [name, text] of Object.entries(FILES)) {
    const packed = new Blob([Uint8Array.from(atob(text), c => c.charCodeAt(0))]);
    data[name] = await new Response(packed.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    delete FILES[name];
  }
  // O motor pede os ficheiros à internet. Aqui já cá estão todos, e assim também abre com dois cliques.
  const find = url => Object.keys(data).find(name => String(url?.url ?? url).split("?")[0].endsWith("/" + name) || url === name);
  const realFetch = window.fetch, realModule = AudioWorklet.prototype.addModule;
  window.fetch = (url, ...rest) => { const name = find(url); return name ? Promise.resolve(new Response(data[name], { headers: { "Content-Type": name.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" } })) : realFetch(url, ...rest); };
  AudioWorklet.prototype.addModule = function (url, ...rest) { const name = find(url); return realModule.call(this, name ? "data:text/javascript;base64," + btoa(new TextDecoder().decode(data[name])) : url, ...rest); };
  delete Navigator.prototype.serviceWorker; // não faz falta, e o motor queixa-se quando não o pode usar

  const engine = new Engine({ canvas, executable: "godot", mainPack: "godot.pck", args: ["--", `--name=${NAME}`, ...(/^#level=\d+$/.test(location.hash) ? [`--${location.hash.slice(1)}`] : [])], canvasResizePolicy: 2, focusCanvas: true, fileSizes: {}, gdextensionLibs: [], onExit: () => location.reload() });
  await engine.init("godot");
  engine.copyToFS("/game.zip", data["game.zip"]);
  await engine.startGame();
  document.title = NAME; // o motor põe o nome que tem dentro dele
  message.hidden = true;
  canvas.focus();
})().catch(e => { message.hidden = false; message.textContent = e?.message ?? e; });
