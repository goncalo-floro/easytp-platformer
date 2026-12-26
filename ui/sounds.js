"use strict";
// Que som toca em cada momento, e os volumes com que o jogo começa.
function soundEditor(root) {
  const EVENTS = () => [
    [L("Boneco", "Character"), [["jump", L("Saltar", "Jump")], ["double_jump", L("Saltar no ar", "Jump in the air")], ["wall_jump", L("Saltar da parede", "Wall jump")], ["land", L("Aterrar", "Land")], ["hurt", L("Levar dano", "Get hurt")], ["die", L("Perder", "Lose")]]],
    [L("Combate", "Combat"), [["hit", L("Acertar num golpe", "Land a hit")], ["stomp", L("Saltar em cima", "Stomp")], ["enemy_hurt", L("Inimigo magoado", "Enemy hurt")], ["enemy_die", L("Inimigo derrotado", "Enemy defeated")], ["trap", L("Cair numa armadilha", "Trap triggered")]]],
    [L("Nível", "Level"), [["coin", L("Apanhar moeda", "Collect a coin")], ["exit", L("Chegar à saída", "Reach the exit")]]],
    [L("Ecrãs", "Screens"), [["button_focus", L("Passar por um botão", "Move to a button")], ["button_press", L("Carregar num botão", "Press a button")], ["pause", L("Pausa", "Pause")]]]];
  function refresh() {
    const m = M(), v = m.volumes, percent = { min: 0, max: 1, step: 0.05 };
    root.replaceChildren(el("div", { className: "columns" },
      group(L("Volumes no início", "Starting volumes"), Field.range(L("Geral", "Master"), v, "master", percent), Field.range(L("Música", "Music"), v, "music", percent), Field.range(L("Efeitos", "Effects"), v, "effects", percent), el("p", { className: "hint" }, L("Quem joga pode mudá-los nas opções.", "Players can change them in the options."))),
      group(L("Música", "Music"), Field.sound(L("Menu", "Main menu"), m.screens.main, "music", { music: true }), m.levels.map((l, i) => Field.sound(L(`Nível ${i + 1}`, `Level ${i + 1}`), l, "music", { music: true })), Field.sound(L("Vitória", "Victory"), m.screens.won, "music", { music: true }), Field.sound(L("Derrota", "Defeat"), m.screens.lost, "music", { music: true })),
      EVENTS().map(([title, list]) => group(title, list.map(([id, name]) => Field.sound(name, m.sounds, id)))),
      group(L("Cada um com o seu", "Individual sounds"), m.player.moves.map(x => { const e = x.effects.find(f => f.sound?.id) ?? x.effects[0]; return e && Field.sound(x.name, e, "sound"); }), m.enemies.map(e => [Field.sound(`${e.name}: ${L("magoado", "hurt")}`, e, "hurtSound"), Field.sound(`${e.name}: ${L("morrer", "die")}`, e, "dieSound")]), m.traps.map(t => Field.sound(t.name, t, "sound")), el("p", { className: "hint" }, L("Com “Nenhum”, os inimigos e as armadilhas usam os sons de cima.", "With “None”, enemies and traps use the sounds above.")))));
  }
  return { refresh };
}
