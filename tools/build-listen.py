"""Builds src/data/listen.json: how each practice word and Tajweed example sounds, and which sounds its rule is about.

Run it when a Qaida word or a Tajweed example changes:
  node tools/listen-items.mjs | PYTHONPATH=FOLDER_WITH_imam.py python tools/build-listen.py | node tools/listen-check.mjs
It needs quran-transcript 0.6.4 (newer versions renamed the rules) and imam.py from HisnLabs/tajweed-v2.
test/listen.test.js compares every line with this app's own reading of the word.
"""
import json
import re
import sys

import imam

# QuranEnc and the phonetizer's text write some endings differently.
MARKS = [("\u08f0", "\u064b\u06ed"), ("\u08f1", "\u064c\u06ed"), ("\u08f2", "\u064d\u06e2"),
         ("\u06e1", "\u0652"), ("\u0657", "\u064b\u06ed"), ("\u065e", "\u064c\u06ed"), ("\u0656", "\u064d\u06e2"),
         ("\u064e\u06e2", "\u064b\u06e2"), ("\u064f\u06e2", "\u064c\u06e2"), ("\u0650\u06ed", "\u064d\u06ed"), ("\u0627\u0652", "\u0627\u06df")]
NEXT = "هُوَ"  # before ه every ending is read clearly, so this gives the reading that does not stop


def spelled(text):
    """The marks as the phonetizer expects them, with the shaddah before the vowel."""
    text = re.sub("[\u06d6-\u06da]", "", text)  # signs for where to stop
    for ours, theirs in MARKS:
        text = text.replace(ours, theirs)
    return re.sub("([\u064b-\u0650\u06e2\u06ed]+)\u0651", "\u0651\\1", text)


def reading(words, joined):
    if joined:  # the signs for a merged n or a long stretch at the very end belong to another next word
        words = words[:-1] + [re.sub("[\u06e2\u06ed\u0653](?=\u0627?$)", "", words[-1]), NEXT]
    ref = imam.expected(words)
    end = ref.spans[-1][0] if joined else len(ref.phonemes)
    return [ref.phonemes[:end], [[u.s, u.e, u.rule or u.kind] for u in ref.units if u.e <= end]]


out, failed = {}, []
for ar in json.load(sys.stdin):
    words = spelled(ar).split(" ")
    try:
        both = [reading(words, False), reading(words, True)]
    except Exception as error:
        failed.append(f"{ar}: {error!r}"[:120])
        continue
    out[ar] = both if both[0] != both[1] else both[:1]
print("{\n" + ",\n".join(json.dumps(k, ensure_ascii=False) + ":" + json.dumps(v, ensure_ascii=False, separators=(",", ":")) for k, v in out.items()) + "\n}")
print(len(out), "readings,", len(failed), "failed", *failed, sep="\n", file=sys.stderr)
