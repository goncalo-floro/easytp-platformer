# Fazer um jogo a partir de uma descrição

Escreve só o que é diferente do jogo de exemplo num `recipe.json`. O resto (menus, física, sons, opções, comandos, telemóvel) já vem feito.

```bash
node game.mjs new    desenho.jpg [pasta] --base ready  # de um desenho ou fotografia faz logo o jogo, e experimenta-o
node game.mjs draw   desenho.jpg recipe.json           # ou só a descrição, para a mudares antes
node game.mjs check  recipe.json                       # diz o que está mal, e se há sítios onde não se chega
node game.mjs new    recipe.json [pasta] --base godot  # godot, pygame ou ready (já pronto a jogar)
node game.mjs try    "pasta/O meu jogo"                # só com ready: volta a abri-lo, joga um bocadinho e guarda uma imagem
node game.mjs update recipe.json "pasta/O meu jogo"    # volta a escrever níveis, inimigos e ecrãs, sem tocar no resto do código
```

`--for windows,web` escolhe as plataformas: `windows,linux,mac,web,android` em Godot, `windows,linux,mac` em Pygame, e `windows,web` em ready. O `new` cria uma pasta com o nome do jogo. Um projeto de Godot ou Pygame, ou feito de um desenho, leva o seu próprio `recipe.json`: muda esse, e corre `update` só com ele. Com ready, o `new` e o `update` já abrem o jogo e dizem OK ou o erro.

## Exemplo

```json
{
  "name": "Gelo Fino",
  "hero": "cat",
  "world": "snow",
  "player": { "extra_jumps": 1 },
  "enemies": { "fantasma": { "from": "flyer", "speed": 3, "health": 2, "stompable": false } },
  "levels": [
    { "title": "O lago", "physics": { "friction": 0.15 }, "legend": { "h": { "use": "fantasma", "dx": 6 } }, "map": [
      "...............o.o..........",
      "..............=====.....h...",
      ".P...o.o..w.........^^....F.",
      "##################..########"
    ] }
  ]
}
```

## Níveis

**Há um desenho ou uma fotografia do nível? Não o abras.** `new desenho.jpg` lê os nomes escritos à mão, põe cada coisa no sítio, e aumenta o salto até se chegar a tudo. Mostra o mapa, e avisa do que não percebeu: `--names "círculo vermelho=inimigo"` diz-lho. **Não é preciso escrever testes:** menu, moedas, inimigos, vidas, comandos e botões no telemóvel são testados em cada versão da ferramenta.

Cada letra do `map` é um quadrado de 16 pontos. As linhas curtas enchem-se com vazio, e por cima juntam-se linhas até haver 12.

| | | | |
|---|---|---|---|
| `.` vazio | `#` chão | `=` prancha: passa-se por baixo | `P` começo, só um |
| `F` saída | `o` moeda | `w` escaravelho, anda | `f` traça, voa |
| `p` planta, dispara | `^` espinhos | `s` serra | `m` lama, torna lento |
| `b` ratoeira, prende | `e` choque, atordoa | `c` caixote | `l` elevador |
| `t` tocha, enfeite | `v` pássaro, enfeite | `C` ponto de controlo | `B` boss |

- `legend` junta letras ou muda as de cima: `"g": "guarda"`, ou `{ "use": "lift", "dx": 0, "dy": -3 }`. `dx` e `dy` são até onde vai, em quadrados. Uma saída aceita `"to": "next"`, `"end"` ou o número de um nível. Uma armadilha aceita `delay`, em segundos.
- `physics`: `gravity`, `acceleration`, `friction` (perto de 0 é gelo), `air_control`, `max_fall`, `speed`, `jump`, que são 1 no normal, e `wind: [x, y]`, em quadrados por segundo (o boneco anda a 7).
- `zones`: `[{ "x": 10, "y": 2, "w": 5, "h": 4, "physics": { "gravity": 0.4 } }]`, a contar do canto do teu mapa.
- Mais: `title`, `world` (`forest`, `desert`, `snow`), `music`.

**Medidas:** com os valores normais, o boneco sobe 3 quadrados e passa buracos de 4. Cada salto extra dá mais uns 2,5 para cima e 5 para o lado. O ecrã mostra 20 por 11 quadrados.

## Boneco, inimigos e o resto

Só se escreve o que muda. Em `enemies`, `traps`, `props` e `projectiles`, a chave é o nome, e `from` diz de qual se parte. Usar o nome de um que já existe muda esse.

| | Campos |
|---|---|
| `player` | `health` 3, `speed` 7 (quadrados por segundo), `jump` 3 (quadrados), `jump_time` 0.36, `extra_jumps` 0, `wall_jump` false, `wall_slide` 2.5, `safe_time` 1.3, `size` |
| `enemies` (walker, flyer, plant, king) | `health`, `speed`, `behaviour` (`walk`, `fly`, `still`, `chase`), `sight`, `wave`, `stompable`, `contact` (um impacto, ou false), `boss`, `phases`, `rage`, `hurt_sound`, `die_sound`, `size` |
| `traps` (spikes, saw, mud, bear_trap, electric) | `impact`, `hits_enemies`, `moves`, `speed`, `time_on`, `time_off`, `closes`, `reopens`, `off`, `sound`, `size` |
| `props` (torch, crate, lift, bird) | `solid` (false, true, `"top"`), `front`, `moves`, `speed`, `pause`, `turns`, `size` |
| `projectiles` (spark, seed) | `speed`, `angle`, `gravity`, `lifetime`, `pierces`, `bounces`, `spin`, `impact`, `size` |

