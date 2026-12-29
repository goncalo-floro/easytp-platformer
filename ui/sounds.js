"use strict";
// Que som toca em cada momento, e os volumes com que o jogo começa.
function soundEditor(root) {
  const EVENTS = () => ({
    ui: [["button_focus", L("Passar por um botão", "Move to a button")], ["button_press", L("Carregar num botão", "Press a button")], ["pause", L("Pausa", "Pause")]],
    player: [["jump", L("Saltar", "Jump")], ["double_jump", L("Saltar no ar", "Jump in the air")], ...(is3d() ? [] : [["wall_jump", L("Saltar da parede", "Wall jump")]]), ["land", L("Aterrar", "Land")], ["hurt", L("Levar dano", "Get hurt")], ["die", L("Perder", "Lose")]],
    fight: [["hit", L("Acertar num golpe", "Land a hit")], ["stomp", L("Saltar em cima", "Stomp")], ["enemy_hurt", L("Inimigo magoado", "Enemy hurt")], ["enemy_die", L("Inimigo derrotado", "Enemy defeated")], ["trap", L("Cair numa armadilha", "Trap triggered")], ["boss_phase", L("Boss muda de fase", "Boss changes phase")], ["checkpoint", L("Ponto de controlo", "Checkpoint")], ["coin", L("Apanhar moeda", "Collect a coin")], ["exit", L("Chegar à saída", "Reach the exit")]]
  });
  function refresh() {
    const m = M(), v = m.volumes, percent = { min: 0, max: 1, step: 0.05 }, lists = EVENTS(), events = (list, track) => list.map(([id, name]) => Field.sound(name, m.sounds, id, { track })), music = { track: "music" };
    root.replaceChildren(el("div", { className: "columns" },
      group(L("Volumes no início", "Starting volumes"), Field.range(L("Geral", "Master"), v, "master", percent), Field.range(L("Música", "Music"), v, "music", percent), Field.range(L("Efeitos", "Effects"), v, "sfx", percent), Field.range(L("Botões", "Buttons"), v, "ui", percent), el("p", { className: "hint" }, L("O geral manda nos outros três. Quem joga pode mudá-los nas opções.", "Master controls the other three. Players can change them in the options."))),
      group(L("Música", "Music"), Field.sound(L("Menu", "Main menu"), m.screens.main, "music", music), m.levels.map((l, i) => Field.sound(L("Nível {n}", "Level {n}", { n: i + 1 }), l, "music", music)), Field.sound(L("Vitória", "Victory"), m.screens.won, "music", music), Field.sound(L("Derrota", "Defeat"), m.screens.lost, "music", music)),
      group(L("Botões", "Buttons"), events(lists.ui, "ui")),
      group(L("Efeitos do boneco", "Character effects"), events(lists.player, "sfx"), m.player.moves.map(x => { const e = x.effects.find(f => f.sound?.id) ?? x.effects[0]; return e && Field.sound(x.name, e, "sound"); })),
      group(L("Efeitos do nível", "Level effects"), events(lists.fight, "sfx")),
      !is3d() && group(L("Efeitos de cada um", "Individual effects"), m.enemies.map(e => [Field.sound(`${e.name}: ${L("magoado", "hurt")}`, e, "hurtSound"), Field.sound(`${e.name}: ${L("morrer", "die")}`, e, "dieSound")]), m.traps.map(t => Field.sound(t.name, t, "sound")), el("p", { className: "hint" }, L("Com “Nenhum”, tocam os efeitos do nível.", "With “None”, the level effects play."))) || ""));
  }
  return { refresh };
}
