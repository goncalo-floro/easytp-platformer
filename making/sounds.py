"""Faz os sons e a música do platformer, todos originais. Uso: python making/sounds.py (precisa do NumPy e do ffmpeg)"""
import os
import subprocess
import wave

import numpy as np

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "common", "assets")
RATE = 44100


def tone(start, end, seconds, shape="square", volume=0.3):
    t = np.arange(int(RATE * seconds)) / RATE
    phase = np.cumsum(np.linspace(start, end, len(t))) / RATE
    wavef = {"square": np.where(phase % 1 < 0.5, 1.0, -1.0), "pulse": np.where(phase % 1 < 0.25, 1.0, -1.0),
             "triangle": 4 * np.abs(phase % 1 - 0.5) - 1, "noise": np.random.default_rng(1).uniform(-1, 1, len(t))}[shape]
    fade = np.minimum(1, np.minimum(t / 0.004, (seconds - t) / (seconds * 0.6)))
    return wavef * fade * volume


def save(name, sound, folder="sounds"):
    path = os.path.join(OUT, folder, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with wave.open(path, "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes((np.clip(sound, -1, 1) * 32767).astype("<i2").tobytes())
    return path


NOTES = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def pitch(note):
    return 440 * 2 ** ((NOTES[note[:-1]] + 12 * (int(note[-1]) + 1) - 69) / 12)


def music():
    step = 60 / 132 / 2  # colcheias
    melody = ("E5 . G5 . A5 G5 E5 . D5 . E5 . C5 . . . A4 . C5 . D5 C5 A4 . G4 . A4 C5 D5 . . . "
              "E5 . G5 . A5 G5 E5 . D5 . E5 G5 A5 . . . C6 . A5 . G5 E5 D5 . C5 . D5 E5 C5 . . .").split()
    chords = ["C", "A", "F", "G", "C", "F", "A", "C"]
    bass = {"C": ("C3", "G3"), "A": ("A2", "E3"), "F": ("F2", "C3"), "G": ("G2", "D3")}
    out = np.zeros(int(RATE * step * len(melody)))

    def add(index, sound):
        start = int(RATE * step * index)
        out[start:start + len(sound)] += sound[:len(out) - start]
    for i, note in enumerate(melody):
        if note != ".":
            length = 1
            while i + length < len(melody) and melody[i + length] == ".":
                length += 1
            add(i, tone(pitch(note), pitch(note), step * min(length, 3) * 0.95, "pulse", 0.13))
        low, high = bass[chords[i // 8]]
        if i % 2 == 0:
            add(i, tone(pitch(low if i % 4 == 0 else high), pitch(low if i % 4 == 0 else high), step * 1.6, "triangle", 0.26))
        if i % 4 == 2:
            add(i, tone(1, 1, 0.05, "noise", 0.06))
    return out


def main():
    save("jump.wav", tone(280, 620, 0.16))
    save("double_jump.wav", tone(420, 900, 0.16))
    save("coin.wav", np.concatenate([tone(988, 988, 0.06, "pulse"), tone(1319, 1319, 0.22, "pulse")]))
    save("stomp.wav", tone(320, 70, 0.14) + tone(1, 1, 0.14, "noise", 0.12))
    save("hurt.wav", np.concatenate([tone(300, 180, 0.12), tone(180, 90, 0.2)]))
    save("exit.wav", np.concatenate([tone(pitch(n), pitch(n), 0.13, "pulse") for n in ("C5", "E5", "G5")] + [tone(pitch("C6"), pitch("C6"), 0.45, "pulse")]))
    save("land.wav", tone(160, 70, 0.07, "triangle", 0.4))
    save("swing.wav", tone(1, 1, 0.1, "noise", 0.18) + tone(700, 250, 0.1, "triangle", 0.12))
    save("hit.wav", tone(1, 1, 0.09, "noise", 0.25) + tone(240, 90, 0.09))
    save("shoot.wav", tone(900, 260, 0.14, "pulse", 0.24))
    save("dash.wav", tone(1, 1, 0.18, "noise", 0.16) + tone(200, 520, 0.18, "triangle", 0.2))
    save("die.wav", np.concatenate([tone(pitch(n), pitch(n) * 0.97, 0.16, "pulse") for n in ("E5", "C5", "A4")] + [tone(pitch("E4"), pitch("C4"), 0.5, "pulse")]))
    save("trap.wav", tone(1200, 300, 0.05, "pulse", 0.22) + tone(1, 1, 0.05, "noise", 0.25))
    save("focus.wav", tone(620, 620, 0.04, "pulse", 0.14))
    save("press.wav", np.concatenate([tone(620, 620, 0.04, "pulse", 0.18), tone(930, 930, 0.09, "pulse", 0.18)]))
    source = save("theme.wav", music(), "music")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", source, "-c:a", "libvorbis", "-q:a", "4", source[:-4] + ".ogg"], check=True)
    os.remove(source)


if __name__ == "__main__":
    main()
