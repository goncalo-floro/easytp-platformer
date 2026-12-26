# Platformer

Uma ferramenta para o [Easy Templates](https://github.com/goncalo-floro/easy_templates) que cria um jogo de plataformas já a funcionar, em Godot, em Pygame ou numa página Web.

### [▶ Abrir o Platformer](https://goncalo-floro.github.io/easytp-platformer/)

Fazes tudo numa interface e experimentas logo ali, com o jogo a sério. No fim ficas com um projeto teu, com o código em `src/` e as imagens e os sons em `assets/`, pronto para lhe acrescentares o que quiseres.

![O editor de níveis](demo/interface.png)
![Um movimento, com a zona onde o golpe acerta](demo/moves.png)

## Usar

```bash
easytp install goncalo-floro/easytp-platformer
easytp platformer                          # abre a interface
easytp platformer new "O meu jogo"         # cria logo o jogo de exemplo, em Godot
```

Também dá na app, em **Ferramentas**, ou [no browser](https://goncalo-floro.github.io/easytp-platformer/), sem instalar nada. `easytp platformer help` mostra todas as opções.

## Exportar

| Para | O que levas |
|---|---|
| **Godot** | Um projeto com cenas e código, que se abre no [Godot](https://godotengine.org/download) 4.3 ou mais recente |
| **Pygame** | O jogo todo em Python, com níveis e personagens em ficheiros simples de mudar. Precisa do Python 3.9 ou mais recente |
| **Web** | Uma página pronta a jogar. Abre com dois cliques, e podes pô-la no itch.io ou no GitHub Pages |

O jogo é o mesmo nos três: saltos, golpes, inimigos e armadilhas funcionam da mesma maneira. Só a letra dos textos muda no Pygame.

## O que dá para fazer

| Aba | |
|---|---|
| **Personagem** | Trocar qualquer imagem e tamanho, altura do salto, salto duplo, saltar nas paredes, e até 6 movimentos |
| **Inimigos** | Andar, voar, ficar parado ou perseguir, com ataques próprios |
| **Projéteis** | Velocidade, ângulo, peso, ressaltos e o que fazem quando acertam |
| **Mundo** | Objetos parados ou que se mexem, armadilhas que magoam, atordoam, prendem ou tornam lento, e cenários |
| **Níveis** | Desenhar, percursos de inimigos e objetos, zonas com gravidade ou vento próprios, e saídas para qualquer nível |
| **Ecrãs** | Menu, opções, controlos, pausa, vitória e derrota: arrastar, escrever, mudar cores e imagens |
| **Sons** | Os teus sons e músicas, em três faixas (botões, efeitos e música) que passam pela geral, cada uma com o seu volume |

Num movimento, **cada quadro diz o que faz**: andar, bater numa zona que desenhas, disparar ou tocar um som.

As tuas imagens e os teus sons ficam onde estão no computador. A ferramenta guarda só a referência, e copia-os para `assets/` quando crias o projeto.

O teu trabalho fica guardado sozinho. Os projetos em Godot e em Pygame levam um `platformer.json`, que podes abrir na ferramenta para continuares a partir dele.

<details>
<summary><b>Mexer nesta ferramenta</b></summary>

| Pasta | |
|---|---|
| `bases/godot/`, `bases/pygame/`, `bases/web/` | O código do jogo, um por cada forma de exportar |
| `common/assets/` | Imagens de todos os jogos |
| `extras/` | O que depende das opções: boneco, língua e jogo de exemplo. Com `@pygame` ou `@web`, é só dessa base |
| `ui/` | A interface. `model.js` tem os dados. `godot.js` transforma-os em cenas do Godot, e `pygame.js` nos ficheiros que o Pygame lê |
| `ui/engine/` | O jogo exportado para a web, usado em **Experimentar** e em **Exportar > Web** |
| `site/` | O que o site próprio precisa a mais: escolher ficheiros, guardar e criar o projeto |
| `making/` | O que gera as imagens, o exemplo, as definições e o motor |
| `tests/` | Um jogador automático, e o teste da interface |

```bash
export GODOT=caminho/do/godot
node making/build.mjs       # depois de mexer em ui/model.js, ui/godot.js ou ui/pygame.js
node making/site.mjs pronto # monta o site numa pasta
python making/engine.py     # depois de mexer em bases/godot
python tests/run.py         # precisa do pygame-ce
python tests/ui.py          # precisa do Playwright e do Pillow
```

**Lançar uma versão:** muda a `version` no `tool.json` e publica uma release com esse número, por exemplo `v0.4.0`. O site e as atualizações usam sempre a última release, nunca o que está só na `main`.

O `engine.py` precisa dos *export templates* web do Godot 4.4.1.

</details>
