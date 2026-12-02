import React from "react";
import fs from "fs";
import path from "path";
import { render } from "@testing-library/react";
import Rich, { richParts } from "./richText";
import { PROJECTS } from "../projects/projects";

// Copy with its strong spans: text between two pairs of asterisks is set in
// the stronger weight. Everything else, markup included, is plain text.

// The text of each strong element in a piece of markup, in order.
const strongTexts = (markup) => [...markup.matchAll(/<strong>(.*?)<\/strong>/g)].map((match) => match[1]);
const COPY_FIELDS = ["useCase", "users", "problem", "built", "decision", "outcome", "next", "brief", "figure"];

describe("richParts", () => {
  it("returns plain text as one part that is not strong", () => {
    // Arrange
    const text = "The server holds every rule.";

    // Act
    const parts = richParts(text);

    // Assert
    expect(parts).toEqual([{ text, strong: false }]);
  });

  it("splits several spans from the text around them, in order", () => {
    // Arrange
    const text = "**The model never produces a price**. It reads; **one code path** for every change.";

    // Act
    const parts = richParts(text);

    // Assert
    expect(parts).toEqual([
      { text: "The model never produces a price", strong: true },
      { text: ". It reads; ", strong: false },
      { text: "one code path", strong: true },
      { text: " for every change.", strong: false },
    ]);
  });

  it.each([
    ["an opening pair with no close", "a **b", [{ text: "a **b", strong: false }]],
    ["a pair left open after a closed span", "**a** and **b", [{ text: "a", strong: true }, { text: " and **b", strong: false }]],
    ["two pairs with nothing between", "a **** b", [{ text: "a **** b", strong: false }]],
    ["a lone pair", "**", [{ text: "**", strong: false }]],
    ["single asterisks", "2 * 3 * 4", [{ text: "2 * 3 * 4", strong: false }]],
  ])("leaves %s as written", (what, text, expected) => {
    // Arrange
    const input = text;

    // Act
    const parts = richParts(input);

    // Assert
    expect(parts).toEqual(expected);
  });

  it.each([["an empty string", ""], ["undefined", undefined], ["null", null]])("returns no parts for %s", (what, text) => {
    // Arrange
    const input = text;

    // Act
    const parts = richParts(input);

    // Assert
    expect(parts).toEqual([]);
  });

  it("reads a number as its digits", () => {
    // Arrange
    const input = 1300;

    // Act
    const parts = richParts(input);

    // Assert
    expect(parts).toEqual([{ text: "1300", strong: false }]);
  });
});

describe("Rich", () => {
  it("renders plain text with no strong element", () => {
    // Arrange
    const text = "Staff query their own platform data from Claude.";

    // Act
    const { container } = render(<Rich text={text} />);

    // Assert: the text and nothing wrapped round it
    expect(container.innerHTML).toBe(text);
  });

  it("renders each span as a strong element and drops its asterisks", () => {
    // Arrange
    const text = "Read-only by design: **whatever you can see is what Claude sees**. New tools ship **behind an allowlist**.";

    // Act
    const { container } = render(<Rich text={text} />);

    // Assert
    expect(strongTexts(container.innerHTML)).toEqual(["whatever you can see is what Claude sees", "behind an allowlist"]);
    expect(container.innerHTML).toBe(
      "Read-only by design: <strong>whatever you can see is what Claude sees</strong>. New tools ship <strong>behind an allowlist</strong>."
    );
    expect(container.textContent).toBe(
      "Read-only by design: whatever you can see is what Claude sees. New tools ship behind an allowlist."
    );
  });

  it("renders an unmatched pair of asterisks as the characters they are", () => {
    // Arrange
    const text = "**done** but **not done";

    // Act
    const { container } = render(<Rich text={text} />);

    // Assert
    expect(strongTexts(container.innerHTML)).toEqual(["done"]);
    expect(container.textContent).toBe("done but **not done");
  });

  it.each([["an empty string", ""], ["no text", undefined], ["null", null]])("renders nothing for %s", (what, text) => {
    // Arrange
    const draw = () => render(<Rich text={text} />);

    // Act
    const { container } = draw();

    // Assert
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    ["an image with a handler", "<img src=x onerror=alert(1)>"],
    ["a script", "<script>alert(1)</script>"],
    ["a strong span holding markup", "**<img src=x onerror=alert(1)>**"],
    ["a link with a script address", '<a href="javascript:alert(1)">x</a>'],
    ["an entity", "&lt;b&gt; &amp; &#x3C;script&#x3E;"],
  ])("renders %s as literal text, never as markup", (what, text) => {
    // Arrange
    const plain = text.replace(/\*\*/g, "");

    // Act
    const { container } = render(<Rich text={text} />);

    // Assert
    expect(container.textContent).toBe(plain);
    expect(container.innerHTML).not.toMatch(/<(?:img|script|a|b)\b/i);
  });

  it("never writes raw markup: the source has no way to set HTML from a string", () => {
    // Arrange
    const source = fs.readFileSync(path.join(__dirname, "richText.js"), "utf8");

    // Act
    const unsafe = ["dangerouslySetInnerHTML", "innerHTML", "insertAdjacentHTML", "document.write"].filter((way) =>
      source.includes(way)
    );

    // Assert
    expect(unsafe).toEqual([]);
  });

  it("leaves no asterisk behind in any piece of the site's copy", () => {
    // Arrange
    const copy = PROJECTS.flatMap((project) =>
      COPY_FIELDS.filter((field) => field in project).map((field) => [`${project.slug}.${field}`, project[field]])
    );

    // Act
    const leftovers = copy
      .map(([where, text]) => [where, render(<Rich text={text} />).container.textContent])
      .filter(([, shown]) => shown.includes("*"))
      .map(([where]) => where);
    const marked = copy.filter(([, text]) => text.includes("**"));

    // Assert
    expect(copy.length).toBeGreaterThan(100);
    expect(marked.length).toBeGreaterThan(10);
    expect(leftovers).toEqual([]);
  });
});
