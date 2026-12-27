# Guia para quem mexe neste projeto com uma IA

Jogo de plataformas em Python com pygame-ce, já completo: menus, opções, física, golpes, inimigos, armadilhas, comandos e sons. **O jogo está em `data/`, em JSON. O código em `src/` só o faz mexer.** Quase tudo se faz sem abrir `src/`.

```bash
python main.py    # joga
python check.py   # confirma os ficheiros e corre cada nível sozinho; corre-o depois de cada mudança
```

## Primeiro, vê se há um `recipe.json`

Se houver, níveis, inimigos, armadilhas, movimentos e ecrãs mudam-se lá, e não em `data/`, porque o `update` volta a escrever `data/`:

```bash
npx -y github:goncalo-floro/easytp-platformer update recipe.json
```

O formato está no `RECIPE.md` de https://github.com/goncalo-floro/easytp-platformer. Quem não quiser usar isso apaga o `recipe.json` e mexe em `data/` à vontade.

## Onde está cada coisa

| Para mudar | Abre só |
|---|---|
| Um nível | `data/levels/level_N.json`: mapa em `tiles` (`#` chão, `=` prancha), coisas em `objects`. O nível seguinte é o número a seguir |
| Boneco, inimigo, armadilha, objeto, projétil | `data/player.json`, `data/enemies/`, `data/traps/`, `data/props/`, `data/projectiles/` |
| Menus e textos | `data/screens/` |
| Sons, teclas, cores | `data/game.json` |
| Como o boneco anda e salta | `src/characters/player.py` |
| Como os inimigos pensam | `src/characters/enemy.py` |
| Golpes, dano, estados | `src/characters/actor.py` |
| Armadilhas, objetos, moedas, pontos de controlo, saídas, projéteis | `src/world/things.py` |
| Passar de nível, guardar o progresso | `src/game.py` |
| Nível, câmara, zonas | `src/world/level.py` |
| Botões e ecrãs | `src/ui/` |

Não costuma ser preciso ler `src/view.py` (desenhar), `src/world/physics.py` (choques), `src/settings.py` e `src/sound.py`.

## Regras

- Um boss é um inimigo com `"boss": true`. Enquanto houver um vivo, a saída está fechada.
- Posições em quadrados de 16 pontos em `data/`, e em pontos em `src/`. O ecrã tem 320 por 180. `(x, y)` de uma personagem são os pés, e y cresce para baixo.
- O jogo anda a passos fixos de 1/60 s, em `Level.update`. Nada de `time.sleep` nem relógios à parte: para daqui a pouco, `level.after(segundos, função)`.
- Uma imagem é `["assets/sprites/x.png", qual, quantas há na tira]`.
- Comportamento novo de um inimigo: junta um número às constantes de `enemy.py`, um caso em `update`, e usa-o em `behaviour`.
- Cada som é um nome em `data/game.json`, tocado com `sound.play("nome")`.
