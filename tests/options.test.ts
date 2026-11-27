import { describe, expect, it } from "vitest";
import { OptionError, resolveOptions } from "../src/options.js";

describe("resolveOptions", () => {
  it("uses the defaults", () => {
    expect(resolveOptions({}, {})).toEqual({
      type: "default", paperBg: "parchment", accent: "vermilion", font: "google", pageSize: "A4",
      cueSide: "left", sectionNumbers: false, author: undefined, lang: "en",
      orientation: "portrait", toc: false, cover: false, watermark: undefined, logo: undefined,
    });
  });

  it("pairs auto accent with the paper", () => {
    expect(resolveOptions({ "paper-bg": "glacier" }, {}).accent).toBe("prussian");
    expect(resolveOptions({}, { "paper-bg": "platinum" }).accent).toBe("graphite");
    expect(resolveOptions({ "paper-bg": "glacier", accent: "vermilion" }, {}).accent).toBe("vermilion");
  });

  it("lets an explicit flag win over front matter", () => {
    const o = resolveOptions({ type: "default", font: "atkinson" }, { type: "lesson", font: "google", "page-size": "a5" });
    expect(o.type).toBe("default");
    expect(o.font).toBe("atkinson");
    expect(o.pageSize).toBe("A5");
  });

  it("ignores an Obsidian type it doesn't know", () => {
    expect(resolveOptions({}, { type: "meeting-note" }).type).toBe("default");
    expect(resolveOptions({}, { type: "Lesson" }).type).toBe("lesson");
  });

  it("rejects other bad values, naming the layer", () => {
    expect(() => resolveOptions({}, { "paper-bg": "gold" })).toThrow(/front matter paper-bg/);
    expect(() => resolveOptions({ accent: "teal" }, {})).toThrow(OptionError);
    expect(() => resolveOptions({ accent: "teal" }, {})).toThrow(/--accent/);
  });

  it("reads booleans and text", () => {
    expect(resolveOptions({}, { "section-numbers": true }).sectionNumbers).toBe(true);
    expect(resolveOptions({}, { "section-numbers": "off" }).sectionNumbers).toBe(false);
    expect(resolveOptions({ "section-numbers": false }, { "section-numbers": true }).sectionNumbers).toBe(false);
    expect(resolveOptions({}, { author: "Rv" }).author).toBe("Rv");
    expect(resolveOptions({ author: "Someone" }, { author: "Rv" }).author).toBe("Someone");
  });
});
