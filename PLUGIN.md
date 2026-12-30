This tool makes complete platform games. The menu, keys, phone buttons, coins, lives, enemies that hurt and can be stomped, falling, and winning at the exit are already made, and tested on every release of the tool. Don't read the tool's code or the finished project, and don't write tests for those things.

## 2D or 3D

They are separate kinds of game, and neither turns into the other. Make 2D unless the person asks for 3D, or for walking in every direction. If they already have a 2D game and want 3D, say that it will be a new game.

**For 3D**, everything under “From an idea” works the same, with `TOOL help 3d` for the format, `"kind": "3d"` in the file, and the bases `ready` and `godot`. Drawings are only for 2D.

## From a drawing or a photo

Don't open the picture, and don't read the help. One command reads the handwriting, builds the level, checks that it can be finished, makes the game and tries it:

`TOOL new drawing.jpg FOLDER --base ready`

It prints the map, how many coins and enemies there are, the new folder and `OK`. That is the whole job, also when you were asked to confirm that it works: it already did. Don't play the game yourself or take pictures of it. Tell the person to open `browser/index.html`. Only if it warns that it doesn't know a thing, run it again with `--names "red circle=enemy"`. Other options: `--name "Game name"`, and `--base godot` or `--base pygame` for a project to keep programming.

To move something, change the letters of the `map` in the project's `recipe.json` and run `TOOL update recipe.json FOLDER`: `.` empty, `#` ground, `=` platform, `P` start, `F` exit, `o` coin, `w` enemy that walks, `f` enemy that flies, `^` spikes. In the same file, `"player": { "health": 1 }` makes any fall the end of the game.

## From an idea

1. `TOOL help guide` prints the format of the file. Read it once.
2. Write a `recipe.json` with only what differs from the example.
3. `TOOL check recipe.json` lists every mistake with where it is. Look at the warnings too: they usually point to a real problem. In 3D, when it says that every coin, checkpoint and exit can be reached, that is settled: a robot has played hundreds of those jumps. `new` and `update` then run the game and print their own `OK`. With that the game works, so don't play it, script it or take pictures of it, unless the person asks.
4. `TOOL new recipe.json FOLDER --base ready` makes the game, ready to play in a browser, and tries it. The game goes in a new folder inside FOLDER, with the game's name. The other bases are `godot` and `pygame`: with Godot installed (`GODOT` can say where), a `godot` project is also opened and every level run. If the person didn't choose, use `ready` and say so.
5. Tell the person how to open it, in one or two sentences.

## Changing it later

Change the `recipe.json` that is in the project, or the one you wrote, and run `TOOL update recipe.json FOLDER`. Read `TOOL help guide` first if you haven't. Write code only for what the file can't describe, and only in Godot or Pygame projects.

People who prefer the mouse have a visual editor: the README at https://github.com/goncalo-floro/easytp-platformer links to it.

## To show it to people

Don't take pictures, film, or make the website yourself. The Showcase plugin does everything with one command, `all recipe.json texts.json`: it makes this game, photographs the levels, makes the covers and the video, makes a website with the game inside it, and runs all the tests. Read that plugin's skill before `TOOL new`, because it replaces it. It needs the `ready` base.
