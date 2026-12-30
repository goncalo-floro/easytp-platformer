# The short file that describes a 3D platform game

A 3D game is a separate kind of game: you walk in every direction and the camera follows behind. Start the file with `"kind": "3d"`. The 2D format is in `help guide`, and neither turns into the other.

Write only what differs from the example game. Menus, camera, physics, options, controls, touch joystick and sounds already exist. `{ "kind": "3d" }` is a complete game with three levels.

## Example

```json
{
  "kind": "3d",
  "name": "Cat Islands",
  "language": "en",
  "hero": "cat",
  "world": "desert",
  "player": { "jump": 2.6 },
  "enemies": { "guard": { "from": "walker", "behaviour": "chase", "health": 2, "colors": { "shell": "#c0392b" } } },
  "levels": [
    { "title": "The beach",
      "ground": [[1, 3, 5, 4, 2], [1, 5, 5, 2, 1], [4, 5, 2, 1, "~"], [2, 0, 3, 2, 3]],
      "put": { "player": [[2, 6]], "exit": [[3, 0]], "coin": [[2, 3], [1, 5], [5, 2, 3]], "guard": [[5, 3]], "platform": [[5, 2, 3, 1, 1]] } }
  ]
}
```

At the top there is also `description`, `figures`, `hero` (`sprout`, `cat` or `robot`), `language` (`pt`, `en`, `es`, `fr` or `de`), `world` (`forest`, `desert` or `snow`) and `style` for the buttons.

The player turns the camera by holding the right mouse button, with Q, E, R and F, with a gamepad or by dragging a finger, and switches between third and first person with V. All of it already exists, and those keys can be changed. `first_person` is the view the game starts in, and `"view_switch": false` keeps it there.

## Levels

A level is **seen from above**: `x` counts to the right and `z` towards the player, both from 0. The camera starts behind the character looking at `z` 0, so put the start at a large `z` and the exit near 0. Everything is in squares.

- `ground` is a list of rectangles `[x, z, width, depth, height]`. Heights go from 1 to 30. Later ones cover earlier ones: `0` cuts a hole, and `"~"` is water. Falling or touching water costs a heart.
- `put` says where things are: `[x, z]` on the ground, `[x, z, y]` at a height, or `[x, z, y, width, depth]` for a platform or lift, which covers `x` to `x + width - 1`. A platform's `y` is its top, so a coin on it has the same `y`. Names: `player` (exactly one), `exit` (at least one), `coin`, `checkpoint`, and any enemy, prop or trap below or of your own.
- `things` is for what needs more: `{ "use": "lift", "x": 4, "z": 2, "y": 2, "dy": 3 }`. `dx`, `dy` and `dz` say how far it travels and comes back. `"floor": 1` puts it on the first floor above the ground.
- `floors` puts more ground on top, as many as you like, for bridges, tunnels and towers: `[{ "ground": [[2, 6, 9, 3, 5]], "thick": 1 }]`. There, the height is the top of that floor. Leave 2 empty squares between floors, or the character doesn't fit, 3 between a platform and the one right above it, and more where the player has to jump out from under it.
- To be sure that nobody can skip a bridge, take it out and run `check`: the exit should stop being reachable.
- Instead of `ground` and `put` you can draw `heights` and `map`, with one letter per square and the farthest row first: heights `1` to `9`, `a` 10 to `u` 30, `.` empty, `~` water; things `P` start, `F` exit, `o` coin, `C` checkpoint, `w` walker, `f` flyer, `p` plant, `B` boss, `^` spikes, `s` saw, `S` spring, `c` crate, `=` platform, `l` lift, `T` tree, `N` pine, `K` cactus, `R` rock, `t` torch. `legend` adds letters: `"g": "guard"`.
- An exit accepts `"to"`: `"next"`, `"end"` or a level number. A trap accepts `delay`, in seconds.
- A level also has `title` and its own `world`.

**Reach:** with normal values, which include a jump in the air, the character climbs 3 squares and crosses gaps of 4. `check` warns about every coin, checkpoint and exit that can't be reached. Make rooms at least 4 squares wide: the camera needs space. To look at a level of a finished browser game, open `index.html#level=2`.

## Character, enemies and the rest

In `enemies`, `props`, `traps` and `worlds` each entry has a name, and `from` says which one it starts from. Using a name that already exists changes that one.

