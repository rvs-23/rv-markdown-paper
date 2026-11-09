/** Escaping for Typst markup and string literals. */

// Every character Typst markup reads as syntax. `/` stops `//` comments and URL
// auto-links; `-` and `.` stop `--`/`---`/`...` shorthands; `'` and `"` are left
// alone so Typst's smart quotes turn them into typographic quotes. `(` and `;`
// would otherwise continue or end a preceding `#call(...)`.
const MARKUP = /[\\#$*_`<>@[\]~=/\-+.{};(]/g;

export function escapeMarkup(text: string): string {
  return text.replace(MARKUP, (c) => "\\" + c).replace(/\n/g, " ");
}

/** A Typst string literal. */
export function str(text: string): string {
  return `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\t/g, "\\t").replace(/\r/g, "")}"`;
}
