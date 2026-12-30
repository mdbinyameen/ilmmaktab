import React, { useState } from "react";
import { ArrowLeft, Check, ChevronRight } from "lucide-react";
import { schedule } from "./lessons/course.js";
import { useSaved } from "./store.js";
import { BookButton } from "./shelf/PaperReader.jsx";
import Voice from "./Voice.jsx";
import { Arabic, Bar, Board, Choice, Recorder } from "./ui.jsx";
import data from "./data/quran.json";

const tones = { madda_normal: "length", madda_permissible: "length", madda_obligatory: "length", madda_necessary: "length", qalaqah: "echo", ham_wasl: "silent", laam_shamsiyah: "silent", slnt: "silent", ghunnah: "nasal", ikhafa: "nasal", ikhafa_shafawi: "nasal", iqlab: "nasal", idgham_ghunnah: "merge", idgham_wo_ghunnah: "merge", idgham_shafawi: "merge", idgham_mutajanisayn: "merge" };
export const toneOf = (rule) => tones[rule];
const views = [["read", "Read"], ["mean", "Meaning"], ["some", "Hide some"], ["all", "Hide all"]];

function Ayah({ ayah, view }) {
  const [peeked, peek] = useState([]);
  if (view === "read") return <p className="ayah" lang="ar" dir="rtl">{ayah.pieces.map(([rule, text], i) => <span key={i} data-tone={tones[rule]}>{text}</span>)}</p>;
  if (view === "mean") return <p className="meanings" dir="rtl">{ayah.words.map(([word, meaning], i) => <span key={i}><Arabic>{word}</Arabic><small dir="ltr">{meaning}</small></span>)}</p>;
  return (
    <p className="ayah hidden" dir="rtl">{ayah.words.map(([word], i) => {
      const covered = (view === "all" || i % 2 === 1) && !peeked.includes(i);
      return covered ? <button key={i} aria-label={`Show word ${i + 1}`} onClick={() => peek([...peeked, i])}><Arabic aria-hidden="true">{word}</Arabic></button> : <Arabic key={i}>{word}</Arabic>;
    })}</p>
  );
}

const keyOf = (number, i) => number + ":" + (i + 1);
export default function Memorise({ surah: open, ayah: at, go, read }) {
  const [cards, setCards] = useSaved("ayahs", {}), [view, setView] = useState("read");
  const surah = data.surahs.find(({ number }) => number === open);
  const all = data.surahs.flatMap(({ number, name, ayahs }) => ayahs.map((_, i) => ({ number, name, i, card: cards[keyOf(number, i)] })));
  const due = all.filter(({ card }) => card?.due <= Date.now()).sort((a, b) => a.card.due - b.card.due);
  if (!surah) return (
    <>
      <div className="titleLine"><h1>Memorise</h1><BookButton onClick={() => read()} /></div>
      <p>Al-Fatihah, then the last part of the Quran from the shortest surahs. Listen to your teacher or a reciter first, then learn one ayah at a time.</p>
      {!!due.length && <button className="main" onClick={() => { setView("all"); go(due[0].number, due[0].i); }}>Revise {due[0].name} {due[0].number}:{due[0].i + 1} ({due.length} due)</button>}
      <ol className="list">{data.surahs.map(({ number, name, ayahs }) => {
        const known = ayahs.filter((_, i) => cards[keyOf(number, i)]).length;
        return <li key={number}><button onClick={() => go(number, 0)}><span className={"number" + (known === ayahs.length ? " done" : "")}>{known === ayahs.length ? <Check size={18} aria-label="Learned" /> : number}</span><span><b>{name}</b><small>{known ? `${known} of ${ayahs.length} ayahs learned` : `${ayahs.length} ayahs`}</small></span><ChevronRight size={18} /></button></li>;
      })}</ol>
      <p className="note">The Quran text is from QuranEnc and was compared letter by letter with Tanzil. Word meanings and Tajweed colours come from Quran.com.</p>
    </>
  );
  const ayah = surah.ayahs[at], key = keyOf(open, at), last = at + 1 === surah.ayahs.length;
  const mark = (right) => { setCards({ ...cards, [key]: schedule(cards[key], right) }); if (right) { if (last) go(null); else go(open, at + 1); setView("read"); } else setView("read"); };
  return (
    <>
      <button className="back" onClick={() => go(null)}><ArrowLeft size={18} /> All surahs</button>
      <div className="titleLine"><h1>{surah.name}</h1><BookButton onClick={() => read(open, at)} /></div>
      <small>Ayah {at + 1} of {surah.ayahs.length}</small>
      <Bar label="Ayahs learned" value={surah.ayahs.filter((_, i) => cards[keyOf(open, i)]).length} of={surah.ayahs.length} />
      <Choice label="View" options={views} value={view} onChange={setView} />
      <Board><Ayah key={key + view} ayah={ayah} view={view} /></Board>
      {view === "read" && <p className="tones"><span data-tone="length">stretch</span> <span data-tone="nasal">hum</span> <span data-tone="merge">merge</span> <span data-tone="echo">echo</span> <span data-tone="silent">silent</span></p>}
      {view === "some" || view === "all" ? <p className="hint">Say the ayah aloud. Tap a covered word if you need it.</p> : null}
      <Voice key={"voice" + open} course="surah" step={surah.name} />
      <Recorder key={key} name={`${surah.name} ${open}-${at + 1}`} />
      <button className="main" onClick={() => mark(true)}><Check size={19} /> I know this ayah</button>
      {cards[key] && <button className="second" onClick={() => mark(false)}>I forgot it</button>}
      <div className="row"><button disabled={!at} onClick={() => go(open, at - 1)}>Previous ayah</button><button disabled={last} onClick={() => go(open, at + 1)}>Next ayah</button></div>
    </>
  );
}
