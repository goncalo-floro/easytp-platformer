# Platformer

Uma ferramenta para o [Easy Templates](https://github.com/goncalo-floro/easy_templates) que cria um jogo de plataformas em Godot, já a funcionar.

Escolhes o boneco, o mundo e as regras, desenhas os níveis e experimentas logo ali. No fim ficas com um projeto teu, com o código em `src/` e as imagens e os sons em `assets/`, pronto para lhe acrescentares o que quiseres.

![A interface, com os níveis a serem desenhados](demo/interface.png)
![O jogo criado](demo/game.png)

## Usar

```bash
easytp install goncalo-floro/easytp-platformer
easytp platformer                          # abre a interface
easytp platformer new "O meu jogo"         # cria logo, com os níveis de exemplo
```

Também dá na app, em **Ferramentas**. `easytp platformer help` mostra todas as opções. O jogo abre no [Godot](https://godotengine.org/download) 4.3 ou mais recente.

## O que já vem feito

- Andar, saltar, salto duplo e saltar em cima dos inimigos
- Dois inimigos, moedas, espinhos, pranchas e meta
- Vidas, menu, pausa e fim de jogo, em português ou inglês
- Teclado e comando
- Três bonecos, três mundos, sons e música, todos originais

O README de cada jogo criado explica como juntar níveis, inimigos e imagens.

<details>
<summary><b>Mexer nesta ferramenta</b></summary>

| Pasta | |
|---|---|
| `bases/godot/` | O jogo |
| `common/assets/` | Imagens e sons de todos os jogos |
| `extras/` | O que depende das escolhas: boneco, mundo e níveis de exemplo |
| `ui/` | A interface. `levels.js` transforma os desenhos em cenas do Godot |
| `making/` | O que gera as imagens, os sons, os níveis e as definições do projeto |
| `tests/` | Um jogador automático que passa os níveis, e o teste da interface |

As contas do salto estão em dois sítios, `player.gd` e `ui/game.js`. Se mudares um, muda o outro.

```bash
GODOT=caminho/do/godot python tests/run.py   # precisa do Easy Templates instalado
python tests/ui.py                           # precisa do Playwright
```

</details>
