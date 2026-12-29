# {{nome}}

{{descricao}}

Um jogo em 3D. Abre o `project.godot` no Godot 4.3 ou mais recente e carrega em **F5**.

| Teclas | |
|---|---|
| Setas, ou W A S D | Andar |
| Espaço | Saltar, e outra vez no ar |
| J e L | Rodopio e investida, se não as mudaste |
| Botão direito do rato carregado, ou Q, E, R e F | Virar a câmara |
| V | Trocar entre primeira e terceira pessoa |
| Esc ou P | Pausa |

Também dá com comando, e o analógico direito vira a câmara (carregar nele troca de vista). Num telemóvel anda-se com o lado esquerdo do ecrã, os botões ficam à direita, e arrastar no resto roda a câmara. Em **Opções**, quem joga muda as teclas e os volumes.

## Exportar

Vai a **Projeto > Exportar**. Se escolheste plataformas ao criar o projeto, já lá estão prontas: carrega numa e em **Exportar projeto**. O resultado fica em `build/`. Da primeira vez, o Godot pede para descarregar os modelos de exportação.

Para Android, o Godot precisa também do Android Studio e do Java: [segue este guia](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html). Antes de publicar, troca `com.example` nas opções pelo nome da tua app.

## Onde está cada coisa

| Pasta | |
|---|---|
| `src/characters/` | O boneco, a câmara e os inimigos |
| `src/world/` | O chão, o céu, objetos, armadilhas, moeda e saída |
| `src/levels/` | Os níveis, por ordem: `level_1.tscn`, `level_2.tscn`... |
| `src/ui/` | Os ecrãs, e os controlos para jogar com os dedos, em `touch.gd` |
| `src/core/` | Vidas, sons, volumes, controlos, e a forma dos bonecos, em `figures.tres` |

## Acrescentar coisas

**Um nível.** Duplica o último em `src/levels/` e dá-lhe o número seguinte. O jogo encontra-o sozinho. O chão são as linhas `Rows` do nó `Ground`: cada letra é a altura de um quadrado visto de cima, e o editor mostra logo o resultado.

**Mais inimigos, armadilhas ou objetos num nível.** Arrasta a cena para dentro do nível. Em `Travel` dizes até onde vai.

**Um modelo teu.** Põe o `.glb` no projeto, abre a cena da personagem ou da coisa, escolhe o nó `Figure` e diz qual é em `Model`. A frente é para +Z. As animações com idle, run, jump ou fall no nome tocam sozinhas.

**Um som.** Põe-no em `assets/audio/` e escolhe-o em `src/core/sounds.tres`.
