"use strict";
// Transforma um nível desenhado em letras numa cena do Godot. Usado pela interface e por making/levels.mjs.
//   #  chão        =  prancha (dá para subir por baixo)   ^  espinhos
//   P  boneco      F  meta      o  moeda      w  inimigo que anda      f  inimigo que voa
globalThis.Levels = (() => {
  const ROWS = 12, MIN_COLUMNS = 20, MAX_COLUMNS = 200, TILE = 16;
  const EXAMPLES = [[
    "....................................................................................",
    "....................................................................................",
    "....................................................................................",
    "....................................................................................",
    "..........................................o.o.......................................",
    ".............................................................f......................",
    "...............o.o.......................=====............................o.........",
    "..........................o...............................o...o..........ooo........",
    "..............=====......###.......o...............o......=====........#####........",
    ".P......o.o.............####......###........w....###...............w.#######....F..",
    "##############################..########################...#########################",
    "##############################..########################...#########################"
  ], [
    "..........................................................................................................",
    "..........................................................................................................",
    "..........................................................................................................",
    "............................o......................................o.o....................................",
    "..........................................................................................................",
    "..........................=====...........f.......................=====...................................",
    "...............o.................................o.o.............................f........................",
    ".....................==.............==..........................=...............................o.........",
    "..............###...........................o...====.......................o.o...............######.......",
    ".P......w.....####..........w......###.....###..........^^......w.........####....w..^^.....######.....F..",
    "####################..################...#####...########################.################################",
    "####################..################...#####...########################.################################"
  ]];

  const at = (map, x, y) => map[y]?.[x] ?? ".";
  function clean(map) {
    const width = Math.min(MAX_COLUMNS, Math.max(MIN_COLUMNS, ...map.map(r => r.length)));
    return Array.from({ length: ROWS }, (_, y) => (map[y] ?? "").slice(0, width).padEnd(width, "."));
  }

  /** O que impede este nível de se jogar. Devolve chaves de texto, para a interface as traduzir. */
  function problems(map) {
    const all = map.join("");
    const count = key => all.split(key).length - 1;
    const out = [];
    if (count("P") !== 1) out.push("one_player");
    if (count("F") < 1) out.push("one_goal");
    if (!count("#") && !count("=")) out.push("no_ground");
    return out;
  }

  const solid = (map, x, y) => x < 0 || x >= map[0].length || y >= ROWS || at(map, x, y) === "#"; // o chão continua para fora do mapa
  /** Os quadrados do mapa de azulejos: [x, y, coluna, linha] em tiles.png. */
  function cells(map) {
    const ground = [], decoration = [];
    map.forEach((row, y) => [...row].forEach((key, x) => {
      if (key === "#") {
        const mask = (at(map, x, y - 1) === "#" ? 1 : 0) | (solid(map, x + 1, y) ? 2 : 0) | (solid(map, x, y + 1) ? 4 : 0) | (solid(map, x - 1, y) ? 8 : 0);
        ground.push([x, y, mask % 4, mask >> 2]);
      } else if (key === "=") {
        const left = at(map, x - 1, y) === "=", right = at(map, x + 1, y) === "=";
        ground.push([x, y, left ? (right ? 2 : 3) : (right ? 1 : 0), 4]);
      } else if (".w".includes(key) && at(map, x, y + 1) === "#" && y > 0) {
        const chance = (x * 7919 + y * 104729) % 17; // sempre igual, para não mudar cada vez que se cria
        if (chance < 6) decoration.push([x, y, [0, 0, 1, 2, 3, 0][chance], 5]);
      }
    }));
    return { ground, decoration };
  }
  const bytes = list => list.flatMap(([x, y, column, row]) => [x, y, 0, column, row, 0].flatMap(n => [n & 255, n >> 8 & 255]));
  const layer = (name, list, extra = "") => `[node name="${name}" type="TileMapLayer" parent="."]\n${extra}tile_map_data = PackedByteArray(${[0, 0, ...bytes(list)].join(", ")})\ntile_set = ExtResource("tiles")\n`;

  const THINGS = {
    o: ["Coins", "Coin", "coin", (x, y) => [x + 8, y + 8]],
    "^": ["Objects", "Spikes", "spikes", (x, y) => [x + 8, y + 16]],
    F: ["Objects", "Goal", "goal", (x, y) => [x + 8, y + 16]],
    w: ["Enemies", "Walker", "walker", (x, y) => [x + 8, y + 16]],
    f: ["Enemies", "Flyer", "flyer", (x, y) => [x + 8, y + 14]],
    P: [".", "Player", "player", (x, y) => [x + 8, y + 16]]
  };
  const PATHS = { player: "characters/player/player", walker: "characters/enemies/walker/walker", flyer: "characters/enemies/flyer/flyer", coin: "objects/coin/coin", spikes: "objects/spikes/spikes", goal: "objects/goal/goal" };

  function scene(source, number) {
    const map = clean(source), { ground, decoration } = cells(map), used = new Set(), counts = {}, nodes = [];
    for (const key of ["o", "^", "F", "w", "f", "P"]) map.forEach((row, y) => [...row].forEach((k, x) => {
      if (k !== key) return;
      const [parent, name, id, place] = THINGS[key];
      used.add(id);
      counts[name] = (counts[name] || 0) + 1;
      nodes.push(`[node name="${name}${counts[name] > 1 ? counts[name] : ""}" parent="${parent}" instance=ExtResource("${id}")]\nposition = Vector2(${place(x * TILE, y * TILE).join(", ")})\n`);
    }));
    const resources = [["Script", "levels/level.gd", "level"], ["TileSet", "levels/tiles.tres", "tiles"], ...[...used].map(id => ["PackedScene", PATHS[id] + ".tscn", id])];
    return [`[gd_scene load_steps=${resources.length + 1} format=3]\n`,
      resources.map(([type, path, id]) => `[ext_resource type="${type}" path="res://src/${path}" id="${id}"]`).join("\n") + "\n",
      `[node name="Level${number}" type="Node2D"]\nscript = ExtResource("level")\n`,
      layer("Decoration", decoration), layer("Ground", ground),
      ...["Coins", "Objects", "Enemies"].map(name => `[node name="${name}" type="Node2D" parent="."]\n`), ...nodes].join("\n");
  }
  return { ROWS, MIN_COLUMNS, MAX_COLUMNS, EXAMPLES: EXAMPLES.map(clean), clean, problems, cells, scene };
})();
