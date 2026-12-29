// Passa um desenho a uma descrição de jogo, com o nível já do tamanho certo. Quem lê a imagem é o Level Design (ui/drawing/).
import { picture } from './image.mjs';
import '../ui/drawing/weights-1.js';
import '../ui/drawing/weights-2.js';
import '../ui/drawing/letters.js';
import '../ui/drawing/words.js';
import '../ui/drawing/reader.js';
import { read, unreachable } from './recipe.mjs';

const { Reader, Words } = globalThis;
const SPOKEN = {
    pt: 'jogador heroi personagem boneco inicio chao moeda moedas inimigo inimigos saida porta espinhos prancha ponte caixa voador tocha', en: 'player hero start ground floor coin coins enemy enemies exit door flag spikes platform platforms bridge crate box torch',
    es: 'jugador heroe personaje suelo moneda monedas enemigo enemigos salida puerta pinchos puente caja antorcha', fr: 'joueur heros depart sol piece pieces ennemi ennemis sortie porte piques plateforme pont caisse torche', de: 'spieler held boden munze munzen gegner feind ausgang tur ziel stacheln plattform brucke kiste fackel'
};
/** { recipe, unknown, doubts }. names troca nomes: { "red circle": "inimigo" }. */
export function draw(bytes, { say, names = {}, cols, name } = {}) {
    const result = Reader.read(Reader.straighten(picture(bytes)), { words: Words.all }), of = e => names[Reader.nameOf(e, say)] ?? Reader.nameOf(e, say), can = 'PFowfpB^smbeclCtv#=';
    const letters = {}, count = {}, unknown = {};
    for (const e of result.elements) { const own = Reader.nameOf(e, say), l = Words.meaning(of(e), Words.PLATFORMER); if (l && can.includes(l)) { letters[own] = l; if (!'#='.includes(l)) count[l] = (count[l] ?? 0) + 1; } else if (e.shape !== 'line') unknown[own] = (unknown[own] ?? 0) + 1; }
    // Sem nome no chão: é o que for comprido e estiver por baixo do personagem
    const start = result.elements.find(e => letters[Reader.nameOf(e, say)] === 'P'), floor = Object.values(letters).includes('#') ? [] : result.elements.filter(e => !e.name && e.shape !== 'line' && e.w > e.h * 2 && (!start || e.y > start.y + start.h / 2));
    for (const e of floor) { const own = Reader.nameOf(e, say); letters[own] = '#'; delete unknown[own]; for (const o of result.elements) if (!o.name && o.color === e.color && o.w > o.h * 2) { delete unknown[Reader.nameOf(o, say)]; letters[Reader.nameOf(o, say)] = '#'; } }
    // O personagem tem quadrado e meio de altura. Se assim duas coisas caírem no mesmo quadrado, apertam-se mais os quadrados.
    const hero = result.elements.find(e => letters[Reader.nameOf(e, say)] === 'P'), whole = rows => Object.entries(count).every(([l, n]) => rows.join('').split(l).length - 1 >= n);
    let wide = cols ?? Math.max(20, Math.min(60, Math.round(result.width / (hero ? hero.h / 1.5 : result.width / 36)))), rows;
    const make = () => rows = Reader.trim(Reader.map(result, letters, { cols: wide, say }));
    for (make(); !cols && !whole(rows) && wide < 100; make()) wide++;
    // A língua do jogo é a dos nomes que estão no desenho
    const said = result.texts.map(t => Words.plain(t.text ?? "")).join(" ").split(" "), votes = Object.entries(SPOKEN).map(([l, words]) => [l, said.filter(w => words.split(" ").includes(w)).length]).sort((a, b) => b[1] - a[1]), language = votes[0][1] > votes[1][1] ? votes[0][0] : say('pt', 'en');
    const title = result.texts.find(t => t.use === 'title')?.text, recipe = { name: name ?? (title ? title[0].toUpperCase() + title.slice(1) : { pt: 'Jogo do desenho', es: 'Juego del dibujo', fr: 'Jeu du dessin', de: 'Gezeichnetes Spiel' }[language] ?? 'Drawn game'), language, levels: [{ map: rows }] };
    // Um desenho não sabe quanto se salta: sobe-se o salto até se chegar a tudo.
    const far = () => { const { model, problems } = read(recipe, '.', say); return !problems.length && Boolean(unreachable(model, model.levels[0], true)); };
    for (let jump = 3; far() && jump < 9;) recipe.player = { jump: ++jump, jump_time: +(.36 * Math.sqrt(jump / 3)).toFixed(2) };
    if (far()) recipe.player = { ...recipe.player, extra_jumps: 1 };
    return { recipe, unknown, floor: floor.length > 0, doubts: result.texts.filter(t => t.sure < .7).map(t => t.text) };
}
