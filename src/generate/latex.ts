/**
 * Checks LaTeX against the commands the vendored mitex package knows. An unknown
 * command makes mitex fail the whole compile, so the generator prints such maths
 * as code with a warning instead.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SPEC = fileURLToPath(new URL("../../typst/packages/preview/mitex/0.2.6/specs/latex/standard.typ", import.meta.url));
// Handled by mitex's parser itself rather than its command table.
const BUILT_IN = ["left", "right", "middle", "begin", "end", "frac", "sqrt", "text"];

let known: Set<string> | null = null;

function commands(): Set<string> {
  if (!known) {
    const names = [...readFileSync(SPEC, "utf8").matchAll(/^\s+"?([A-Za-z]+)"?\s*:/gm)].map((m) => m[1]!);
    known = new Set([...names, ...BUILT_IN]);
  }
  return known;
}

/**
 * `tex` without its comments: an unescaped `%` to the end of its line. `\%` is a
 * literal percent; in `\\%` the `\\` is a line break, so the `%` starts a comment.
 */
export function withoutComments(tex: string): string {
  return tex.replace(/\\[\s\S]|%[^\n]*/g, (m) => (m.startsWith("%") ? "" : m));
}

/** Commands in `tex` that mitex can't convert. */
export function unknownCommands(tex: string): string[] {
  const set = commands();
  const out = new Set<string>();
  for (const m of withoutComments(tex).matchAll(/\\([A-Za-z]+)/g)) if (!set.has(m[1]!)) out.add(m[1]!);
  return [...out];
}

let arity: Map<string, number> | null = null;
const INFIX = ["\\over", "\\atop", "\\choose", "\\brace", "\\brack"];

/** Required arguments per command, from mitex's table: `define-cmd(2)`, `cmd1`, `cmd2`. */
function arities(): Map<string, number> {
  if (!arity) {
    const spec = readFileSync(SPEC, "utf8");
    arity = new Map([["frac", 2], ["sqrt", 1], ["text", 1]]);
    for (const m of spec.matchAll(/^\s+"?([A-Za-z]+)"?\s*:\s*(?:define-cmd\((\d+)|cmd([12])\b)/gm)) arity.set(m[1]!, Number(m[2] ?? m[3]));
  }
  return arity;
}

/**
 * The first structural error mitex would stop the whole compile on, or null:
 * unbalanced braces, an unpaired `\left`/`\right` or `\begin`/`\end`, or a command
 * missing a required argument.
 */
export function latexProblem(tex: string): string | null {
  // Tokens: a command, an escaped character, or one character.
  const toks = [...withoutComments(tex).matchAll(/\\[A-Za-z]+|\\.|\S/gs)].map((m) => m[0]);
  let depth = 0;
  let left = 0;
  const envs: string[] = [];
  const need = arities();
  // A group's name: `{name}` starting at token i, or null.
  const groupName = (i: number): string | null => {
    if (toks[i] !== "{") return null;
    const end = toks.indexOf("}", i);
    return end < 0 ? null : toks.slice(i + 1, end).join("");
  };
  // Index after one argument starting at i, or -1 when there is none.
  const arg = (i: number): number => {
    const t = toks[i];
    if (t === undefined || t === "}" || t === "&" || t === "\\\\" || t === "^" || t === "_") return -1;
    if (t !== "{") return i + 1;
    let d = 0;
    for (let j = i; j < toks.length; j++) {
      if (toks[j] === "{") d++;
      else if (toks[j] === "}" && --d === 0) return j + 1;
    }
    return -1;
  };
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]!;
    if (t === "{") depth++;
    else if (t === "}" && --depth < 0) return "unbalanced }";
    else if (t === "\\left") {
      left++;
      if (arg(i + 1) < 0) return "\\left without a delimiter";
    } else if (t === "\\right" && --left < 0) return "\\right without \\left";
    else if (t === "\\begin" || t === "\\end") {
      const name = groupName(i + 1);
      if (!name) return `${t} without an environment name`;
      if (t === "\\begin") envs.push(name);
      else if (envs.pop() !== name) return `\\end{${name}} does not match`;
    } else if (INFIX.includes(t)) {
      // `a \over b`: something on both sides, within the group.
      const before = toks[i - 1];
      if (before === undefined || before === "{" || arg(i + 1) < 0) return `${t} needs something on both sides`;
    } else if (t.startsWith("\\") && need.has(t.slice(1))) {
      let j = i + 1;
      // `\sqrt[3]{x}`: an optional argument first.
      if (t === "\\sqrt" && toks[j] === "[") {
        const close = toks.indexOf("]", j);
        if (close < 0) return "\\sqrt[ without ]";
        j = close + 1;
      }
      for (let k = 0; k < need.get(t.slice(1))!; k++) {
        j = arg(j);
        if (j < 0) return `${t} is missing an argument`;
      }
    }
  }
  if (depth > 0) return "unbalanced {";
  if (left > 0) return "\\left without \\right";
  if (envs.length) return `\\begin{${envs.at(-1)}} without \\end`;
  return null;
}
