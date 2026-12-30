import React from "react";
import { ArrowLeft, BookOpen, Check, ChevronRight } from "lucide-react";
import { nextLessons } from "./classes.js";
import { SetWork } from "./Homework.jsx";
import { plans } from "./plans.js";
import { Board } from "./ui.jsx";

/** The day of the next lesson that is at least two days away, so there is time to practise. */
function dueDay(item) {
  const at = nextLessons(item).find((start) => start - Date.now() > 2 * 86400000);
  if (!at) return "";
  const day = new Date(at), two = (value) => String(value).padStart(2, "0");
  return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`;
}

/** Ready-made courses. `at` is the course, or the course and its week: "qaida" or "qaida-3". A week opens as a homework that the teacher can change. */
export default function Plans({ item, at = "", homework, go, onSave }) {
  const [id, number] = at.split("-"), plan = plans.find((one) => one.id === id), week = plan?.weeks[Number(number) - 1];
  const given = (one) => homework.some(({ title }) => title === one.name);
  if (week) {
    const start = { title: week.name, task: week.task, copy: week.copy, write: Boolean(week.copy), due: dueDay(item), lesson: week.lesson, ...(week.ayahs || {}) };
    return <><Board><b>In class</b><p>{week.inClass}</p></Board><SetWork key={at} item={item} start={start} onSave={onSave} onClose={() => go("plan", item.id, plan.id)} /></>;
  }
  const next = plan?.weeks.findIndex((one) => !given(one));
  return (
    <>
      <button className="back" onClick={() => (plan ? go("plan", item.id) : go(item.id))}><ArrowLeft size={18} /> {plan ? "All courses" : item.name}</button>
      <h1>{plan ? plan.title : "Ready-made courses"}</h1>
      <p>{plan ? `${plan.about} Choose a week, change anything you like, then save it and send it to the class.` : "Each course has one homework for every week."}</p>
      {plan
        ? <ol className="list">{plan.weeks.map((one, i) => <li key={one.name}><button aria-current={i === next ? "step" : undefined} onClick={() => go("plan", item.id, `${plan.id}-${i + 1}`)}><span className={"number" + (given(one) ? " done" : "")}>{given(one) ? <Check size={18} /> : i + 1}</span><span><b>{one.title}</b><small>{given(one) ? "Homework set" : i === next ? "Next" : `Week ${i + 1}`}</small></span><ChevronRight size={18} /></button></li>)}</ol>
        : <ul className="list">{plans.map((one) => <li key={one.id}><button onClick={() => go("plan", item.id, one.id)}><span className="number"><BookOpen size={18} /></span><span><b>{one.title}</b><small>{one.about} {one.weeks.length} weeks.</small></span><ChevronRight size={18} /></button></li>)}</ul>}
      <p className="note">We wrote these courses from the lessons in this app. No Tajweed teacher has reviewed them yet, so read each homework before you send it.</p>
    </>
  );
}
