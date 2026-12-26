# {{nome}}

{{descricao}}

Abre o `project.godot` no Godot 4.3 ou mais recente e carrega em **F5**.

| Teclas | |
|---|---|
| Setas, ou A e D | Andar |
| Espaço, W ou seta para cima | Saltar |
| J, K e L | Ataques, se não as mudaste |
| Esc ou P | Pausa |

Também dá com comando, e num telemóvel aparecem botões no ecrã. Em **Opções**, quem joga muda as teclas e os volumes.

## Exportar

Vai a **Projeto > Exportar**. Se escolheste plataformas ao criar o projeto, já lá estão prontas: carrega numa e em **Exportar projeto**. O resultado fica em `build/`. Da primeira vez, o Godot pede para descarregar os modelos de exportação.

Para Android, o Godot precisa também do Android Studio e do Java: [segue este guia](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html). Antes de publicar, troca `com.example` nas opções pelo nome da tua app.

## Onde está cada coisa

| Pasta | |
|---|---|
| `src/characters/player/` | O boneco |
| `src/characters/enemies/` | Os inimigos, um por pasta |
| `src/characters/actor.gd` | O que o boneco e os inimigos têm em comum: golpes, dano e estados |
| `src/projectiles/` | O que se dispara |
| `src/world/` | Objetos, armadilhas, zonas, moeda e saída |
| `src/levels/` | Os níveis, por ordem: `level_1.tscn`, `level_2.tscn`... |
| `src/ui/` | Os ecrãs, e os botões para jogar com os dedos, em `touch.gd` |
| `src/core/` | Vidas, sons, volumes, controlos e as peças dos movimentos |
| `assets/` | Imagens. Os sons ficam em `audio/`, separados em `ui`, `sfx` e `music` |

## Acrescentar coisas

Quase tudo se muda sem código, no painel da direita do Godot.

**Um nível.** Duplica o último em `src/levels/` e dá-lhe o número seguinte. O jogo encontra-o sozinho. Para mexer no chão, escolhe o nó `Ground` e pinta com os azulejos. Em **Terrains**, as pontas acertam-se sozinhas.

**Mais inimigos, armadilhas ou objetos num nível.** Arrasta a cena para dentro do nível. Em `Travel` dizes até onde vai.

**Um inimigo novo.** Copia uma pasta de `enemies/` e muda o que quiseres no painel. Para um comportamento teu, cria um script que comece por `extends Enemy`.

**Um movimento.** Abre o `player.tscn`, junta um a `Moves`, escolhe a animação e diz em `Effects` o que faz cada quadro. As animações estão em `player_frames.tres`.

**Um som.** Põe-no em `assets/audio/` e escolhe-o em `src/core/sounds.tres`. Os volumes de início também estão lá. As faixas `UI`, `SFX` e `Music` passam todas pela `Master`, e vês as quatro no separador **Audio** do Godot.
