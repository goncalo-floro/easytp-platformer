# Guia para quem mexe neste projeto com uma IA

Jogo de plataformas em 3D, em Godot 4.3 ou mais recente (GDScript), já completo: menus, opções, física, golpes, inimigos, armadilhas, comandos, toque e sons. **O comportamento está nos `.gd` de `src/`, e os números e os níveis nas cenas ao lado.** Quase tudo se faz sem escrever código.

```bash
godot --headless --path . --import           # só da primeira vez, ou depois de juntar ficheiros
godot --headless --path . res://src/check.tscn # corre cada nível sozinho; corre-o depois de cada mudança
```

Está bem quando acaba em `OK` e não aparece nenhum `ERROR`.

## Primeiro, vê se há um `recipe.json`

Se houver, níveis, inimigos, armadilhas, saltos e cores mudam-se lá, porque é muito mais curto do que mexer nos `.tscn`:

```bash
npx -y github:goncalo-floro/easytp-platformer update recipe.json
```

O formato está no `RECIPE3D.md` de https://github.com/goncalo-floro/easytp-platformer. O `update` volta a escrever as cenas e os recursos, mas não os `.gd`. Se alguém já mudou os níveis no editor do Godot, não uses o `update`, porque perdia-se esse trabalho: apaga o `recipe.json` e continua no editor.

## Onde está cada coisa

| Para mudar | Abre só |
|---|---|
| Como o boneco anda, salta, roda e investe | `src/characters/player.gd` |
| A câmara | `src/characters/follow_camera.gd` |
| Como os inimigos pensam | `src/characters/enemy.gd` |
| Números de uma personagem | a cena dela, em `src/characters/`: só a linha do primeiro nó |
| Armadilhas, objetos, moedas, pontos de controlo, saídas | `src/world/` |
| O chão: como se desenha e onde se bate | `src/world/ground.gd` |
| O céu, a luz e os montes; as cores de cada mundo | `src/world/sky.gd`; `src/world/scenery/` |
| A forma e as cores de cada boneco e de cada coisa | `src/core/figures.tres`, e quem as desenha e mexe é `src/world/figure.gd` |
| Passar de nível, corações, moedas, guardar o progresso | `src/core/game.gd` |
| Menus | `src/ui/`; `screen.gd` abre e fecha, `choice.gd` é cada botão, `menu_view.gd` é o cenário por trás |
| O analógico e os botões no telemóvel | `src/ui/touch.gd` |
| Sons e teclas | `src/core/sounds.tres` e `src/core/controls.tres` |

## Regras

- Um quadrado do chão mede 1 por 1, e cada altura também é 1. `x` cresce para a direita, `z` para trás, e `-z` é em frente. A posição de uma personagem são os pés.
- O chão de um nível são as `rows` do nó `Ground`: cada letra é a altura de um quadrado visto de cima (1 a 9, a = 10...), `.` é vazio e `~` é água. As outras coisas são nós que se arrastam no editor.
- A frente de um boneco é `+z`. Para usar um modelo, põe o `.glb` em `model`, no nó `Figure` da cena dele. As animações com idle, run, jump ou fall no nome tocam sozinhas.
- Um boss é um inimigo com `boss` ligado. Enquanto houver um vivo, a saída está fechada.
- `Game`, `Sound` e `Settings` existem em todo o lado. Para tocar: `Sound.play("coin")`.
- O nível seguinte ao `level_1.tscn` é o `level_2.tscn`: o jogo encontra-o sozinho.
- Camadas de choque: 1 mundo, 2 boneco, 4 inimigos, 8 moedas, saídas e armadilhas, 16 o que tapa a câmara.