| Part | Fields |
|---|---|
| `player` | `health` 3, `speed` 6 (squares per second), `jump` 2.3 (squares), `jump_time` 0.38, `extra_jumps` 1, `safe_time` 1.3, `attack` true, `dash` true, `camera_distance` 7.5, `camera_follows` true, `first_person` false, `view_switch` true |
| `enemies` (`walker`, `flyer`, `plant`, `king`) | `health`, `speed`, `behaviour` (`walk`, `fly`, `still`, `chase`), `sight`, `stompable`, `damage`, `shoots`, `every`, `boss`, `phases`, `rage`, `radius`, `height` |
| `props` (`crate`, `platform`, `lift`, `tree`, `cactus`, `pine`, `rock`, `torch`) | `solid`, `breaks`, `moves`, `speed`, `pause`, `w`, `h`, `d` |
| `traps` (`spikes`, `saw`, `spring`) | `damage`, `launch` (squares), `moves`, `speed`, `time_on`, `time_off`, `w`, `h`, `d` |
| `worlds` (`forest`, `desert`, `snow`) | `around` (`sea`, `clouds` or `land`: what goes out to the horizon), `ground`, `ground2`, `side`, `deep`, `water`, `sky_top`, `sky_low`, `hills`, `sun`: colors |

- The entry's name is the one players see, on a boss's health bar for example. `"name"` changes it.
- `w` walks within 2 squares of where it starts, and `chase` follows whoever comes closer than `sight`. Keep enemies 4 squares away from `P`.
- A lift goes at `speed` 2.5 squares per second and waits `pause` 0.6 seconds at each end.
- A **boss** has `"boss": true`. It is beaten by jumping on it, or with the spin when it is too tall for that. This already works: no need to test it. It gets a health bar and closes the exit until it dies. Put a `C` before it.
- Everything except worlds also takes `size` and a look: `figure`, one from the list below, and `colors`, such as `"colors": { "shell": "#c0392b" }`. Each figure with its height in squares and its color names: `sprout` 1.4: skin, body, leaf, feet, eye; `cat` 1.3: fur, belly, shirt, ear, eye; `robot` 1.4: metal, dark, light, eye, tip; `beetle` 0.7: shell, spots, face, feet, eye; `moth` 0.8: body, wing, edge, eye; `plant` 1.2: stem, head, dots, mouth, eye; `king` 2.2: shell, plate, face, crown, feet, eye; `coin` 0.8: gold, mark; `flag` 2.3: pole, cloth, ball, base; `lantern` 1.7: post, light, roof; `crate` 1: wood, edge; `platform` 0.3: top, side; `lift` 0.3: top, side; `spikes` 0.5: metal, base; `saw` 1.2: blade, tooth, hub; `spring` 0.4: pad, coil, base; `tree` 2.4: trunk, leaves, light; `cactus` 1.8: green, flower; `pine` 2.3: trunk, green, snow; `rock` 0.6: stone, dark; `torch` 1.3: post, fire, heart.
- **The looks don't have to be the ones above.** Give the game its own: what the person asked for matters more than the default shapes. There are two ways, and you can mix them:
  - **Your own shapes**, in `figures` at the top of the file. Each part is `[shape, color, x, y, z, width, height, depth, name, tilt, turn]`; the last three are optional. Measures are in squares, the feet are at `y` 0, `y` is the middle of the part and the front faces +z. Shapes: `ball`, `box`, `tube`, `cone`, `disc`. `tilt` leans to the side and `turn` spins around, in degrees. `name` makes it move: `head`, `left`, `right`, `arm_left`, `arm_right`, `tail`, `wing_left`, `wing_right`, `spin`, `flame`, `wave`. A palm tree:
    `"figures": { "palm": { "colors": { "trunk": "#a9794a", "leaf": "#3fae5a" }, "parts": [["tube","trunk",0,1.2,0,0.28,2.4,0.28], { "ring": 6, "parts": [["ball","leaf",0.6,2.4,0,1.4,0.12,0.45,"",-20]] }] } }`
    `{ "ring": 6, "parts": [...] }` repeats parts around the middle, and `{ "mirror": [...] }` adds the same ones on the other side: write legs, eyes and leaves once.
    Then `"props": { "palm": { "from": "tree", "figure": "palm" } }`.
  - **A 3D model**: `"model": "crab.glb"`, next to this file. If you can reach the internet, look for free ones, on Poly Pizza, Quaternius or Kenney for example. Use only models whose licence allows it, prefer CC0, and tell the person where each came from. It takes the height of its `figure`, times `size`, and stands on its feet by itself; the front should face +Z. Animations with idle, run, jump or fall in their name play by themselves.
- What the character bumps into is `w`, `h` and `d` in props and `radius` and `height` in enemies, not the drawing. Something only to look at takes `"solid": false`. The default boss is 0.95 by 1.7. Enemies turn to where they walk, so they are often seen from the side. Scenery can also stand in the sea, over any empty square, also outside `ground` with `x` or `z` below 0: the sea is at `y` 0.52. `coin`, `exit` and `checkpoint` at the top of the file take a look too: `"exit": { "figure": "lighthouse" }`. A platform or lift with its own `w` and `d` stretches its drawing.
