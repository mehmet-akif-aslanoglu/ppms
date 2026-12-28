"""Spricht die Texte aus einer JSON-Datei mit Piper und legt sie als WAV ab. Bleibt am Rechner."""
import json
import re
import sys
import wave

from piper import PiperVoice, SynthesisConfig

# Diese Wörter liest die Stimme sonst falsch vor. Rechts steht die Lautschrift.
AUSSPRACHE = {
    r'management\b': 'mˈɛnɪdʒmənt',
    r'\bAdmins\b': 'ˈadmɪns',
    r'\bNotiz\b': 'noːtˈiːts',
    r'\bNotizen\b': 'noːtˈiːtsən',
    r'\bvertippt\b': 'fɛɾtˈɪpt',
    r'\bzugeteilt\b': 'tsˈuːɡətˌaɪlt',
    r'\bungeplant\b': 'ˈʊnɡəplˌɑːnt',
    r'\bhierher\b': 'hˈiːɾheːɾ',
}


def aussprache(text):
    for wort, laute in AUSSPRACHE.items():
        # Das Satzzeichen muss mit hinein, sonst hört die Stimme das Satzende nicht.
        text = re.sub(wort + r'([.,!?]?)', rf'[[{laute}\1]]', text)
    return text


stimme, texte, ziel = sys.argv[1:]
sprecher = PiperVoice.load(stimme)


def sprich(text):
    # Nach einer Lautschrift erkennt die Stimme den neuen Satz nicht selbst.
    for teil in re.split(r'(?<=[.!?]\]\]) ', aussprache(text)):
        yield from sprecher.synthesize(teil, SynthesisConfig(length_scale=1.05))


with open(texte, encoding='utf-8') as datei:
    liste = json.load(datei)
for i, text in enumerate(liste):
    with wave.open(f'{ziel}/{i}.wav', 'wb') as wav:
        erster = True
        for satz in sprich(text):
            if erster:
                wav.setframerate(satz.sample_rate)
                wav.setsampwidth(satz.sample_width)
                wav.setnchannels(satz.sample_channels)
            else:
                # Kurze Pause zwischen zwei Sätzen
                wav.writeframes(bytes(int(satz.sample_rate * 0.35) * satz.sample_width))
            wav.writeframes(satz.audio_int16_bytes)
            erster = False
