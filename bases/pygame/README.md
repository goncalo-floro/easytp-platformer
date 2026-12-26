# {{nome}}

{{descricao}}

Precisa do [Python](https://www.python.org/downloads/) 3.9 ou mais recente. A primeira linha só é precisa uma vez:

```bash
python -m pip install -r requirements.txt
python main.py
```

| Teclas | |
|---|---|
| Setas, ou A e D | Andar |
| Espaço, W ou seta para cima | Saltar |
| J, K e L | Ataques, se não as mudaste |
| Esc ou P | Pausa |

Também dá com comando. Em **Opções**, quem joga muda as teclas e os volumes.

## Onde está cada coisa

| Pasta | |
|---|---|
| `data/` | O jogo em si: boneco, inimigos, níveis, ecrãs e sons, em ficheiros que se abrem em qualquer editor |
| `assets/` | Imagens. Os sons ficam em `audio/`, separados em `ui`, `sfx` e `music` |
| `src/characters/` | O boneco, os inimigos, e o que têm em comum: golpes, dano e estados |
| `src/world/` | Níveis, choques, objetos, armadilhas, moedas, saídas e projéteis |
| `src/ui/` | Os ecrãs e os botões |
| `src/game.py` | Muda de nível e de ecrã |
| `src/view.py` | Desenha tudo |

## Acrescentar coisas

Uma imagem de uma animação é `["assets/sprites/player.png", 2, 17]`: o ficheiro, qual dos quadros, a contar do 0, e quantos há na tira.

**Um nível.** Copia o último de `data/levels/` e dá-lhe o número seguinte. O jogo encontra-o sozinho. No mapa, `#` é chão, `=` é uma plataforma que se atravessa por baixo, e os cantos acertam-se sozinhos.

**Mais inimigos, armadilhas ou objetos num nível.** Junta uma linha a `objects`: `ref` é o nome do ficheiro, `x` e `y` são o quadrado, e `dx` e `dy` dizem até onde vai.

**Um inimigo novo.** Copia um ficheiro de `data/enemies/` e muda o que quiseres. Para um comportamento teu, mexe em `src/characters/enemy.py`.

**Um movimento.** Junta um a `moves` em `data/player.json`. Em `effects` dizes o que faz cada quadro: `hitbox` bate, `projectile` dispara, `velocity` anda e `sound` toca.

**Um som.** Põe-no em `assets/audio/` e escreve o caminho em `sounds`, no `data/game.json`.

## Fazer um .exe

```bash
python -m pip install pyinstaller
python -m PyInstaller --noconsole --add-data "assets:assets" --add-data "data:data" main.py
```

Fica em `dist/main/`. Para o dares a alguém, manda a pasta toda. Cada sistema só faz programas para si próprio: o `.exe` tem de se fazer no Windows.
