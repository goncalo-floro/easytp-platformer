"use strict";
// Os passos do tutorial de cada aba: [onde está a luz, título, texto, o que fazer antes]. Quem os mostra é tutorial.js.
function tutorialSteps() {
  const main = () => $(App.tab), one = selector => () => main().querySelector(selector), top = id => () => $(id);
  const section = n => () => main().querySelectorAll(".side section")[n];
  /** Escolhe uma coisa da lista da esquerda, para se ver o que ela tem. Não muda nada no jogo. */
  const pick = (group, n = 0) => () => section(group)()?.querySelectorAll(".list button")[n]?.click();

  if (is3d()) return {
    "3d-player": [
      [top("tabs"), L("Olá! Vamos fazer um jogo em 3D", "Hi! Let's make a 3D game"), L("Cada aba é uma parte dele. Já tens um exemplo pronto: muda o que quiseres.", "Each tab is one part of it. There's a ready example: change whatever you like.")],
      [one(".stage"), L("Este é o teu boneco", "This is your character"), L("Arrasta para o veres de todos os lados.", "Drag to see it from every side.")],
      [one(".panel"), L("Como ele é", "What it's like"), L("Muda as cores, a vida, a velocidade e os saltos. Também podes usar um modelo teu.", "Change colors, health, speed and jumps. You can also use your own model.")],
      [top("try"), L("Experimentar", "Try it"), L("Joga logo aqui, sempre que quiseres ver como está.", "Play right here, whenever you want to see how it feels.")],
      [top("kinds"), L("2D ou 3D", "2D or 3D"), L("São projetos à parte. Podes ter um de cada e passar de um para o outro aqui.", "They're separate projects. You can have one of each and switch between them here.")],
      [top("create"), L("Exportar", "Export"), L("Quando gostares, leva o jogo pronto a jogar, ou para o Godot. O teu trabalho guarda-se sozinho.", "When you like it, take the game ready to play, or to Godot. Your work saves itself.")]
    ],
    "3d-enemies": [[section(0), L("Os inimigos do jogo", "The game's enemies"), L("Escolhe um para o mudar, ou carrega no + para criar outro.", "Choose one to change it, or press + to make another.")], [one(".panel"), L("O que ele faz", "What it does"), L("Anda, voa, fica parado ou persegue. Também pode disparar, ou ser um boss.", "It walks, flies, stays still or chases. It can also shoot, or be a boss.")], [top("tab-levels"), L("Falta pô-los no nível", "Now put them in a level"), L("É na aba Níveis que escolhes onde aparecem.", "You choose where they appear in the Levels tab.")]],
    "3d-world": [[section(0), L("Objetos", "Props"), L("Plataformas, elevadores, caixotes e enfeites.", "Platforms, lifts, crates and decorations.")], [section(1), L("Armadilhas", "Traps"), L("Magoam ou atiram ao ar. Podem mexer-se, ligar e desligar.", "They hurt or launch you up. They can move, turn on and off.")], [section(2), L("Cenários", "Scenery"), L("As cores do chão, da água e do céu.", "The colors of the ground, the water and the sky.")]],
    "3d-levels": [
      [one(".chips"), L("Os teus níveis", "Your levels"), L("Passa-se de um para o outro por esta ordem. Junta os que quiseres.", "They are played in this order. Add as many as you like.")],
      [one(".tools"), L("Escolhe o que vais pôr", "Choose what to place"), L("Primeiro o chão, depois o que fica em cima.", "First the ground, then what goes on it.")],
      [one("#view3d"), L("E pinta no mapa", "And paint on the map"), L("Carrega ou arrasta. Com Mexer, arrasta no vazio para rodar a vista.", "Click or drag. With Select, drag on empty space to turn the view.")],
      [one(".range"), L("A altura do chão", "The height of the ground"), L("Escolhe-a antes de pintar, ou usa Subir e Descer.", "Choose it before painting, or use Raise and Lower.")],
      [one(".floors"), L("Uns por cima dos outros", "One above another"), L("Junta andares para fazeres pontes, túneis e torres. Os que estão por cima do que escolheste ficam transparentes.", "Add floors to make bridges, tunnels and towers. The ones above the chosen one turn see-through.")],
      [top("try"), L("Experimenta este nível", "Try this level"), L("Aqui, o Experimentar começa no nível que está aberto.", "Here, Try it starts at the open level.")]
    ],
    "3d-screens": [[section(0), L("Os ecrãs do jogo", "The game's screens"), L("O menu, as opções, a pausa, a vitória e a derrota.", "The menu, options, pause, victory and defeat.")], [one(".screen"), L("Arruma como quiseres", "Arrange it your way"), L("Arrasta para mover, e puxa o canto azul para mudar o tamanho.", "Drag to move, and pull the blue corner to resize.")]],
    "3d-sounds": [[one("fieldset"), L("Os volumes", "The volumes"), L("Como começam. Quem joga pode mudá-los nas opções.", "How they start. Players can change them in the options.")], [() => main().querySelectorAll("fieldset")[3], L("Os teus sons", "Your sounds"), L("O jogo começa em silêncio. Em cada momento, escolhe “Juntar um ficheiro...”.", "The game starts silent. For each moment, choose “Add a file...”.")]]
  };
  return {
    player: [
      [top("tabs"), L("Olá! Vamos fazer um jogo", "Hi! Let's make a game"), L("Cada aba é uma parte dele. Já tens um exemplo pronto: muda o que quiseres.", "Each tab is one part of it. There's a ready example: change whatever you like."), pick(1)],
      [one(".stage"), L("Este é o teu boneco", "This is your character"), L("O retângulo branco é a parte que toca nas coisas.", "The white rectangle is the part that touches things.")],
      [one(".panel"), L("Como ele é", "What it's like"), L("Escolhe o desenho e muda a vida, a velocidade e os saltos.", "Choose the look and change health, speed and jumps.")],
      [section(2), L("Animações", "Animations"), L("Uma para cada coisa que ele faz: andar, saltar, cair...", "One for each thing it does: run, jump, fall..."), pick(2, 1)],
      [one(".strip"), L("Os quadros da animação", "The frames of the animation"), L("Aqui trocas os desenhos pelos teus.", "Replace the drawings with your own here."), pick(2, 1)],
      [section(3), L("Movimentos", "Moves"), L("Golpes, disparos e investidas. O + cria um novo.", "Attacks, shots and dashes. The + makes a new one."), pick(3)],
      [one(".panel"), L("Cada quadro faz uma coisa", "Each frame does something"), L("Escolhe um quadro e diz se ele bate, dispara, anda ou faz barulho.", "Choose a frame and say whether it hits, shoots, moves or makes a sound."), pick(3)],
      [top("try"), L("Experimentar", "Try it"), L("Joga logo aqui, sempre que quiseres ver como está.", "Play right here, whenever you want to see how it feels.")],
      [top("create"), L("Exportar", "Export"), L("Quando gostares, leva o jogo pronto a jogar, ou para Godot ou Pygame. O teu trabalho guarda-se sozinho.", "When you like it, take the game ready to play, or to Godot or Pygame. Your work saves itself."), pick(1)]
    ],
    enemies: [
      [section(0), L("Os inimigos do jogo", "The game's enemies"), L("Escolhe um para o mudar, ou carrega no + para criar outro.", "Choose one to change it, or press + to make another."), pick(0)],
      [one(".panel"), L("O que ele faz", "What it does"), L("Anda, voa, fica parado ou persegue. Aqui também dizes o que acontece a quem lhe toca.", "It walks, flies, stays still or chases. Here you also say what happens to whoever touches it.")],
      [() => main().querySelectorAll(".panel fieldset")[1], L("Ou um boss", "Or a boss"), L("Marca “É um boss” para ele ter barra de vida, fases, e fechar a saída até morrer.", "Tick “It's a boss” to give it a health bar and phases, and lock the exit until it dies.")],
      [section(3), L("Também atacam", "They attack too"), L("Os movimentos funcionam como os do boneco.", "Moves work like the character's.")],
      [top("tab-levels"), L("Falta pô-los no nível", "Now put them in a level"), L("É na aba Níveis que escolhes onde aparecem.", "You choose where they appear in the Levels tab.")]
    ],
    projectiles: [
      [section(0), L("O que se dispara", "What gets shot"), L("Faíscas, sementes, bolas de fogo... Escolhe um ou cria outro com o +.", "Sparks, seeds, fireballs... Choose one or make another with +."), pick(0)],
      [one(".panel"), L("Como voa", "How it flies"), L("Velocidade, ângulo, peso e ressaltos. E o que faz a quem acerta.", "Speed, angle, weight and bounces. And what it does to whoever it hits.")],
      [top("tab-player"), L("Quem o dispara", "Who shoots it"), L("Num movimento do boneco ou de um inimigo, escolhe o quadro em que ele sai.", "In a move of the character or an enemy, choose the frame where it comes out.")]
    ],
    world: [
      [section(0), L("Objetos", "Props"), L("Enfeites, caixas e plataformas. Podem mexer-se e levar o boneco.", "Decorations, crates and platforms. They can move and carry the character."), pick(0)],
      [section(1), L("Armadilhas", "Traps"), L("Magoam, atordoam, prendem ou tornam lento. Podem ligar e desligar.", "They hurt, stun, root or slow. They can turn on and off."), pick(1)],
      [section(2), L("Cenários", "Scenery"), L("O céu, os montes e o chão. Usa os que vêm ou as tuas imagens.", "The sky, the hills and the ground. Use the ones included or your own images."), pick(2)],
      [one(".panel"), L("Os pormenores", "The details"), L("O que escolheres à esquerda muda-se aqui.", "Whatever you choose on the left is changed here."), pick(0)]
    ],
    levels: [
      [one(".chips"), L("Os teus níveis", "Your levels"), L("Passa-se de um para o outro por esta ordem. Junta os que quiseres.", "They are played in this order. Add as many as you like.")],
      [one(".tools"), L("Escolhe o que vais pôr", "Choose what to place"), L("Chão, moedas, inimigos, armadilhas... tudo o que criaste está aqui.", "Ground, coins, enemies, traps... everything you made is here.")],
      [one(".view"), L("E desenha no mapa", "And draw on the map"), L("Carrega ou arrasta para pôr. O botão direito apaga. Com Mexer, arrastas o que já lá está.", "Click or drag to place. Right-click erases. With Select, you drag what's already there.")],
      [one(".panel"), L("O ambiente do nível", "The level's environment"), L("Mundo, música, gravidade, vento e gelo.", "World, music, gravity, wind and ice.")],
      [top("try"), L("Experimenta este nível", "Try this level"), L("Aqui, o Experimentar começa no nível que está aberto.", "Here, Try it starts at the open level.")]
    ],
    screens: [
      [section(0), L("Os ecrãs do jogo", "The game's screens"), L("O menu, as opções, a pausa, a vitória e a derrota.", "The menu, options, pause, victory and defeat."), pick(0)],
      [one(".screen"), L("Arruma como quiseres", "Arrange it your way"), L("Arrasta para mover, e puxa o canto azul para mudar o tamanho.", "Drag to move, and pull the blue corner to resize.")],
      [one(".center .bar"), L("Junta coisas", "Add things"), L("Textos, botões e imagens.", "Text, buttons and images.")],
      [one(".panel"), L("Cores, fundo e música", "Colors, background and music"), L("O estilo dos botões vale para todos os ecrãs.", "The button style applies to every screen.")]
    ],
    particles: [
      [one(".side"), L("Poeira, brilhos, neve", "Dust, sparkles, snow"), L("Cada partícula é um efeito. Muda estas ou cria outra com o +.", "Each particle is an effect. Change these or make another with +.")],
      [one(".stage"), L("É assim que fica", "This is how it looks"), L("Tudo o que mudares vê-se logo aqui.", "Whatever you change shows here right away.")],
      [one(".moments"), L("Quando aparece", "When it appears"), L("Carrega nos momentos em que a queres. Também pode ser o rasto de um projétil ou encher um nível.", "Press the moments where you want it. It can also be a projectile's trail or fill a level.")],
      [one(".panel"), L("Como é", "What it's like"), L("Forma, cores, tamanho e para onde voa.", "Shape, colors, size and where it flies.")]
    ],
    sounds: [
      [one("fieldset"), L("Os volumes", "The volumes"), L("Como começam. Quem joga pode mudá-los nas opções.", "How they start. Players can change them in the options.")],
      [() => main().querySelectorAll("fieldset")[1], L("A música", "The music"), L("Uma para o menu e uma para cada nível.", "One for the menu and one for each level.")],
      [() => main().querySelectorAll("fieldset")[3], L("Os teus sons", "Your sounds"), L("O jogo começa em silêncio. Em cada momento, escolhe “Juntar um ficheiro...”.", "The game starts silent. For each moment, choose “Add a file...”.")]
    ]
  };
}
