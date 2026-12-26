"use strict";
const TEXTS = {
  pt: {
    look: "Boneco e mundo", levels: "Níveis", create: "Criar projeto", hero: "Boneco", theme: "Mundo", rules: "Regras",
    own_image: "Usar uma imagem minha:", own_image_hint: "Uma imagem só, ou 10 quadros iguais em fila: parado (2), a correr (4), a saltar, a cair, magoado e a vencer. Fica com 16 pontos de altura.",
    own: "A minha", bad_image: "Não consegui abrir essa imagem.", preview: "O boneco a correr no mundo escolhido",
    level: "Nível {n}", add: "Novo nível", undo: "Desfazer", narrower: "Encurtar", wider: "Alongar", remove: "Apagar nível", remove_sure: "Apagar mesmo?",
    try: "Experimentar", stop: "Voltar a desenhar",
    help_draw: "Carrega e arrasta para desenhar. Com o teclado: setas para mover o quadrado, espaço para pôr.",
    help_play: "Setas para andar, espaço para saltar. É parecido com o jogo final, e serve para ver se o nível se passa.",
    ground: "Chão", plank: "Prancha", coin: "Moeda", spikes: "Espinhos", walker: "Anda", flyer: "Voa", player: "Começo", goal: "Meta", erase: "Borracha",
    one_player: "Nível {n}: falta o começo.", one_goal: "Nível {n}: falta a meta.", no_ground: "Nível {n}: falta o chão.", map: "Mapa do nível {n}", won: "Passaste o nível", lost: "Perdeste as vidas todas"
  },
  en: {
    look: "Character and world", levels: "Levels", create: "Create project", hero: "Character", theme: "World", rules: "Rules",
    own_image: "Use my own image:", own_image_hint: "A single image, or 10 equal frames in a row: idle (2), running (4), jumping, falling, hurt and winning. It becomes 16 pixels tall.",
    own: "Mine", bad_image: "I couldn't open that image.", preview: "The character running in the chosen world",
    level: "Level {n}", add: "New level", undo: "Undo", narrower: "Shorten", wider: "Lengthen", remove: "Delete level", remove_sure: "Really delete?",
    try: "Try it", stop: "Back to drawing",
    help_draw: "Click and drag to draw. With the keyboard: arrows move the square, space places a tile.",
    help_play: "Arrow keys to move, space to jump. It's close to the final game, so you can check that the level can be finished.",
    ground: "Ground", plank: "Plank", coin: "Coin", spikes: "Spikes", walker: "Walks", flyer: "Flies", player: "Start", goal: "Goal", erase: "Eraser",
    one_player: "Level {n}: the start is missing.", one_goal: "Level {n}: the goal is missing.", no_ground: "Level {n}: there is no ground.", map: "Map of level {n}", won: "Level finished", lost: "No lives left"
  }
};
let texts = TEXTS.en;
const say = (key, values = {}) => texts[key].replace(/\{(\w+)\}/g, (_, name) => values[name]);