- **Impacto** (o que acontece a quem é atingido): `damage` 1, `knockback` [90, -150], e em segundos `stun`, `root` e `slow`, com `slow_speed` 0.5.
- **Boss:** `"boss": true` dá-lhe barra de vida e fecha a saída do nível até ele morrer. A vida divide-se por `phases`, e em cada uma fica `rage` vezes mais rápido (1.3). Um movimento com `"phase": 2` só começa nessa fase. Já há um, o `king`. Antes dele, põe um `C`.
- **Imagens:** `"image": "arte/fantasma.png", "frames": 4, "fps": 8`, numa tira de quadros iguais, lado a lado. O caminho conta-se a partir do `recipe.json`. O corpo ajusta-se à imagem, ou escreve `"body": [12, 10]`. Se o desenho olhar para a esquerda, `"faces_left": true`.
- **Mais animações**, no boneco e nos inimigos: `"anims": { "run": { "image": "arte/heroi.png", "frames": 8, "from": 2, "to": 5, "fps": 10 } }`. Há `idle`, `run`, `jump`, `fall`, `wall`, `hurt`, `win` e `die`. Em falta uma, usa-se a mais parecida.
- Desenhos que não são pixel art: `"smooth": true`, no princípio do ficheiro.
- `coin`, `exit` e `checkpoint` também aceitam imagens: `{ "image": "arte/bandeira.png", "frames": 4 }`. O `checkpoint` tem ainda `off`, para quando está apagado.
- Com `--base ready`, as imagens têm de ser PNG e os sons WAV ou MP3. Nos outros também dá JPG, WebP e OGG.

## Movimentos

O boneco traz `attack` (J), `shoot` (K) e `dash` (L), e pode ter até 6. `null` tira um.

```json
"moves": {
  "dash": null,
  "uppercut": { "key": "L", "cooldown": 0.6, "where": "ground",
    "anim": { "image": "arte/heroi.png", "frames": 8, "from": 5, "to": 7, "fps": 12 },
    "effects": { "1": { "hitbox": [4, -26, 18, 26], "damage": 2, "knockback": [40, -260], "velocity": [0, -200] } } }
}
```

Em `effects`, a chave é o quadro da animação, a contar do 0. `hitbox` é [x, y, largura, altura] a partir dos pés, com o y negativo para cima. `projectile` dispara, a partir de `at` [x, y]. `velocity` empurra quem o faz, em pontos por segundo. `sound` toca. Nos inimigos, `range` diz a quantos quadrados começam.

## Ecrãs, sons e textos

- `language`: `pt`, `en`, `es`, `fr` ou `de`. `texts` muda um texto: `{ "won": "Escapaste!", "play": "Começar" }`.
- `screens`: `{ "main": { "world": "snow", "music": "sons/tema.ogg", "dim": 0.2 } }`, em `main`, `options`, `controls`, `pause`, `hud`, `won` e `lost`. Em vez de `world`, dá `color` ou `image`.
- `sounds`: `{ "jump": "sons/salto.wav", "coin": { "file": "sons/moeda.wav", "volume": 0.6 } }`. Há `button_focus`, `button_press`, `pause`, `jump`, `double_jump`, `wall_jump`, `land`, `hurt`, `die`, `hit`, `stomp`, `enemy_hurt`, `enemy_die`, `trap`, `coin`, `exit`, `checkpoint` e `boss_phase`. Não vem nenhum som.
- `particles`: `{ "neve": { "color": "#ffffff", "amount": 30, "life": 5, "speed": 2, "angle": -90, "spread": 40 } }`. Já há `dust`, `sparkle`, `shards`, `ice` e `wind`; `null` tira uma, e `from` parte de outra. Campos: `shape` (`square`, `circle`, `line`) ou `image`, `color`, `color_end`, `size`, `size_end`, `life`, `speed`, `angle` (90 é para cima), `spread`, `gravity`, `area`, `spin`, `fade`. `on` é a lista dos momentos: os de `sounds` sem os botões, mais `run`, `ice`, `wall_slide` e `wind`. Também se usam pelo nome: `"particles": "neve"` num nível, numa zona ou num quadro de um movimento, e `"trail": "neve"` num projétil.
- `style`: `button`, `chosen`, `text`, `border` (cores `"#rrggbb"`), `border_width`, `radius`. `keys`: `{ "jump": "Space" }`. `volumes`: `master`, `music`, `sfx`, `ui`, de 0 a 1.
- `worlds`: `{ "gruta": { "from": "desert", "sky": "arte/ceu.png" } }`, com `tiles` (64 por 96), `sky`, `far` e `near` (320 por 180).
