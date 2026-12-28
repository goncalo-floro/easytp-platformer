# Guia para quem mexe neste projeto com uma IA

Jogo de plataformas em Godot 4.3 ou mais recente (GDScript), já completo: menus, opções, física, golpes, inimigos, armadilhas, comandos, toque e sons. **O comportamento está nos `.gd` de `src/`, e os números e os níveis nas cenas ao lado.** Quase tudo se faz sem escrever código.

```bash
godot --headless --path . --import           # só da primeira vez, ou depois de juntar ficheiros
godot --headless --path . res://src/check.tscn # corre cada nível sozinho; corre-o depois de cada mudança
```

Está bem quando acaba em `OK` e não aparece nenhum `ERROR`.

## Primeiro, vê se há um `recipe.json`

Se houver, níveis, inimigos, armadilhas, movimentos e ecrãs mudam-se lá, porque é muito mais curto do que mexer nos `.tscn`:

```bash
npx -y github:goncalo-floro/easytp-platformer update recipe.json
```

O formato está no `RECIPE.md` de https://github.com/goncalo-floro/easytp-platformer. O `update` volta a escrever as cenas e os recursos, mas não os `.gd`. Se alguém já mudou os níveis no editor do Godot, não uses o `update`, porque perdia-se esse trabalho: apaga o `recipe.json` e continua no editor.

## Onde está cada coisa

| Para mudar | Abre só |
|---|---|
| Como o boneco anda e salta | `src/characters/player/player.gd` |
| Como os inimigos pensam | `src/characters/enemies/enemy.gd` |
| Golpes, dano, estados | `src/characters/actor.gd` |
| Números de uma personagem | a cena dela, em `src/characters/`: só a linha do primeiro nó |
| Armadilhas, objetos, moedas, pontos de controlo, saídas, zonas | `src/world/` |
| Projéteis | `src/projectiles/projectile.gd` |
| Passar de nível, corações, moedas, guardar o progresso | `src/core/game.gd` |
| Menus | `src/ui/`; `screen.gd` abre e fecha, `choice.gd` é cada botão |
| Botões no telemóvel | `src/ui/touch.gd` |
| Partículas: como são, quando aparecem, quem as lança | `src/effects/`, `src/core/particles.tres`, `src/world/particles.gd` |
| Escolher o nível; ecrãs mais largos do que 16:9 | `src/ui/levels.gd`; `src/ui/wide.gd` |
| Sons e teclas | `src/core/sounds.tres` e `src/core/controls.tres` |

Não leias os `.tscn` de `src/levels/` inteiros: o mapa está em `tile_map_data`, em números que só o editor ou o `recipe.json` mudam bem.

## Regras

- Um boss é um inimigo com `boss` ligado. Enquanto houver um vivo, a saída está fechada.
- Um quadrado tem 16 pontos e o ecrã 320 por 180. A posição de uma personagem são os pés, e y cresce para baixo.
- `Game`, `Sound` e `Settings` existem em todo o lado. Para tocar: `Sound.play("coin")`.
- O nível seguinte ao `level_1.tscn` é o `level_2.tscn`: o jogo encontra-o sozinho.
- Camadas de choque: 1 mundo, 2 boneco, 4 inimigos, 8 moedas, saídas e armadilhas.
- Comportamento novo de um inimigo: junta um nome ao `enum` de `enemy.gd` e um caso em `_physics_process`. Para um inimigo muito diferente, faz um script com `extends Enemy`.
