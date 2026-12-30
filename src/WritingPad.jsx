import React, { useEffect, useRef, useState } from "react";
import { Eraser, Undo2 } from "lucide-react";
import { toBlob } from "./homework.js";

const width = 900, height = 1100;
/** Lined paper with the words to copy printed faintly, under whatever is written on it. */
export const Paper = ({ copy, children }) => <div className="page"><div className="pageLines" aria-hidden="true">{copy && <><p dir="auto">{copy}</p><p dir="auto">{copy}</p></>}</div>{children}</div>;

/** One page to write on with a finger or a pen. `onChange` gets the page as a picture, or "" when it is empty. */
export default function WritingPad({ copy, page, onChange, label }) {
  const canvas = useRef(null), strokes = useRef([]), start = useRef(null), drawing = useRef(null), pen = useRef(false);
  const [count, setCount] = useState(0), [filled, fill] = useState(Boolean(page));
  const draw = (stroke) => {
    const ink = canvas.current.getContext("2d");
    ink.strokeStyle = ink.fillStyle = "#14304a";
    ink.lineCap = ink.lineJoin = "round";
    stroke.forEach(([x, y, size], i) => {
      ink.lineWidth = size;
      ink.beginPath();
      if (!i) { ink.arc(x, y, size / 2, 0, 7); ink.fill(); return; }
      ink.moveTo(stroke[i - 1][0], stroke[i - 1][1]); ink.lineTo(x, y); ink.stroke();
    });
  };
  const paint = () => {
    canvas.current.getContext("2d").clearRect(0, 0, width, height);
    if (start.current) canvas.current.getContext("2d").drawImage(start.current, 0, 0);
    strokes.current.forEach(draw);
  };
  useEffect(() => {
    if (!page) return;
    // Work from an earlier visit. It lies under the new strokes.
    let active = true;
    createImageBitmap(toBlob(page)).then((image) => { if (active) { start.current = image; paint(); } }).catch(() => {});
    return () => { active = false; };
  }, []);
  const changed = () => {
    const some = Boolean(start.current || strokes.current.length);
    setCount(strokes.current.length); fill(some);
    onChange(some ? canvas.current.toDataURL("image/png") : "");
  };
  const points = (event) => {
    const box = canvas.current.getBoundingClientRect(), all = event.nativeEvent.getCoalescedEvents?.() || [];
    return (all.length ? all : [event]).map((one) => [((one.clientX - box.left) / box.width) * width, ((one.clientY - box.top) / box.height) * height, one.pointerType === "pen" && one.pressure ? 4 + one.pressure * 12 : 10]);
  };
  const down = (event) => {
    if (event.pointerType === "pen") pen.current = true;
    // Once a pen is used, a finger or a resting hand draws nothing.
    if (drawing.current || !event.isPrimary || event.button > 0 || (pen.current && event.pointerType === "touch")) return;
    canvas.current.setPointerCapture(event.pointerId);
    drawing.current = { id: event.pointerId, stroke: points(event).slice(-1) };
    draw(drawing.current.stroke);
  };
  const move = (event) => {
    if (drawing.current?.id !== event.pointerId) return;
    const { stroke } = drawing.current, from = stroke.length - 1;
    stroke.push(...points(event));
    draw(stroke.slice(from));
  };
  const up = (event) => {
    if (drawing.current?.id !== event.pointerId) return;
    strokes.current.push(drawing.current.stroke);
    drawing.current = null;
    changed();
  };
  return (
    <div className="pad">
      <Paper copy={copy}><canvas ref={canvas} width={width} height={height} role="img" aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} /></Paper>
      <div className="row"><button type="button" disabled={!count} onClick={() => { strokes.current.pop(); paint(); changed(); }}><Undo2 size={18} /> Undo</button><button type="button" disabled={!filled} onClick={() => { strokes.current = []; start.current = null; paint(); changed(); }}><Eraser size={18} /> Clear page</button></div>
    </div>
  );
}
