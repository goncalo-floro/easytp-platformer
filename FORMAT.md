# The short file that describes a platform game

Write only what differs from the example game. Menus, physics, options, controls and touch buttons already exist. An empty file, `{}`, is a complete game with three levels.

## Example

```json
{
  "name": "Thin Ice",
  "language": "en",
  "hero": "cat",
  "world": "snow",
  "player": { "extra_jumps": 1 },
  "enemies": { "ghost": { "from": "flyer", "speed": 3, "health": 2, "stompable": false } },
  "levels": [
    { "title": "The lake", "physics": { "friction": 0.15 }, "legend": { "h": { "use": "ghost", "dx": 6 } }, "map": [
      "...............o.o..........",
      "..............=====.....h...",
      ".P...o.o..w.........^^....F.",
      "##################..########"
    ] }
  ]
}
```

At the top there is also `description`, `hero` (`sprout`, `cat` or `robot`), `language` (`pt`, `en`, `es`, `fr` or `de`) and `world` (`forest`, `desert` or `snow`).

## Levels

Each letter of `map` is one square of 16 points. Short rows are filled with empty space, and empty rows are added on top until there are 12.

| Letter | What it is | Letter | What it is |
|---|---|---|---|
| `.` | empty | `#` | ground |
| `=` | plank, passable from below | `P` | start, exactly one |
| `F` | exit, at least one | `o` | coin |
| `w` | beetle, walks | `f` | moth, flies |
| `p` | plant, shoots | `B` | boss |
| `^` | spikes | `s` | saw |
| `m` | mud, slows down | `b` | bear trap, holds |
| `e` | electric trap, stuns | `c` | crate |
| `l` | lift | `C` | checkpoint |
| `t` | torch, decoration | `v` | bird, decoration |

- `legend` adds letters or changes the ones above: `"g": "ghost"`, or `{ "use": "lift", "dx": 0, "dy": -3 }`. `dx` and `dy` say how far it moves, in squares. An exit accepts `"to"`: `"next"`, `"end"` or a level number. A trap accepts `delay`, in seconds.
- `physics` holds `gravity`, `acceleration`, `friction` (near 0 is ice), `air_control`, `max_fall`, `speed` and `jump`, which are all 1 normally, and `wind`, written `[x, y]` in squares per second: `[-3, 0]` pushes to the left, and the character walks at 7.
- `zones` changes `physics` in part of a level: `[{ "x": 10, "y": 2, "w": 5, "h": 4, "physics": { "gravity": 0.4 } }]`, counted from the top left corner of your map.
- A level also has `title` and its own `world`.

**Reach:** with normal values the character climbs 3 squares and crosses gaps of 4. Each extra jump adds about 2.5 up and 5 across. The screen shows 20 by 11 squares. Check every gap and ledge against this before you hand the file over.

## Character, enemies and the rest

Write only what changes. In `enemies`, `traps`, `props` and `projectiles` each entry has a name, and `from` says which one it starts from. Using a name that already exists changes that one.

| Part | Fields |
|---|---|
| `player` | `health` 3, `speed` 7 (squares per second), `jump` 3 (squares), `jump_time` 0.36, `extra_jumps` 0, `wall_jump` false, `wall_slide` 2.5, `safe_time` 1.3, `size` |
| `enemies` (`walker`, `flyer`, `plant`, `king`) | `health`, `speed`, `behaviour` (`walk`, `fly`, `still`, `chase`), `sight`, `wave`, `stompable`, `contact` (an impact, or false), `boss`, `phases`, `rage`, `size` |
| `traps` (`spikes`, `saw`, `mud`, `bear_trap`, `electric`) | `impact`, `hits_enemies`, `moves`, `speed`, `time_on`, `time_off`, `closes`, `reopens`, `size` |
| `props` (`torch`, `crate`, `lift`, `bird`) | `solid` (false, true or `"top"`), `front`, `moves`, `speed`, `pause`, `turns`, `size` |
| `projectiles` (`spark`, `seed`) | `speed`, `angle`, `gravity`, `lifetime`, `pierces`, `bounces`, `spin`, `impact`, `size` |

- An **impact** is what happens to whoever is hit: `damage` 1, `knockback` [90, -150], and in seconds `stun`, `root` and `slow`, with `slow_speed` 0.5.
- A **boss** has `"boss": true`. It gets a health bar and closes the exit until it dies. Its health is split into `phases`, and it gets `rage` times faster in each (1.3). There is already one, `king`. Put a `C` before it.

## Moves

The character has `attack` (J), `shoot` (K) and `dash` (L), and can have up to 6. `null` removes one, as in `"moves": { "dash": null }` inside `player`. A move has `cooldown` and `where` (`any`, `ground` or `air`). For enemies, `range` says how many squares away it starts, and `"phase": 2` keeps it for that phase of a boss.

## Screens and texts

- `texts` changes a text: `{ "won": "You escaped!", "play": "Start" }`.
- `screens` changes `main`, `options`, `controls`, `pause`, `hud`, `won` or `lost`, as in `{ "main": { "world": "snow", "dim": 0.2 } }`. Instead of `world` it can have a `color`.
- `particles`: `{ "snowfall": { "color": "#ffffff", "amount": 30, "life": 5, "speed": 2, "angle": -90, "spread": 40 } }`. Included: `dust`, `sparkle`, `shards`, `ice` and `wind`; `null` removes one, `from` starts from another. Fields: `shape` (`square`, `circle`, `line`) or `image`, `color`, `color_end`, `size`, `size_end`, `life`, `speed`, `angle` (90 is up), `spread`, `gravity`, `area`, `spin`, `fade`. `on` lists the moments: those of `sounds` without the buttons, plus `run`, `ice`, `wall_slide` and `wind`. Also by name: `"particles": "snowfall"` in a level, a zone or a move's frame, and `"trail": "snowfall"` in a projectile.
- `style` holds `button`, `chosen`, `text` and `border` (colors such as `"#22aa88"`), `border_width` and `radius`.

The person can change the keyboard controls in the editor.

## Pictures and sounds

Leave them out unless the person already has the files. The editor has a place for each one, and the person adds them there. The game comes with its own drawings and with no sounds.

If the person does have them, write the file name: `"image": "ghost.png", "frames": 4, "fps": 8` for a strip of equal frames side by side, or `"sounds": { "jump": "jump.wav" }`. The editor then asks for those files. Art that is not pixel art needs `"smooth": true` at the top.
