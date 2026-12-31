import React, { useMemo, useState } from "react";
import { ArrowLeft, Check, ChevronRight } from "lucide-react";
import { feel } from "./shelf/haptics.js";
import { lessons, schedule } from "./lessons/course.js";
import { useSaved } from "./store.js";
import { Arabic, Bar, Board, mix, Mixed } from "./ui.jsx";
import data from "./data/quran.json";

const book = new Map(lessons.flatMap(({ words }) => words));
// Two meanings with a word in common would make both answers look right.
const terms = (text) => text.toLowerCase().match(/[a-z-]+/g).filter((x) => !["he", "the", "a", "is", "of", "all"].includes(x));
const shared = (a, b) => a === b || terms(a).some((x) => terms(b).includes(x));
const wordQuestion = ([word, meaning]) => ({ word, prompt: word, answer: meaning, options: mix([meaning, ...mix([...new Set(book.values())].filter((x) => !shared(x, meaning))).slice(0, 3)]) });
const isArabic = (text) => /[\u0600-\u06ff]/.test(text) && !/[a-z]/i.test(text);
const Text = ({ children }) => (isArabic(children) ? <Arabic>{children}</Arabic> : <bdi><Mixed>{children}</Mixed></bdi>);

function Quiz({ items, onWord, children }) {
  const [at, move] = useState(0), [score, add] = useState(0), [picked, pick] = useState(null);
  if (at >= items.length) return children(score);
  const { prompt, answer, options, word } = items[at];
  return (
    <>
      <Bar label="Questions" value={at} of={items.length} />
      <Board><p className={isArabic(prompt) ? "big" : ""} dir="auto"><Text>{prompt}</Text></p></Board>
      <div className="answers">{options.map((option) => <button key={option} disabled={picked !== null} className={picked === null ? "" : option === answer ? "right" : option === picked ? "wrong" : ""} onClick={() => { feel(option === answer ? "done" : "tap"); pick(option); if (word) onWord(word, option === answer); if (option === answer) add(score + 1); }}><Text>{option}</Text></button>)}</div>
      <div role="status">{picked !== null && <p>{picked === answer ? "Correct" : <>The answer is <Text>{answer}</Text></>}</p>}</div>
      {picked !== null && <button className="main" onClick={() => { pick(null); move(at + 1); }}>Next</button>}
    </>
  );
}

function Verse({ rule, reference, note }) {
  const [chosen, choose] = useState(null), { words, marked, name } = data.course[rule + " " + reference];
  return (
    <Board className="verse">
      <p dir="rtl">{words.map(([word], i) => <button key={i} className={marked.includes(i) ? "point" : ""} aria-pressed={chosen === i} onClick={() => choose(chosen === i ? null : i)}><Arabic>{word}</Arabic></button>)}</p>
      <p role="status" className="gloss">{chosen === null ? "Tap a word for its meaning." : words[chosen][1]}</p>
      <p><Mixed>{note}</Mixed></p><small>{name} {reference}</small>
    </Board>
  );
}

function Lesson({ lesson, onWord, onPass, next }) {
  const [quiz, start] = useState(false);
  const items = useMemo(() => quiz ? [...lesson.words.map(wordQuestion), ...lesson.questions.map(([prompt, answer, ...rest]) => ({ prompt, answer, options: mix([answer, ...rest]) }))] : [], [quiz]);
  if (quiz) return <Quiz items={items} onWord={onWord}>{(score) => (score >= Math.ceil(items.length * 0.7)
    ? <Board role="status"><b>{score} of {items.length}</b><p>Well done. These words will come back in your review.</p><button className="main" onClick={() => { onPass(); next(); }}>Next lesson</button></Board>
    : <Board role="status"><b>{score} of {items.length}</b><p>Read the lesson once more, then try again. You need 70% to finish it.</p><button className="main" onClick={() => start(false)}>Back to the lesson</button></Board>)}</Quiz>;
  return (
    <article>
      <small>Lesson {lesson.number} of {lessons.length}</small>
      <h1>{lesson.title}</h1><Arabic className="term">{lesson.arabic}</Arabic><p className="goal">{lesson.goal}</p>
      {lesson.text.map((text) => <p key={text}><Mixed>{text}</Mixed></p>)}
      {!!lesson.table.length && <table><tbody>{lesson.table.map(([label, arabic, note]) => <tr key={label}><th scope="row"><Mixed>{label}</Mixed></th><td><Arabic>{arabic}</Arabic></td><td><Mixed>{note}</Mixed></td></tr>)}</tbody></table>}
      <h3>See it in the Quran</h3>
      {lesson.verses.map(([reference, note]) => <Verse key={reference} rule={lesson.rule} reference={reference} note={note} />)}
      <h3>Words to remember</h3>
      <dl>{lesson.words.map(([word, meaning]) => <div key={word}><dt><Arabic>{word}</Arabic></dt><dd>{meaning}</dd></div>)}</dl>
      <button className="main" onClick={() => start(true)}>Practise</button>
    </article>
  );
}

export default function Course({ at, go }) {
  const [done, setDone] = useSaved("arabic", []), [cards, setCards] = useSaved("words", {}), [review, setReview] = useState(null);
  const onWord = (word, right) => setCards({ ...cards, [word]: schedule(cards[word], right) });
  const due = Object.keys(cards).filter((word) => book.has(word) && cards[word].due <= Date.now()), lesson = lessons[at];
  const upNext = lessons.find(({ number }) => !done.includes(number));
  return (
    <>
      <button className="back" onClick={() => (review ? setReview(null) : go(lesson ? null : "home"))}><ArrowLeft size={18} /> {lesson || review ? "All lessons" : "Learn"}</button>
      {review ? <Quiz items={review} onWord={onWord}>{(score) => <Board role="status"><b>{score} of {review.length}</b><p>Words you missed come back in about ten minutes.</p><button className="main" onClick={() => setReview(null)}>Done</button></Board>}</Quiz>
      : lesson ? <Lesson key={at} lesson={lesson} onWord={onWord} onPass={() => setDone([...new Set([...done, lesson.number])])} next={() => go(at + 1 < lessons.length ? at + 1 : null)} /> : <>
        <h1>Understand Quranic Arabic</h1>
        <p>A small number of words come again and again in the Quran, so progress comes quickly.</p>
        <Bar label="Progress" value={done.length} of={lessons.length} />
        {upNext && <button className="main" onClick={() => go(upNext.number - 1)}>{done.length ? "Continue" : "Start"}: {upNext.title}</button>}
        {!!due.length && <button className="second" onClick={() => setReview(mix(due).slice(0, 12).map((word) => wordQuestion([word, book.get(word)])))}>Review {Math.min(due.length, 12)} words</button>}
        <ol className="list">{lessons.map((item, i) => <li key={item.number}><button onClick={() => go(i)}><span className={"number" + (done.includes(item.number) ? " done" : "")}>{done.includes(item.number) ? <Check size={18} aria-label="Done" /> : item.number}</span><span><b>{item.title}</b><small>{item.goal}</small></span><ChevronRight size={18} /></button></li>)}</ol>
        <p className="note">These lessons are in English only. No teacher has reviewed them yet. Word meanings come from Quran.com.</p>
      </>}
    </>
  );
}
