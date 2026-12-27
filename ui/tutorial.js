"use strict";
// O mini tutorial de cada aba. Aparece na primeira vez que se abre, com uma luz em cada coisa.
// Clicar em qualquer sítio passa à frente. Manter o botão de baixo carregado 2 segundos salta o resto da aba.
const Tutorial = (() => {
  const HOLD = 2000, KEY = "platformer-tutorial";
  // No site fica guardado neste browser. No Easy Templates vai com o rascunho, porque lá não há onde o guardar.
  let store = null;
  try { store = localStorage; store.getItem(KEY); } catch { store = null; }
  const seen = new Set();
  const remember = () => { try { store?.setItem(KEY, JSON.stringify([...seen])); } catch { /* só não fica lembrado */ } if (!store) save(); };

  const main = () => $(App.tab), one = selector => () => main().querySelector(selector), top = id => () => $(id);
  const section = n => () => main().querySelectorAll(".side section")[n];
  /** Escolhe uma coisa da lista da esquerda, para se ver o que ela tem. Não muda nada no jogo. */
  const pick = (group, n = 0) => () => section(group)()?.querySelectorAll(".list button")[n]?.click();

  /** De cada aba: [onde está a luz, título, texto, o que fazer antes]. */
  const STEPS = () => ({
    player: [
      [top("tabs"), L("Olá! Vamos fazer um jogo", "Hi! Let's make a game"), L("Cada aba é uma parte dele. Já tens um exemplo pronto: muda o que quiseres.", "Each tab is one part of it. There's a ready example: change whatever you like."), pick(1)],
      [one(".stage"), L("Este é o teu boneco", "This is your character"), L("O retângulo branco é a parte que toca nas coisas.", "The white rectangle is the part that touches things.")],
      [one(".panel"), L("Como ele é", "What it's like"), L("Escolhe o desenho e muda a vida, a velocidade e os saltos.", "Choose the look and change health, speed and jumps.")],
      [section(2), L("Animações", "Animations"), L("Uma para cada coisa que ele faz: andar, saltar, cair...", "One for each thing it does: run, jump, fall..."), pick(2, 1)],
      [one(".strip"), L("Os quadros da animação", "The frames of the animation"), L("Aqui trocas os desenhos pelos teus.", "Replace the drawings with your own here."), pick(2, 1)],
      [section(3), L("Movimentos", "Moves"), L("Golpes, disparos e investidas. O + cria um novo.", "Attacks, shots and dashes. The + makes a new one."), pick(3)],
      [one(".panel"), L("Cada quadro faz uma coisa", "Each frame does something"), L("Escolhe um quadro e diz se ele bate, dispara, anda ou faz barulho.", "Choose a frame and say whether it hits, shoots, moves or makes a sound."), pick(3)],
      [top("try"), L("Experimentar", "Try it"), L("Joga logo aqui, sempre que quiseres ver como está.", "Play right here, whenever you want to see how it feels.")],
      [top("create"), L("Exportar", "Export"), L("Quando gostares, leva o jogo pronto a jogar, ou para Godot ou Pygame. O teu trabalho guarda-se sozinho.", "When you like it, take the game ready to play, or to Godot or Pygame. Your work saves itself."), pick(1)]
    ],
    enemies: [
      [section(0), L("Os inimigos do jogo", "The game's enemies"), L("Escolhe um para o mudar, ou carrega no + para criar outro.", "Choose one to change it, or press + to make another."), pick(0)],
      [one(".panel"), L("O que ele faz", "What it does"), L("Anda, voa, fica parado ou persegue. Aqui também dizes o que acontece a quem lhe toca.", "It walks, flies, stays still or chases. Here you also say what happens to whoever touches it.")],
      [section(3), L("Também atacam", "They attack too"), L("Os movimentos funcionam como os do boneco.", "Moves work like the character's.")],
      [top("tab-levels"), L("Falta pô-los no nível", "Now put them in a level"), L("É na aba Níveis que escolhes onde aparecem.", "You choose where they appear in the Levels tab.")]
    ],
    projectiles: [
      [section(0), L("O que se dispara", "What gets shot"), L("Faíscas, sementes, bolas de fogo... Escolhe um ou cria outro com o +.", "Sparks, seeds, fireballs... Choose one or make another with +."), pick(0)],
      [one(".panel"), L("Como voa", "How it flies"), L("Velocidade, ângulo, peso e ressaltos. E o que faz a quem acerta.", "Speed, angle, weight and bounces. And what it does to whoever it hits.")],
      [top("tab-player"), L("Quem o dispara", "Who shoots it"), L("Num movimento do boneco ou de um inimigo, escolhe o quadro em que ele sai.", "In a move of the character or an enemy, choose the frame where it comes out.")]
    ],
    world: [
      [section(0), L("Objetos", "Props"), L("Enfeites, caixas e plataformas. Podem mexer-se e levar o boneco.", "Decorations, crates and platforms. They can move and carry the character."), pick(0)],
      [section(1), L("Armadilhas", "Traps"), L("Magoam, atordoam, prendem ou tornam lento. Podem ligar e desligar.", "They hurt, stun, root or slow. They can turn on and off."), pick(1)],
      [section(2), L("Cenários", "Scenery"), L("O céu, os montes e o chão. Usa os que vêm ou as tuas imagens.", "The sky, the hills and the ground. Use the ones included or your own images."), pick(2)],
      [one(".panel"), L("Os pormenores", "The details"), L("O que escolheres à esquerda muda-se aqui.", "Whatever you choose on the left is changed here."), pick(0)]
    ],
    levels: [
      [one(".chips"), L("Os teus níveis", "Your levels"), L("Passa-se de um para o outro por esta ordem. Junta os que quiseres.", "They are played in this order. Add as many as you like.")],
      [one(".tools"), L("Escolhe o que vais pôr", "Choose what to place"), L("Chão, moedas, inimigos, armadilhas... tudo o que criaste está aqui.", "Ground, coins, enemies, traps... everything you made is here.")],
      [one(".view"), L("E desenha no mapa", "And draw on the map"), L("Carrega ou arrasta para pôr. O botão direito apaga. Com Mexer, arrastas o que já lá está.", "Click or drag to place. Right-click erases. With Select, you drag what's already there.")],
      [one(".panel"), L("O ambiente do nível", "The level's environment"), L("Mundo, música, gravidade, vento e gelo.", "World, music, gravity, wind and ice.")],
      [top("try"), L("Experimenta este nível", "Try this level"), L("Aqui, o Experimentar começa no nível que está aberto.", "Here, Try it starts at the open level.")]
    ],
    screens: [
      [section(0), L("Os ecrãs do jogo", "The game's screens"), L("O menu, as opções, a pausa, a vitória e a derrota.", "The menu, options, pause, victory and defeat."), pick(0)],
      [one(".screen"), L("Arruma como quiseres", "Arrange it your way"), L("Arrasta para mover, e puxa o canto azul para mudar o tamanho.", "Drag to move, and pull the blue corner to resize.")],
      [one(".center .bar"), L("Junta coisas", "Add things"), L("Textos, botões e imagens.", "Text, buttons and images.")],
      [one(".panel"), L("Cores, fundo e música", "Colors, background and music"), L("O estilo dos botões vale para todos os ecrãs.", "The button style applies to every screen.")]
    ],
    sounds: [
      [one("fieldset"), L("Os volumes", "The volumes"), L("Como começam. Quem joga pode mudá-los nas opções.", "How they start. Players can change them in the options.")],
      [() => main().querySelectorAll("fieldset")[1], L("A música", "The music"), L("Uma para o menu e uma para cada nível.", "One for the menu and one for each level.")],
      [() => main().querySelectorAll("fieldset")[3], L("Os teus sons", "Your sounds"), L("O jogo começa em silêncio. Em cada momento, escolhe “Juntar um ficheiro...”.", "The game starts silent. For each moment, choose “Add a file...”.")]
    ]
  });

  let now = null; // { steps, index, dialog, ... } enquanto está aberto
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  function place() {
    if (!now) return;
    const { hole, card, steps, index } = now, target = steps[index][0](), W = innerWidth, H = innerHeight;
    if (!target || now.leaving) return;
    const r = target.getBoundingClientRect(), gap = 7;
    const left = Math.max(4, r.left - gap), up = Math.max(4, r.top - gap), right = Math.min(W - 4, r.right + gap), down = Math.min(H - 4, r.bottom + gap);
    Object.assign(hole.style, { left: `${left}px`, top: `${up}px`, width: `${Math.max(0, right - left)}px`, height: `${Math.max(0, down - up)}px` });
    // O balão vai para o lado com mais espaço, sem tapar o que se está a mostrar nem o botão de baixo.
    const w = card.offsetWidth, h = card.offsetHeight, low = H - 84, room = { right: W - right - w, left: left - w, below: low - down - h, above: up - h };
    const side = ["right", "left", "below", "above"].filter(s => room[s] >= 24).sort((a, b) => (b === "below") - (a === "below") || room[b] - room[a])[0];
    const x = side === "right" ? right + 20 : side === "left" ? left - w - 20 : (left + right - w) / 2, y = side === "below" ? down + 20 : side === "above" ? up - h - 20 : side ? (up + down - h) / 2 : up + 16; // o que enche o ecrã fica com o balão lá dentro, em cima
    const cx = Math.min(W - w - 12, Math.max(12, x)), cy = Math.min(low - h, Math.max(12, y));
    Object.assign(card.style, { left: `${cx}px`, top: `${cy}px` });
    card.dataset.side = side ?? "";
    card.style.setProperty("--tip", side === "below" || side === "above" ? `${Math.min(w - 26, Math.max(26, (left + right) / 2 - cx))}px` : `${Math.min(h - 26, Math.max(26, (up + down) / 2 - cy))}px`);
  }

  function show(index) {
    const { steps, title, text, dots, card } = now;
    now.index = index;
    steps[index][3]?.();
    const target = steps[index][0]();
    target?.scrollIntoView({ block: "nearest" });
    title.textContent = steps[index][1]; text.textContent = steps[index][2];
    dots.replaceChildren(...steps.map((_, i) => el("i", { className: i < index ? "done" : i === index ? "on" : "" })));
    dots.setAttribute("aria-label", L("{n} de {m}", "{n} of {m}", { n: index + 1, m: steps.length }));
    place();
    if (!calm.matches) card.animate([{ transform: "translateY(8px) scale(.97)", opacity: .2 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.2,1.4,.4,1)" });
  }
  const next = () => { if (!now || now.leaving) return; now.index + 1 < now.steps.length ? show(now.index + 1) : leave(); };
  const back = () => { if (now && !now.leaving && now.index) show(now.index - 1); };

  /** A luz abre até apanhar o ecrã todo. */
  function leave() {
    if (!now || now.leaving) return;
    now.leaving = true;
    const { dialog, hole, tab } = now;
    seen.add(tab); remember();
    dialog.classList.add("leaving");
    Object.assign(hole.style, { left: "-20px", top: "-20px", width: `${innerWidth + 40}px`, height: `${innerHeight + 40}px` });
    setTimeout(() => { now = null; dialog.close(); dialog.remove(); }, calm.matches ? 0 : 420);
  }

  function holdButton() {
    const label = el("span", {}, L("Mantém carregado para saltar tudo", "Hold to skip everything")), node = el("button", { type: "button", className: "hold" }, el("i"), label);
    let since = 0, amount = 0, before = 0, running = false;
    const tick = time => {
      const passed = Math.min(100, time - before); before = time;
      amount = Math.min(1, Math.max(0, amount + (since ? passed / HOLD : -passed / 300))); // larga-se, e volta para trás
      node.style.setProperty("--full", amount);
      if (amount >= 1) { running = false; node.classList.add("full"); return setTimeout(leave, calm.matches ? 0 : 160); }
      running = Boolean(since || amount);
      if (running) requestAnimationFrame(tick);
    };
    const press = () => { if (since || amount >= 1) return; since = 1; node.classList.add("held"); if (!running) { running = true; before = performance.now(); requestAnimationFrame(tick); } };
    const release = () => {
      if (!since) return;
      since = 0; node.classList.remove("held");
      if (amount < 1 && !calm.matches) label.animate([0, -4, 4, -3, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 260 });
    };
    node.addEventListener("pointerdown", event => { if (event.button) return; node.setPointerCapture(event.pointerId); press(); });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture", "blur"]) node.addEventListener(type, release);
    node.addEventListener("keydown", event => { if ([" ", "Enter"].includes(event.key)) { event.preventDefault(); event.stopPropagation(); press(); } });
    node.addEventListener("keyup", release);
    node.addEventListener("click", event => event.stopPropagation());
    node.addEventListener("contextmenu", event => event.preventDefault()); // no telemóvel, manter o dedo abre um menu
    return node;
  }

  function start() {
    if (now || !STEPS()[App.tab]) return;
    const steps = STEPS()[App.tab].filter(step => { step[3]?.(); return step[0](); });
    const face = el("canvas", { width: 24, height: 24, "aria-hidden": "true" }), title = el("h2", { id: "tutorial-title" }), text = el("p"), dots = el("div", { className: "dots", role: "img" }), hole = el("div", { className: "hole" });
    const card = el("div", { className: "card", role: "status" }, face, el("div", {}, title, text), el("div", { className: "foot" }, dots, el("small", {}, L("Clica para continuar", "Click to continue"))));
    const dialog = el("dialog", { className: "tutorial", "aria-labelledby": "tutorial-title" }, hole, card, holdButton());
    now = { steps, index: 0, dialog, hole, card, title, text, dots, tab: App.tab, face };
    dialog.addEventListener("click", next);
    dialog.addEventListener("cancel", event => { event.preventDefault(); leave(); });
    dialog.addEventListener("keydown", event => { if (["Enter", " ", "ArrowRight"].includes(event.key)) { event.preventDefault(); next(); } if (event.key === "ArrowLeft") { event.preventDefault(); back(); } });
    dialog.tabIndex = -1;
    document.body.append(dialog); dialog.showModal(); dialog.focus();
    show(0);
    (function frame() {
      if (!now || now.dialog !== dialog) return;
      place();
      const g = face.getContext("2d"), anims = M().player.anims; // quem fala é o boneco da pessoa
      g.imageSmoothingEnabled = false; g.clearRect(0, 0, 24, 24);
      const drawn = Assets.frameAt(now.index % 2 ? anims.idle : anims.win?.frames.length ? anims.win : anims.idle, App.clock);
      if (drawn) { const [w, h] = Assets.size(drawn); Assets.draw(g, drawn, 12, 24, { scale: Math.min(1, 24 / Math.max(w, h)) }); }
      requestAnimationFrame(frame);
    })();
  }

  /** Chama-se ao abrir uma aba: mostra-o se for a primeira vez, e se não houver outra janela aberta. */
  function visit() {
    if (seen.has(App.tab) || now) return;
    const tab = App.tab;
    setTimeout(function wait() {
      if (App.tab !== tab || now || seen.has(tab)) return;
      if (document.querySelector("dialog[open]") || !$("game").hidden) return setTimeout(wait, 400);
      start();
    }, 250);
  }
  /** Volta a ligá-lo em todas as abas, e começa já nesta. */
  function again() { seen.clear(); remember(); start(); }
  function load(draft) {
    let list = draft;
    try { if (store) list = JSON.parse(store.getItem(KEY)); } catch { /* estragado: começa de novo */ }
    for (const tab of Array.isArray(list) ? list : []) seen.add(tab);
  }
  return { visit, again, load, get seen() { return store ? undefined : [...seen]; } };
})();
