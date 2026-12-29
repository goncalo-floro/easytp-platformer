"use strict";
// Exportar: o que se leva (um motor, ou o jogo já pronto) e para que plataformas.
globalThis.Targets = (() => {
  const PRESETS = {
    windows: ["Windows Desktop", "windows/jogo.exe", { "binary_format/embed_pck": true }],
    linux: ["Linux", "linux/jogo.x86_64", { "binary_format/embed_pck": true }],
    mac: ["macOS", "mac/jogo.zip", { "application/bundle_identifier": "com.example.jogo", "codesign/codesign": 1, "notarization/notarization": 0 }],
    web: ["Web", "web/index.html", { "variant/thread_support": false, "html/focus_canvas_on_start": true, "progressive_web_app/enabled": true, "progressive_web_app/display": 0, "progressive_web_app/orientation": 1 }],
    android: ["Android", "android/jogo.apk", { "gradle_build/use_gradle_build": false, "architectures/armeabi-v7a": true, "architectures/arm64-v8a": true, "package/unique_name": "com.example.$genname", "package/signed": true, "screen/immersive_mode": true }]
  };
  /** O export_presets.cfg do Godot: em Projeto > Exportar já lá está cada plataforma. */
  function presets(platforms) {
    const list = platforms.filter(p => PRESETS[p]), files = { "build/.gdignore": "" };
    if (!list.length) return {};
    files["export_presets.cfg"] = list.map((id, i) => {
      const [platform, path, options] = PRESETS[id];
      files[`build/${path.split("/")[0]}/.gitkeep`] = "";
      return `[preset.${i}]\n\nname="${platform}"\nplatform="${platform}"\nrunnable=true\ndedicated_server=false\ncustom_features=""\nexport_filter="all_resources"\ninclude_filter=""\nexclude_filter="platformer.json"\nexport_path="build/${path}"\n\n[preset.${i}.options]\n\n${Object.entries(options).map(([k, v]) => `${k}=${JSON.stringify(v)}\n`).join("")}`;
    }).join("\n");
    return files;
  }
  /** As escolhas: [id, nome, explicação, plataformas que dá]. */
  const list = (L, three = false) => three ? [
    ["ready", L("Já pronto a jogar", "Ready to play"), L("O jogo feito, sem precisares de motor nenhum.", "The finished game, with no engine needed."), globalThis.SITE ? ["windows", "web"] : ["web"]],
    ["godot3d", "Godot", L("Um projeto com cenas e código, para continuares a fazer o jogo no editor do Godot.", "A project with scenes and code, to keep making the game in the Godot editor."), ["windows", "linux", "mac", "web", "android"]]] : [
    ["ready", L("Já pronto a jogar", "Ready to play"), L("O jogo feito, sem precisares de motor nenhum.", "The finished game, with no engine needed."), globalThis.SITE ? ["windows", "web"] : ["web"]],
    ["godot", "Godot", L("Um projeto com cenas e código, para continuares a fazer o jogo no editor do Godot.", "A project with scenes and code, to keep making the game in the Godot editor."), ["windows", "linux", "mac", "web", "android"]],
    ["pygame", "Pygame", L("O jogo todo em Python, com os níveis e as personagens em ficheiros simples de mudar.", "The whole game in Python, with levels and characters in files that are easy to change."), ["windows", "linux", "mac"]]];
  const names = L => ({ windows: "Windows", linux: "Linux", mac: "Mac", web: L("Browser e telemóvel", "Browser and phone"), android: L("App Android", "Android app") });
  const hint = (L, base, on) => base === "ready" && !globalThis.SITE ? L("Uma página que abre em qualquer browser, e no telemóvel aparecem botões no ecrã. Para levares já um .exe de Windows, usa o site: goncalo-floro.github.io/easytp-platformer", "A page that opens in any browser, with on-screen buttons on phones. To get a Windows .exe, use the website: goncalo-floro.github.io/easytp-platformer")
    : base === "ready" ? L("Um .exe para Windows, ou uma página que abre em qualquer browser. No telemóvel aparecem botões no ecrã.", "An .exe for Windows, or a page that opens in any browser. Phones get on-screen buttons.")
    : /^godot/.test(base) ? L("Ficam já prontas em Projeto > Exportar. O Godot pede para descarregar uns modelos da primeira vez.", "They're already set up in Project > Export. Godot asks to download some templates the first time.") + (on.includes("android") ? L(" Para Android, precisas também do Android Studio.", " For Android, you also need Android Studio.") : "")
    : L("Cada sistema faz o seu programa: o .exe faz-se no Windows. Para o browser ou o telemóvel, usa uma das outras opções.", "Each system builds its own program: the .exe is made on Windows. For browsers or phones, use one of the other options.");
  /** A lista de testes de um jogo para o browser: abre, e cada nível começa. O Firefox fica de fora porque nas máquinas do GitHub não tem WebGL. O resto (erros, ficheiros em falta) já se vê sozinho. */
  const tests = (levels, lang, pick = (pt, en) => lang === "pt" ? pt : en) => JSON.stringify({ speak: lang === "pt" ? "pt" : "en", browsers: ["chromium", "webkit"], tests: [{ name: pick("O jogo abre", "The game opens"), do: ["open /", "gone #message"] }, ...(levels > 1 ? [{ name: pick("Começar no nível {}", "Start on level {}"), each: Array.from({ length: levels - 1 }, (_, i) => String(i + 2)), do: ["open /#level={}", "gone #message"] }] : [])] }, null, 2) + "\n";
  return { presets, list, names, hint, tests };
})();
