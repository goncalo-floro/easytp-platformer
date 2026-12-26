# {{nome}}

{{descricao}}

Abre o `project.godot` no Godot 4.3 ou mais recente e carrega em **F5**.

| Teclas | |
|---|---|
| Setas, ou A e D | Andar |
| Espaço, W ou seta para cima | Saltar |
| Esc ou P | Pausa |

Também dá com comando.

## Onde está cada coisa

| Pasta | |
|---|---|
| `src/characters/player/` | O boneco |
| `src/characters/enemies/` | Os inimigos. O que têm em comum está em `enemy.gd` |
| `src/objects/` | Moedas, espinhos e meta |
| `src/levels/` | Os níveis, por ordem: `level_1.tscn`, `level_2.tscn`... |
| `src/ui/` | Menu, corações, pausa e fim |
| `src/core/` | Vidas, moedas, passagem de nível, sons e textos |
| `assets/` | Imagens, sons e música |

## Acrescentar coisas

**Um nível.** Duplica o último em `src/levels/` e dá-lhe o número seguinte, por exemplo `level_3.tscn`. O jogo encontra-o sozinho. Para mexer no chão, escolhe o nó `Ground` e pinta com os azulejos. Em **Terrains**, as pontas acertam-se sozinhas.

**Mais moedas ou inimigos num nível.** Arrasta a cena, por exemplo `walker.tscn`, para dentro do nível. Nos inimigos, os números que podes mudar aparecem no painel da direita.

**Um inimigo novo.** Copia a pasta `walker/`, muda os nomes e escreve em `move()` como ele se mexe. Matar, magoar o boneco e desaparecer já vem do `enemy.gd`.

**Trocar imagens.** Substitui o ficheiro em `assets/sprites/` por outro com o mesmo nome. O `player.png` tem 10 quadros de 16x16 em fila: parado (2), a correr (4), a saltar, a cair, magoado e a vencer.
