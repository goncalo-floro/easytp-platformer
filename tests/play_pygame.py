"""Joga sozinho um projeto em Pygame, como tests/play.gd faz no Godot. Uso: python tests/play_pygame.py PROJETO [pasta para capturas]

SIMPLE=1 salta as regras do jogo de exemplo.
"""
import os
import sys

os.environ.setdefault("SDL_VIDEODRIVER", "dummy")
os.environ.setdefault("SDL_AUDIODRIVER", "dummy")
PROJECT, SHOTS = os.path.abspath(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else ""
sys.path.insert(0, PROJECT)
os.chdir(os.path.dirname(PROJECT))  # tem de funcionar a partir de qualquer pasta

import pygame  # noqa: E402

import main  # noqa: E402
from src import data  # noqa: E402

game = main.Game(main.NAME)
failed = False
KEY = game.settings.keys


def check(ok, what):
    global failed
    print(("ok      " if ok else "FALHOU  ") + what)
    failed = failed or not ok


def frames(count):
    for _ in range(count):
        game.step()


def press(action, down=True):
    game.input.set(("key", KEY[action]), down)


def tap(action):
    press(action)
    frames(3)
    press(action, False)


def fresh():
    """Como se nunca se tivesse jogado."""
    (data.SAVES / "reached.json").unlink(missing_ok=True)


def shot(name):
    game.draw()
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        pygame.image.save(pygame.display.get_surface(), os.path.join(SHOTS, name + ".png"))


def open_level(number):
    game.input.clear()
    game.go_to_level(number)
    frames(6)
    return game.level.player


def jump(held, start=None):
    hero = game.level.player
    start = hero.y if start is None else start
    top = hero.y
    press("jump")
    for i in range(70):
        if i == held:
            press("jump", False)
        frames(1)
        top = min(top, hero.y)
    press("jump", False)
    return (start - top) / 16


def walks(count):
    hero = game.level.player
    before = hero.x
    press("move_right")
    frames(count)
    press("move_right", False)
    return abs(hero.x - before)


def near_walker(x, y):
    hero = open_level(1)
    frames(10)
    walker = next(e for e in game.level.enemies if e.info["name"] in ("Escaravelho", "Beetle"))
    hero.vx = hero.vy = 0.0
    hero.x, hero.y = walker.x + x, walker.y + y
    return hero, walker


def thing(kind, name):
    return next(t for t in (*game.level.things, *game.level.props) if type(t).__name__ == kind and t.info.get("name") in (name, None))


def rules():
    hero = open_level(1)
    info = hero.info
    frames(20)
    check(hero.on_floor, "o boneco fica de pé no chão")
    start = hero.y
    high = jump(60)
    check(info["jump"] <= high < info["jump"] + 0.6, f"salta {high:.2f} quadrados, para {info['jump']} pedidos")
    check(jump(4) < info["jump"] * 0.75, "largar cedo dá um salto pequeno")
    press("jump")
    frames(26)
    press("jump", False)
    frames(2)
    check((jump(60, start) > info["jump"] + 1) == bool(info["extra_jumps"]), "salto duplo " + ("ligado" if info["extra_jumps"] else "desligado"))
    press("move_right")
    frames(30)
    before = hero.x
    frames(30)
    check(abs((hero.x - before) / 16 * 2 - hero.speed) < 0.7, "anda à velocidade pedida")
    press("move_right", False)
    coin, had = thing("Coin", None), game.coins
    hero.x, hero.y = coin.x, coin.y - 2
    frames(4)
    check(game.coins == had + 1, "apanha uma moeda")

    hero, walker = near_walker(0, -34)
    for _ in range(40):
        frames(1)
        if walker.dead:
            break
    check(walker.dead and hero.health == info["health"] and hero.vy < 0, "saltar em cima mata o inimigo e ressalta")
    frames(70)
    check(walker not in game.level.enemies, "e ele desaparece")
    hero, walker = near_walker(-4, 0)
    frames(8)
    check(hero.health == info["health"] - 1, "tocar de lado tira um coração")
    frames(20)
    check(hero.health == info["health"] - 1, "e não tira outro logo a seguir")
    hero, walker = near_walker(-22, 0)
    walker.speed = 0
    hero.face(1)
    tap("action_1")
    check(hero.sprite.name == "attack", "o primeiro botão ataca")
    frames(20)
    check(walker.dead and hero.health == info["health"], "o golpe mata a curta distância")
    hero, walker = near_walker(-70, 0)
    walker.speed = 0
    hero.face(1)
    tap("action_2")
    frames(12)
    shot("shot")
    frames(38)
    check(walker.dead and not game.level.shots, "o disparo mata ao longe")
    hero = open_level(1)
    frames(20)
    before = hero.x
    tap("action_3")
    frames(12)
    check(hero.x - before > 30, "a investida anda depressa")
    frames(30)

    none = {"damage": 0, "knockback": [0, 0]}
    hero.receive({**none, "stun": 0.5}, hero.x)
    check(walks(12) < 1, "atordoado não anda")
    frames(40)
    hero.receive({**none, "root": 0.5}, hero.x)
    check(walks(12) < 1, "preso não anda")
    frames(40)
    normal = walks(20)
    hero.receive({**none, "slow": 2.0, "slow_speed": 0.4}, hero.x)
    frames(10)
    check(walks(20) < normal * 0.6, "lento anda mais devagar")

    hero = open_level(2)
    trap = next(t for t in game.level.things if t.info.get("closes"))
    hero.x, hero.y = trap.x, trap.y - 3
    frames(6)
    check(hero.rooted > 0 and hero.health == info["health"] - 1 and trap.sprite.name == "off", "a armadilha prende, magoa e fecha-se")
    shot("trap")
    hero = open_level(2)
    mud = next(t for t in game.level.things if t.info.get("impact", {}).get("slow"))
    hero.x, hero.y = mud.x, mud.y - 3
    frames(6)
    check(hero.slowed > 0 and hero.health == info["health"], "a lama só torna lento")
    zone = game.level.zones[0]
    hero.x, hero.y = (zone["x"] + zone["w"] / 2) * 16, (zone["y"] + zone["h"] / 2) * 16
    frames(4)
    check(hero.settings["gravity"] == 0.5, "a zona muda a gravidade")
    gusts = [g for g in game.level.particles.grains if g.behind]
    check(gusts and all(g.vx > 0 for g in gusts), "e o vento vê-se, só na zona dele")
    frames(20)
    shot("wind")
    hero.x, hero.y = 40, 150
    frames(4)
    check(hero.settings["gravity"] == 1, "e sair dela volta ao normal")
    frames(60)
    here = lambda: [g for g in game.level.particles.grains if not g.behind]  # noqa: E731
    check(not here(), "as partículas de um momento desaparecem sozinhas")
    for event, x, y in (("coin", 20, 20), ("hit", 50, 20), ("land", 0, 0)):
        game.level.particles.burst(event, hero.x + x, hero.y - y)
    check(len({id(g.info) for g in here()}) == 3, "cada momento lança as suas")
    frames(8)
    shot("particles")
    hero = open_level(1)
    lift = next(p for p in game.level.props if p.info["solid"] == 2)
    hero.x, hero.y = lift.x, lift.y - 14
    frames(30)
    gap, lift_y = hero.y - lift.y, lift.y
    frames(50)
    check(abs(lift.y - lift_y) > 8 and abs(hero.y - lift.y - gap) < 1, "o elevador leva o boneco")

    hero = open_level(1)
    hero.info["wall_jump"], hero.info["wall_slide"] = True, 1.0
    hero.x, hero.y = 24 * 16 - 5, 9 * 16 + 1
    press("move_right")
    frames(7)  # já fora do instante em que ainda saltava do chão
    wall = hero.wall and not hero.on_floor
    press("jump")
    frames(4)
    check(wall and hero.vy < 0 and hero.vx < 0, "salta para longe da parede")

    hero = open_level(1)
    frames(20)
    safe = hero.x, hero.y
    hero.x, hero.y = 31 * 16, 230
    frames(8)
    check(abs(hero.x - safe[0]) + abs(hero.y - safe[1]) < 8 and hero.health == info["health"] - 1, "cair tira um coração e devolve ao último sítio seguro")
    while hero.health > 0:
        hero.safe = 0
        hero.receive({}, hero.x + 10)
    frames(100)
    check(game.screen and game.screen.name == "lost", "sem corações, acaba o jogo")
    shot("lost")
    button("retry").press()
    frames(8)
    check(game.level and game.level_number == 1 and game.health == game.max_health, "tentar outra vez volta ao nível com os corações todos")


def progress():
    """Pontos de controlo, continuar e bosses."""
    saved = data.SAVES / "progress.json"
    saved.unlink(missing_ok=True)
    game.do("menu")
    check(not button("continue").enabled and game.screen.chosen is button("play"), "sem nada guardado não se pode continuar")
    shot("menu_new")
    fresh()
    game.do("play")
    frames(6)
    check(not saved.exists(), "começar de novo não guarda nada")
    hero = game.level.player
    coin = thing("Coin", None)
    hero.x, hero.y = coin.x, coin.y - 2
    frames(4)
    point = thing("Checkpoint", None)
    hero.x, hero.y = point.x, point.y - 2
    frames(6)
    check(point.on and saved.exists() and game.coins == 1, "o ponto de controlo acende-se e guarda")
    shot("checkpoint")
    frames(20)
    coins = lambda: [t for t in game.level.things if type(t).__name__ == "Coin"]  # noqa: E731
    left, other = len(coins()), coins()[0]
    hero.x, hero.y = other.x, other.y - 2
    frames(4)
    check(game.coins == 2, "apanha outra moeda depois")
    game.do("retry")
    frames(6)
    hero = game.level.player
    check(abs(hero.x - point.x) < 4 and thing("Checkpoint", None).on and game.coins == 1 and len(coins()) == left, "tentar outra vez começa lá, só com as moedas de então")
    again = main.Game(main.NAME)  # como se se tivesse fechado e aberto o jogo
    again.do("continue")
    check(again.level and again.level_number == 1 and abs(again.level.player.x - point.x) < 4 and again.coins == 1, "continuar volta ao mesmo sítio")
    game.do("restart")
    frames(6)
    check(game.level.player.x < 100 and game.coins == 0 and not thing("Checkpoint", None).on, "repetir o nível começa do princípio")

    hero = open_level(3)
    boss, way = game.level.enemies[0], next(t for t in game.level.things if type(t).__name__ == "Exit")
    hero.x, hero.y = way.x, way.y
    frames(5)
    check(way.closed and not hero.finished, "com o boss vivo, a saída está fechada")
    hero.x = boss.x - 100
    frames(4)
    check(game.level.boss is boss, "o boss vê o boneco e aparece a barra")
    slow = boss.walk_speed()
    boss.vx = 0
    boss.receive({"damage": 3, "stun": 2, "knockback": [300, -300]}, hero.x)
    check(boss.phase == 2 and boss.stunned == 0 and boss.vy >= 0 and boss.walk_speed() > slow, "muda de fase, fica mais rápido, e não é empurrado nem atordoado")
    for _ in range(40):
        frames(1)
        game.draw()
    shot("boss")
    boss.receive({"damage": 9}, hero.x)
    hero.x, hero.y = way.x, way.y
    frames(5)
    check(boss.dead and hero.finished, "morto o boss, a saída abre")


def fight(level, hero, boss, time):
    """Contra um boss: dispara de longe, foge quando ele chega perto e salta por cima."""
    away = boss.x - hero.x
    far = 110 if game.input.held("move_left") or game.input.held("move_right") else 70  # quem já vai a fugir, foge mais um bocado
    corner = away > 0 and hero.x < 40 or away < 0 and hero.x > level.columns * 16 - 40
    side = 0 if abs(away) > far else 1 if (away < 0) != corner else -1
    if not side:
        hero.face(away)
    press("move_left", side < 0)
    press("move_right", side > 0)
    press("jump", abs(away) < 55 or any(abs(s.x - hero.x) < 40 and s.targets == "player" for s in level.shots))
    press("action_2", not side and time % 20 < 3)


def levels():
    """Um jogador simples: anda para a direita e salta quando há um buraco, uma parede ou perigo à frente."""
    fresh()
    game.do("play")
    frames(8)
    number, tries, fought = 1, 0, False
    while game.has_level(number):
        level, held, won, time = game.level, 0, False, 0
        hero = level.player
        ground = lambda x, y: 0 <= y < level.rows and 0 <= x < level.columns and level.tiles[y][x] in "#="  # noqa: B023, E731
        while time < 6000 and game.level is level:
            time += 1
            x, y = int(hero.x // 16), int((hero.y - 4) // 16)
            gap = hero.on_floor and not any(ground(x + 1, y + down) for down in range(1, 5))
            things = [e for e in level.enemies if not e.dead] + [t for t in level.things if t.info.get("impact", {}).get("damage")]
            danger = any(0 < t.x - hero.x < 34 and abs(t.y - hero.y) < 24 for t in things)
            boss = next((e for e in level.enemies if e.info["boss"] and not e.dead and abs(e.x - hero.x) < 170), None)
            if boss:
                fought = True
                fight(level, hero, boss, time)
                frames(1)
                if game.screen:
                    break
                continue
            press("move_left", False)
            press("move_right")
            if hero.on_floor and (gap or ground(x + 1, y) or danger):
                held = held + 1 if game.input.held("jump") else 0
                press("jump", held < 6)
            elif hero.vy > 0 or hero.on_floor or (game.health < game.max_health and game.health % 2 == 0 and hero.vy > -260):
                press("jump", False)
            if time in (150, 420):
                shot(f"level_{number}_{time}")
            if hero.finished:
                won = game.health > 0
                break
            frames(1)
        game.input.clear()
        if not won and fought and tries < 3 and game.screen:  # como uma pessoa, tenta outra vez a partir do ponto de controlo
            tries, fought = tries + 1, False
            game.do("retry")
            frames(8)
            continue
        check(won, f"o nível {number} passa-se do princípio ao fim ({time // 60} s, {game.health} vidas, {tries} derrotas)")
        if not won:
            return
        frames(100)
        number += 1
    check(number > 1, "há níveis")
    check(game.screen and game.screen.name == "won", "depois do último nível aparece o fim")
    shot("won")
    if number > 2:  # number já vai um à frente
        game.do("play")
        picker = game.overlays[-1]
        check(picker.name == "levels" and picker.chosen.number == game.count_levels() and all(w.enabled for w in picker.widgets), "depois de os passar, jogar deixa escolher o nível")
        shot("levels")
        click(button("level 2"))
        frames(8)
        check(game.level and game.level_number == 2 and game.coins == 0 and not game.overlays, "e abre o que se escolheu")
        check(game.level.announced > 0.0, "com o nome dele no ecrã")
    fresh()


def button(action):
    screen = game.overlays[-1] if game.overlays else game.screen
    return next(w for w in screen.widgets if w.info.get("action") == action)


def key(code):
    game.read(pygame.event.Event(pygame.KEYDOWN, key=code))
    game.read(pygame.event.Event(pygame.KEYUP, key=code))


def click(widget, x=0.5):
    left, top, w, h = widget.rect
    place = game.view.pixels(left + w * x, top + h / 2, 0, 0).topleft
    for kind in (pygame.MOUSEMOTION, pygame.MOUSEBUTTONDOWN, pygame.MOUSEBUTTONUP):
        game.read(pygame.event.Event(kind, pos=place, button=1))


def menus():
    game.do("menu")
    texts = [game.fill(e["text"]) for e in game.screen.info["elements"] if e["type"] == "text"]
    check("SIMPLE" in os.environ or main.NAME in texts, "o menu tem o nome do projeto")
    shot("menu")
    click(button("options"))
    check(game.overlays[-1].name == "options", "abre as opções")
    music = next(w for w in game.overlays[-1].widgets if getattr(w, "track", "") == "music")
    click(music, 0.25)
    check(abs(game.settings.volumes["music"] - 0.25) < 0.06, "muda o volume da música com o rato")
    shot("options")
    click(button("controls"))
    rows = [w for w in game.overlays[-1].widgets if hasattr(w, "waiting")]
    check(len(rows) == len(game.settings.actions), "mostra os controlos todos")
    click(rows[2])
    shot("controls")
    key(pygame.K_z)
    check(KEY["jump"] == pygame.K_z and data.SAVES.joinpath("settings.json").is_file(), "muda a tecla de saltar")
    game.overlays[-1].choose(rows[-1])
    rows[-1].scroll_to()
    key(pygame.K_ESCAPE)
    click(button("back"))
    check(not game.overlays and game.screen.name == "main", "e volta ao menu")
    game.screen.chosen = game.screen.widgets[-1]
    key(pygame.K_DOWN)  # dá a volta e escolhe o primeiro que se pode usar
    check(game.screen.chosen.enabled, "as setas saltam o que está apagado")
    fresh()
    game.screen.chosen = button("play")
    key(pygame.K_RETURN)
    frames(10)
    check(game.level and game.level_number == 1 and game.coins == 0, "jogar abre o primeiro nível")
    before = game.level.player.y, game.level._cells and game.level.player._clock
    key(pygame.K_ESCAPE)
    frames(6)
    check(game.paused and game.level.player._clock == before[1], "a pausa para o jogo")
    shot("pause")
    click(button("resume"))
    frames(6)
    check(not game.paused and game.level.player._clock > before[1], "e volta a andar")
    for size in ((500, 900), (1921, 1081)):  # janelas de qualquer tamanho
        pygame.display.set_mode(size)
        game.view.resize(pygame.display.get_surface())
        shot(f"window_{size[0]}")


if "SIMPLE" not in os.environ:
    rules()
    progress()
levels()
menus()
print("FALHOU" if failed else "OK")
sys.exit(failed)
