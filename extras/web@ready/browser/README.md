# {{nome}}

{{descricao}}

Abre o `index.html` num browser para jogar. Não é preciso instalar nada. Num telemóvel aparecem botões no ecrã.

## Pôr online

- **itch.io:** faz um .zip com estes ficheiros, cria um projeto do tipo **HTML** e marca **This file will be played in the browser**.
- **GitHub Pages:** põe estes ficheiros num repositório e, em **Settings > Pages**, escolhe o ramo `main`.

Depois de estar online, quem abrir o jogo no telemóvel pode instalá-lo como uma app: no menu do browser, **Adicionar ao ecrã principal**.

Para mudar o jogo, volta à interface do Platformer e exporta outra vez. O nome está no princípio do `game.js`, e no título do `index.html`.

Se trouxer a pasta `web-tests`, o GitHub abre o jogo no Chrome, no Firefox e no motor do Safari a cada mudança, e diz em **Actions** se alguma coisa falhou. Se não quiseres, apaga essa pasta e a `.github`.

O jogo corre no [Godot Engine](https://godotengine.org), que é livre. A licença dele está em `GODOT.txt`.
