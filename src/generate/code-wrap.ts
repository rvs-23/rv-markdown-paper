/**
 * Pre-wraps code lines to the panel width. Typst can't mark where it soft-wraps a
 * raw line, so wrapping happens here: each continuation hangs `hang` columns past
 * the line's own indent, and the template draws ↪ in that gap.
 */

export interface Wrapped {
  lines: string[];
  /** 1-based line numbers that are continuations, with the column the ↪ sits at. */
  cont: Array<[number, number]>;
}

export function wrapCode(source: string, maxCols: number, hang = 2): Wrapped {
  const lines: string[] = [];
  const cont: Array<[number, number]> = [];
  for (const raw of source.replace(/\t/g, "    ").split("\n")) {
    const indent = /^ */.exec(raw)![0].length;
    let rest = raw;
    let first = true;
    while (true) {
      const lead = first ? 0 : indent + hang;
      const room = Math.max(maxCols - lead, 8);
      const body = first ? rest : rest.trimStart();
      if (body.length <= room) {
        lines.push(" ".repeat(lead) + body);
        if (!first) cont.push([lines.length, indent]);
        break;
      }
      let cut = pickCut(body, room, Math.max(maxCols - indent - hang, 8), first ? indent + 1 : 1);
      if (cut <= 0) cut = room;
      lines.push(" ".repeat(lead) + body.slice(0, cut).trimEnd());
      if (!first) cont.push([lines.length, indent]);
      rest = body.slice(cut);
      first = false;
    }
  }
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  return { lines, cont };
}

const PUNCT = new Set([",", "(", "[", "{", "."]);
/** A continuation shorter than this many characters reads as a scrap ("))"). */
const MIN_TAIL = 6;

/**
 * Where to break a line that is too long. In order of preference:
 * 1. a space in the last 40% of the room (a space right at the limit is ideal);
 * 2. any earlier space, if everything after it fits on one continuation line;
 * 3. after punctuation in the last 40%, if that leaves more than a scrap;
 * 4. after any punctuation in the last 40%; else a hard cut at the limit.
 * Returns -1 when nothing fits, so the caller cuts at the limit.
 */
function pickCut(body: string, room: number, contRoom: number, minCut: number): number {
  if (body[room] === " ") return room;
  const floor = room * 0.6;
  for (let i = room; i > floor; i--) if (body[i - 1] === " ") return i;
  for (let i = Math.floor(floor); i > minCut; i--) if (body[i - 1] === " " && body.length - i <= contRoom) return i;
  let loose = -1;
  for (let i = room; i > floor; i--) {
    const ch = body[i - 1]!;
    if (!PUNCT.has(ch)) continue;
    const cut = ch === "." ? i - 1 : i;
    if (body.length - cut >= MIN_TAIL) return cut;
    if (loose < 0) loose = cut;
  }
  return loose;
}
