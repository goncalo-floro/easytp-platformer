# Platformer

Uma ferramenta para o [Easy Templates](https://github.com/goncalo-floro/easy_templates) que cria um jogo de plataformas já a funcionar, em **2D** ou em **3D**: em Godot, em Pygame (só o 2D) ou já pronto a jogar.

### [▶ Abrir o Platformer](https://goncalo-floro.github.io/easytp-platformer/) · [Instalar no Claude](https://claude.ai/customize/plugins/id/35d8e358-7fca-4007-9054-a715f9166ed2%40anthropic-plugin-directory?via=directory)

Fazes tudo numa interface e experimentas logo ali, com o jogo a sério. No fim ficas com um projeto teu, com o código em `src/` e as imagens e os sons em `assets/`, pronto para lhe acrescentares o que quiseres.

![O jogo de exemplo a ser jogado](https://raw.githubusercontent.com/goncalo-floro/goncalo-floro/main/platformer/jogo.gif)

![O editor de níveis](demo/interface.png)
![Um movimento, com a zona onde o golpe acerta](demo/moves.png)
![As partículas e os momentos em que aparecem](demo/particles.png)

## Usar

```bash
easytp install platformer
easytp platformer                          # abre a interface
easytp platformer new "O meu jogo"         # cria logo o jogo de exemplo, em Godot
easytp help platformer                # os comandos todos
```

Também dá na app, em **Ferramentas**, ou [no browser](https://goncalo-floro.github.io/easytp-platformer/), sem instalar nada. `easytp help platformer` mostra todas as opções.

## 2D ou 3D

Ao começar escolhes um dos dois. São projetos à parte, e um não se transforma no outro. Podes ter um de cada e passar de um para o outro no botão **2D | 3D**, sem perder nada.

![O editor de níveis em 3D](demo/3d-editor.png)
![Um jogo em 3D, com formas desenhadas por uma IA](demo/3d-jogo.png)

No **3D** anda-se para todos os lados, com a câmara atrás. Pinta-se a altura do chão, juntam-se **andares uns por cima dos outros** e põem-se as coisas em cima. O editor avisa do que estiver fora do alcance do boneco. À volta há **mar, nuvens ou terra até ao horizonte**. As personagens são feitas de formas simples a que mudas as cores, ou usas qualquer modelo `.glb`, que fica logo com o tamanho certo. A IA pode fazer formas novas ou trazer modelos. Quem joga vira a câmara com o botão direito do rato, com as teclas, com o comando ou com o dedo, e troca entre **primeira e terceira pessoa**. No telemóvel aparece um analógico.

## Exportar

Escolhes duas coisas: o que levas e para que plataformas, uma ou várias.

| Levas | Para | |
|---|---|---|
| **Já pronto a jogar** | Windows, browser e telemóvel | Um `.exe`, ou uma página para pôr no itch.io ou no GitHub Pages. No telemóvel aparecem botões no ecrã |
| **Godot** | Windows, Linux, Mac, browser e Android | Um projeto para o [Godot](https://godotengine.org/download) 4.3 ou mais recente, com as plataformas já preparadas em **Projeto > Exportar** |
| **Pygame** | Windows, Linux e Mac | O jogo todo em Python 3.9 ou mais recente, com o que é preciso para fazer um programa |

O 3D não vai para Pygame, que só sabe fazer 2D.

O jogo é o mesmo em todos: saltos, golpes, inimigos e armadilhas funcionam da mesma maneira. Só a letra dos textos muda no Pygame.

O `.exe` já feito e os ficheiros `.bat` do Pygame só vêm no [site](https://goncalo-floro.github.io/easytp-platformer/). A versão que se instala no Easy Templates não os traz, porque a lista de ferramentas não aceita programas.

Para o mostrares, o Exportar também leva imagens para a [Montra](https://github.com/goncalo-floro/easytp-showcase), que faz as capas, o vídeo e os textos.

## Fazer um jogo com uma IA, ou só com texto

Em vez de escrever o jogo todo, descreves o que é diferente num ficheiro pequeno, e a ferramenta faz o resto:

```bash
npx -y github:goncalo-floro/easytp-platformer help guide                          # o guia da descrição
npx -y github:goncalo-floro/easytp-platformer new recipe.json --base godot      # ou pygame, ou ready
```

O formato está em [RECIPE.md](RECIPE.md), e o do 3D em [RECIPE3D.md](RECIPE3D.md). Precisa do Node 20 ou mais recente. Cada projeto traz também um `AGENTS.md`, que diz a uma IA onde está cada coisa, e um teste rápido que corre todos os níveis sozinho.

Não tens onde correr comandos? Pede a uma IA que escreva esse ficheiro, com o guia [FORMAT.md](FORMAT.md), e no site escolhe **Abrir ou recomeçar**: abre-se o ficheiro ou cola-se o texto. Se tiver erros, o site diz quais são.

## O que dá para fazer em 2D

| Aba | |
|---|---|
| **Personagem** | Trocar qualquer imagem e tamanho, altura do salto, salto duplo, saltar nas paredes, e até 6 movimentos. Também aqui se escolhem **imagens suaves**, para arte que não é pixel art |
| **Inimigos** | Andar, voar, ficar parado ou perseguir, com ataques próprios. Qualquer um pode ser um **boss**, com barra de vida e fases |
| **Projéteis** | Velocidade, ângulo, peso, ressaltos e o que fazem quando acertam |
| **Mundo** | Objetos parados ou que se mexem, armadilhas que magoam, atordoam, prendem ou tornam lento, e cenários |
| **Níveis** | Desenhar, ou **tirar o nível de uma fotografia de um desenho teu** (só em 2D), percursos de inimigos e objetos, zonas com gravidade ou vento próprios, saídas para qualquer nível, e **pontos de controlo** |
| **Ecrãs** | Menu, opções, controlos, pausa, vitória e derrota: arrastar, escrever, mudar cores e imagens |
| **Partículas** | Poeira, brilhos, neve, vento... Muda-se a forma, as cores e o voo, e escolhe-se quando aparecem: ao saltar, ao acertar, no rasto de um projétil, num nível inteiro |
| **Sons** | Os teus sons e músicas, em três faixas (botões, efeitos e música) que passam pela geral, cada uma com o seu volume |

O jogo **guarda-se sozinho** ao chegar a um nível novo e a cada ponto de controlo, e no menu há um botão para continuar. Quem já passou níveis pode **escolher por onde começa** ao carregar em Jogar.

As partículas são desenhadas por código, sem precisar de mais imagens. Num telemóvel comprido o jogo enche o ecrã todo.

Num movimento, **cada quadro diz o que faz**: andar, bater numa zona que desenhas, disparar ou tocar um som.

As tuas imagens e os teus sons ficam onde estão no computador. A ferramenta guarda só a referência, e copia-os para `assets/` quando crias o projeto.

O teu trabalho fica guardado sozinho. Os projetos em Godot e em Pygame levam um `platformer.json`, que podes abrir na ferramenta para continuares a partir dele.

<details>
<summary><b>Mexer nesta ferramenta</b></summary>

| Pasta | |
|---|---|
| `bases/godot/`, `bases/godot3d/`, `bases/pygame/` | O código do jogo |
| `common/assets/` | Imagens de todos os jogos |
| `extras/` | O que depende das opções: boneco, língua e jogo de exemplo. Com `@pygame`, `@godot3d` ou `@ready`, é só dessa forma de exportar |
| `ui/` | A interface. `model.js` tem os dados. `godot.js` transforma-os em cenas do Godot, `pygame.js` nos ficheiros que o Pygame lê, e `targets.js` tem as plataformas. No 3D são `model3d.js`, `godot3d.js` e `figures.js`, que tem as formas dos bonecos |
| `ui/engine/` | O jogo exportado para a web, usado em **Experimentar** e na página que se exporta. O motor para Windows está em `extras/windows@ready/`, e o do 3D em `extras/windows3d@ready/`, e faz-se no GitHub, em **Actions > Motor de Windows**. O `.gitattributes` tira-o da versão que se instala |
| `game.mjs`, `cli/` | Fazem um jogo a partir de um `recipe.json`, com o mesmo código da interface |
| `site/` | O que o site próprio precisa a mais: escolher ficheiros, guardar e criar o projeto |
| `making/` | O que gera as imagens, o exemplo, as definições e o motor |
| `tests/` | Um jogador automático, e o teste da interface |

```bash
export GODOT=caminho/do/godot
node making/lang.mjs        # confirma que ui/lang.js tem todos os textos
node making/build.mjs       # depois de mexer em ui/model.js, ui/godot.js ou ui/pygame.js
node making/site.mjs pronto # monta o site numa pasta
python making/engine.py     # depois de mexer em bases/godot; com packs no fim, só os jogos, sem o motor
python tests/run.py         # precisa do pygame-ce
python tests/recipe.py      # jogos feitos a partir de uma descrição
python tests/ui.py          # precisa do Playwright e do Pillow
```

**Lançar uma versão:** muda a `version` no `tool.json` e publica uma release com esse número, por exemplo `v0.7.0`. O site e as atualizações usam sempre a última release, nunca o que está só na `main`.

Sem `packs`, o `engine.py` precisa dos *export templates* web do Godot 4.4.1.

</details>
