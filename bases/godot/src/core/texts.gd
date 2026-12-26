extends Node
## Os textos do jogo. Para juntar uma língua, copia um dos blocos e traduz.

const LANGUAGE := "{{language}}"
const TEXTS := {
	"pt": {
		"play": "Jogar", "quit": "Sair", "help": "Setas para andar, espaço para saltar",
		"paused": "Pausa", "resume": "Continuar", "menu": "Menu",
		"won": "Conseguiste!", "lost": "Fim do jogo", "again": "Jogar outra vez", "retry": "Tentar outra vez",
		"one_coin": "1 moeda", "coins": "%d moedas",
	},
	"en": {
		"play": "Play", "quit": "Quit", "help": "Arrow keys to move, space to jump",
		"paused": "Paused", "resume": "Resume", "menu": "Menu",
		"won": "You made it!", "lost": "Game over", "again": "Play again", "retry": "Try again",
		"one_coin": "1 coin", "coins": "%d coins",
	},
}


func say(key: String) -> String:
	return TEXTS[LANGUAGE][key]
