/** Blocks in parts of at most `most` characters, each part small enough to lay out at once. */
export function split(list, most = 26000) {
  const parts = [];
  let length = Infinity;
  for (const block of list) {
    if (length + block.text.length > most) { parts.push([]); length = 0; }
    parts.at(-1).push(block);
    length += block.text.length;
  }
  return parts;
}
