"""Compares every ayah in the app with two independent Quran texts, letter by letter.

python3 -I tools/check-sources.py QURANENC_FOLDER TANZIL_FILE
QuranEnc must match exactly. Tanzil writes a few signs in another way, so its letters and vowels must match.
"""
import json, re, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
data = json.loads((root / "src/data/quran.json").read_text())
enc, tanzil = Path(sys.argv[1]), {}
for line in Path(sys.argv[2]).read_text(encoding="utf-8").splitlines():
    if line.count("|") == 2:
        s, a, text = line.split("|")
        tanzil[int(s), int(a)] = text
MARKS = {"\u0657": "\u08f0", "\u065e": "\u08f1", "\u0656": "\u08f2"}
fixed = lambda text: "".join(MARKS.get(c, c) for c in text).strip()
ALIKE = {"\u08f0": "\u064b", "\u08f1": "\u064c", "\u08f2": "\u064d", "\u06e1": "\u0652", "\u0649": "\u064a"}

def core(text, vowels):
    """The letters, and with `vowels` their marks, with the two ways of writing each sign made one."""
    text = "".join(ALIKE.get(c, c) for c in text)
    # A tanwin before ba is one vowel and a small mim here, and a full tanwin and a small mim in Tanzil.
    text = re.sub("([\u064e\u064f\u0650])(?=[\u06e2\u06ed])", lambda m: {"\u064e": "\u064b", "\u064f": "\u064c", "\u0650": "\u064d"}[m[1]], text)
    # A hamza before a long alif, and a hamza on a ya.
    text = re.sub("\u0640(\u064e\u0654|\u0654\u064e)\u0627", "\u0621\u064e\u0627", text).replace("\u0623\u0653", "\u0621\u064e\u0627")
    text = re.sub("\u064a([\u064b-\u0650]*)\u0655", lambda m: "\u064a\u0621" + m[1], text.replace("\u0626", "\u064a\u0621"))
    # An alif or waw that is written and not read has a sukun here and a small circle in Tanzil.
    text = text.replace("\u06df", "\u0652").replace("\u0627\u0652", "\u0627")
    return re.sub(r"[^\u0621-\u063a\u0641-\u064a\u0671%s]" % ("\u064b-\u0652\u0670" if vowels else ""), "", text)

wrong, count = [], 0
for surah in data["surahs"]:
    n = surah["number"]
    rows = json.loads(next(iter(sorted(enc.glob(f"english_rwwad-{n}.json")))).read_text())["result"]
    if len(rows) != len(surah["ayahs"]):
        wrong.append((n, "number of ayahs"))
    for row, ayah in zip(rows, surah["ayahs"]):
        a, text = int(row["aya"]), ayah["text"]
        count += 1
        if fixed(row["arabic_text"]) != text.strip():
            wrong.append((n, a, "QuranEnc", row["arabic_text"], text))
        other = tanzil[n, a]
        # Tanzil puts the basmalah at the start of the first ayah.
        if a == 1 and n not in (1, 9):
            other = re.sub(r"^(\S+\s+){4}", "", other) if re.match("\u0628[\u0650\u0651]+\u0633", other) else other
        if core(other, False) != core(text, False):
            wrong.append((n, a, "Tanzil letters", other, text))
        elif core(other, True) != core(text, True):
            wrong.append((n, a, "Tanzil vowels", other, text))
print(count, "ayahs compared with QuranEnc and Tanzil;", len(wrong), "differences")
for row in wrong[:20]:
    print(row)
sys.exit(bool(wrong))
