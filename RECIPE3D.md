# The short file that describes a 3D platform game

A 3D game is a separate kind of game: you walk in every direction and the camera follows behind. Start the file with `"kind": "3d"`. The 2D format is in `help`, and neither turns into the other.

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
      "heights": [
        "..333..",
        "..333..",
        ".......",
        ".22222.",
        ".22222.",
        ".111~~.",
        ".11111."
      ],
      "map": [
        "...F...",
        ".......",
        ".......",
        "..o..g.",
        ".......",
        ".o.....",
        "..P...."
      ],
      "legend": { "g": "guard" },
      "things": [{ "use": "platform", "x": 5, "z": 2, "y": 3, "w": 1, "d": 1 }, { "use": "coin", "x": 5, "z": 2, "y": 3 }] }
  ]
}
```

At the top there is also `description`, `hero` (`sprout`, `cat` or `robot`), `language` (`pt`, `en`, `es`, `fr` or `de`), `world` (`forest`, `desert` or `snow`) and `style` for the buttons.

The player turns the camera by holding the right mouse button, with Q, E, R and F, with a gamepad or by dragging a finger, and switches between third and first person with V. All of it already exists, and those keys can be changed. `first_person` is the view the game starts in, and `"view_switch": false` keeps it there.

## Levels

Both grids are the level **seen from above**, one letter per square. The first row is the farthest away. The camera starts behind the character looking at the first row, so put the start near the bottom and the exit near the top.

- `heights` is the ground: `1` to `9`, then `a` is 10 up to `u`, 30. `.` is empty, and falling costs a heart. `~` is water, which also costs a heart.
- `map` is what stands on it:

| Letter | What it is | Letter | What it is |
|---|---|---|---|
| `P` | start, exactly one | `F` | exit, at least one |
| `o` | coin | `C` | checkpoint |
| `w` | beetle, walks | `f` | moth, flies |
| `p` | plant, shoots | `B` | boss |
| `^` | spikes | `s` | saw |
| `S` | spring | `c` | crate |
| `=` | platform, one square above the ground | `l` | lift |
| `T` | tree | `N` | pine |
| `K` | cactus | `R` | rock |
| `t` | torch | | |

- `floors` puts more ground on top, as many floors as you like, so there can be bridges, tunnels and towers with rooms over rooms. Each one is `{ "heights": [...], "map": [...], "thick": 1 }`, with the same rows and columns as the level. There, a height is the top of that floor, and `thick` is how far down it goes. Leave 2 empty squares between floors, or the character doesn't fit. In `things`, `"floor": 1` is the first of these, and 0 is the ground.
- `legend` adds letters or changes the ones above: `"g": "guard"`, or `{ "use": "lift", "y": 2, "dy": 3 }`.
- `things` is for what doesn't fit in a letter: `{ "use": "platform", "x": 4, "z": 2, "y": 3, "w": 2, "d": 2 }`. `x` counts columns and `z` counts rows, both from 0. `check` names places the same way. Leave at least 3 squares between a platform and the one right above it, and more where the player has to jump out from under it. To be sure that nobody can skip a bridge, take it out and run `check`: the exit should stop being reachable.
- `y` is a height, for what floats; without it, the thing stands on the ground. A platform's `y` is its top, so a coin on it has the same `y`. `dx`, `dy` and `dz` say how far it travels and comes back, in squares. `w` and `d` are the width and depth of a platform or lift, and then `x` and `z` are its corner: it covers `x` to `x + w - 1`.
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
| `worlds` (`forest`, `desert`, `snow`) | `ground`, `ground2`, `side`, `deep`, `water`, `sky_top`, `sky_low`, `hills`, `sun`: colors |

- The entry's name is the one players see, on a boss's health bar for example. `"name"` changes it.
- `w` walks within 2 squares of where it starts, and `chase` follows whoever comes closer than `sight`. Keep enemies 4 squares away from `P`.
- A lift goes at `speed` 2.5 squares per second and waits `pause` 0.6 seconds at each end.
- A **boss** has `"boss": true`. It gets a health bar and closes the exit until it dies. Put a `C` before it.
- Everything except worlds also takes `size` and a look: `figure`, one of `sprout`, `cat`, `robot`, `beetle`, `moth`, `plant`, `king`, `coin`, `flag`, `lantern`, `crate`, `platform`, `lift`, `spikes`, `saw`, `spring`, `tree`, `cactus`, `pine`, `rock`, `torch`, and `colors`, such as `"colors": { "shell": "#c0392b" }`. A wrong color name makes `check` list the right ones.
- `"model": "hero.glb"` uses the person's own 3D model instead. The front faces +Z and the feet are at 0. Animations with idle, run, jump or fall in their name play by themselves. Leave it out unless the person has the file.
