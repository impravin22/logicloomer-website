import fs from "fs";
import path from "path";
import React from "react";
import { render } from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import GlobalStyle from "./globalStyles";
import { dark, light } from "./components/Themes";
import { PAGE_CHANGE_CLASS } from "./navigation/routes";

// The sheet every page shares: the design's record in its first lines, the
// ground and type of the theme in use, anchors that land clear of the nav,
// and how one page changes into the next.

// Jest loads styled-components' server build, which writes a global sheet
// only while rendering to a string. The browser build writes it into the
// document, as the site does, so that is the one these tests read.
jest.mock("styled-components", () => jest.requireActual("styled-components/dist/styled-components.browser.cjs.js"));

const SOURCE = fs.readFileSync(path.join(__dirname, "globalStyles.js"), "utf8");
const TEMPLATE = SOURCE.slice(SOURCE.indexOf("createGlobalStyle`") + "createGlobalStyle`".length);
const EM_DASH = String.fromCharCode(0x2014);
const EN_DASH = String.fromCharCode(0x2013);
const REDUCED = "@media (prefers-reduced-motion:reduce)";
const VENDOR_PREFIX = /^-(?:webkit|moz|ms)-/;

// The sheet as the browser is given it.
const emitted = (theme) => {
  const { unmount } = render(
    <ThemeProvider theme={theme}>
      <GlobalStyle />
    </ThemeProvider>
  );
  const css = document.head.textContent;
  unmount();
  return css;
};

const closingBrace = (css, open) => {
  let depth = 1;
  let at = open + 1;
  while (depth > 0 && at < css.length) {
    if (css[at] === "{") depth += 1;
    if (css[at] === "}") depth -= 1;
    at += 1;
  }
  return at - 1;
};

const declarationsIn = (body) =>
  Object.fromEntries(
    body
      .split(";")
      .map((declaration) => declaration.trim())
      .filter(Boolean)
      .map((declaration) => {
        const colon = declaration.indexOf(":");
        return [declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim()];
      })
      .filter(([property]) => !VENDOR_PREFIX.test(property))
  );

// Every rule of a sheet, in order: its selector, what it declares (vendor
// copies left out), and the media block it sits in, if any.
const rulesOf = (css, media = "") => {
  const rules = [];
  let at = 0;
  while (css.indexOf("{", at) >= 0) {
    const open = css.indexOf("{", at);
    const close = closingBrace(css, open);
    const selector = css.slice(at, open).trim();
    const body = css.slice(open + 1, close);
    if (selector.startsWith("@media")) rules.push(...rulesOf(body, selector));
    else rules.push({ media, selector, declarations: declarationsIn(body) });
    at = close + 1;
  }
  return rules;
};

const ruleFor = (css, selector, media = "") =>
  rulesOf(css).find((rule) => rule.selector === selector && rule.media === media) || null;

const tight = (text) => text.replace(/\s+/g, "");

describe("The design's record", () => {
  const lines = TEMPLATE.split("\n").map((line) => line.trim()).filter(Boolean);
  const record = TEMPLATE.slice(0, TEMPLATE.indexOf("*, *::before"));

  it("opens the sheet with the Hallmark stamp, on its first line", () => {
    // Arrange
    const [first] = lines;

    // Act
    const stamped = /^\/\* Hallmark · shape: index-first · genre: modern-minimal · theme: brand \(Onyx, kept\) · redesign: full$/.test(first);

    // Assert
    expect(stamped).toBe(true);
    expect(record).toContain("nav: edge-aligned, a wordmark and one action");
    expect(record).toContain("footer: a mast, the wordmark over the links");
    expect(record).toContain("modes: light+dark (dark is the default)");
  });

  it("names the stamp's two colours through the dark theme, never as text of its own", () => {
    // Arrange
    // eslint-disable-next-line no-template-curly-in-string -- the text of a template is what is read
    const named = "paper: ${dark.paper} · accent: ${dark.accent} · display: Clash Grotesk · body: Satoshi";

    // Act
    const literals = SOURCE.match(/#[0-9a-f]{3,8}\b/gi);

    // Assert
    expect(record).toContain(named);
    expect(literals).toBeNull();
  });

  it("follows the stamp with the critique line, the waivers and the answers, in the preview's order", () => {
    // Arrange
    const expected = [
      "Hallmark · shape:",
      "Hallmark · pre-emit critique: P4 H4 E4 S5 R4 V3 · weakest: V,",
      "Hallmark · waive 44c ·",
      "Hallmark · waive 26b ·",
      "Hallmark · dismissed F25 ·",
      "Hallmark · waive 79 ·",
      "Hallmark · dismissed 77 ·",
      "Hallmark · answered F20 ·",
    ];

    // Act
    const found = [...record.matchAll(/\/\* (Hallmark · [^·]+·)/g)].map((match) => match[1]);
    const inOrder = expected.map((start) => found.findIndex((line) => line.startsWith(start) || start.startsWith(line)));

    // Assert
    expect(found).toHaveLength(expected.length);
    expect(inOrder).toEqual(expected.map((_, index) => index));
  });

  it("gives every waiver its three fields and every answer its two", () => {
    // Arrange
    const comments = [...record.matchAll(/\/\* Hallmark · (waive|dismissed|answered) ([^*]+)\*\//g)];

    // Act
    const fields = comments.map((match) => [match[1], match[2].split(" · ").length]);

    // Assert
    expect(fields).toEqual([
      ["waive", 3],
      ["waive", 3],
      ["dismissed", 2],
      ["waive", 3],
      ["dismissed", 2],
      ["answered", 2],
    ]);
  });

  it("describes the production site: no line speaks of a preview", () => {
    // Arrange
    const text = SOURCE;

    // Act
    const mentions = text.match(/preview/gi);

    // Assert
    expect(mentions).toBeNull();
  });

  it("holds no em dash and no en dash", () => {
    // Arrange
    const text = SOURCE;

    // Act
    const dashes = [EM_DASH, EN_DASH].filter((dash) => text.includes(dash));

    // Assert
    expect(dashes).toEqual([]);
  });

  it("keeps the record out of the sheet the browser is given, and the first rule whole", () => {
    // Arrange
    const css = emitted(dark);

    // Act
    const [first] = rulesOf(css);

    // Assert
    expect(css).not.toContain("Hallmark");
    expect(first.selector).toBe("*,*::before,*::after");
    expect(first.declarations).toEqual({ margin: "0", padding: "0", "box-sizing": "border-box" });
  });
});

describe("The ground and the type", () => {
  it.each([
    ["dark", dark],
    ["light", light],
  ])("paints the body with the %s theme's paper and sets its type in that theme's ink", (_, theme) => {
    // Arrange
    const css = emitted(theme);

    // Act
    const body = ruleFor(css, "body").declarations;

    // Assert
    expect(body.background).toBe(theme.paper);
    expect(body.color).toBe(theme.ink);
    expect(body["caret-color"]).toBe(theme.focus);
  });

  it("gives the two themes different grounds, so a switch is seen", () => {
    // Arrange
    const grounds = [dark, light].map((theme) => ruleFor(emitted(theme), "body").declarations.background);

    // Act
    const same = grounds[0] === grounds[1];

    // Assert
    expect(same).toBe(false);
  });

  it("clips sideways overflow on the root and the body, so the sticky nav still sticks", () => {
    // Arrange
    const css = emitted(dark);

    // Act
    const both = ruleFor(css, "html,body").declarations;

    // Assert
    expect(both).toEqual({ "overflow-x": "clip" });
    expect(tight(css)).not.toContain("overflow-x:hidden");
  });

  it("draws the focus ring in the theme's focus colour, at once", () => {
    // Arrange
    const css = emitted(light);

    // Act
    const ring = ruleFor(css, ":focus-visible").declarations;

    // Assert
    expect(ring.outline).toBe(`2px solid ${light.focus}`);
    expect(Object.keys(ring).filter((property) => /transition|animation/.test(property))).toEqual([]);
  });

  it("draws no ring round a heading or section that only takes focus as a place to land", () => {
    // Arrange
    const css = emitted(light);

    // Act
    const landing = ruleFor(css, '[tabindex="-1"]:focus').declarations;

    // Assert
    expect(landing.outline).toBe("none");
  });
});

describe("Anchors and the sticky nav", () => {
  it("keeps anything scrolled to, a focused control included, clear of the nav", () => {
    // Arrange
    const css = emitted(dark);

    // Act
    const root = ruleFor(css, "html").declarations;

    // Assert
    expect(root["scroll-padding-top"]).toBe(dark.layout.nav);
  });

  it("lands a place a link names with a margin above it", () => {
    // Arrange
    const css = emitted(dark);

    // Act
    const named = ruleFor(css, "[id]").declarations;

    // Assert
    expect(named).toEqual({ "scroll-margin-top": dark.space.lg });
  });
});

describe("One page into the next", () => {
  const GROUPS = "::view-transition-group(*),::view-transition-old(*),::view-transition-new(*)";
  const CHANGING = `html.${PAGE_CHANGE_CLASS}`;
  const PAGE_GROUPS = GROUPS.split(",")
    .map((part) => `${CHANGING}${part}`)
    .join(",");
  const PAGE_ROOT = `${CHANGING}::view-transition-old(root),${CHANGING}::view-transition-new(root)`;
  const css = emitted(dark);
  const plainRules = rulesOf(css).filter((rule) => rule.media === "");

  it("cross-fades everything a transition moves over the fade duration: the page, and a theme switch with every named part of it", () => {
    // Arrange
    const rule = ruleFor(css, GROUPS);

    // Act
    const { declarations } = rule;

    // Assert
    expect(dark.dur.fade).toBe("360ms");
    expect(declarations).toEqual({
      "animation-duration": dark.dur.fade,
      "animation-timing-function": tight(dark.easePage),
    });
  });

  it("moves the named groups, a card's chart and title among them, over the page duration while one page changes into another", () => {
    // Arrange
    const rule = ruleFor(css, PAGE_GROUPS);

    // Act
    const { declarations } = rule;

    // Assert
    expect(dark.dur.page).toBe("700ms");
    expect(PAGE_CHANGE_CLASS).toBe("changing-page");
    expect(declarations).toEqual({ "animation-duration": dark.dur.page });
  });

  it("keeps the page's own fade at the shorter duration during a change of page", () => {
    // Arrange
    const rule = ruleFor(css, PAGE_ROOT);

    // Act
    const { declarations } = rule;

    // Assert
    expect(declarations).toEqual({ "animation-duration": dark.dur.fade });
  });

  it("gives the page duration to a change of page alone, so a theme switch on a case page fades its title and chart with the rest", () => {
    // Arrange
    const slow = plainRules.filter((rule) => Object.values(rule.declarations).includes(dark.dur.page));

    // Act
    const unscoped = slow.filter((rule) => !rule.selector.split(",").every((part) => part.trim().startsWith(CHANGING)));

    // Assert
    expect(slow.map((rule) => rule.selector)).toEqual([PAGE_GROUPS]);
    expect(unscoped).toEqual([]);
  });

  it("times a change of page after the fade every transition shares, and its root after its named groups", () => {
    // Arrange
    const selectors = plainRules.map((rule) => rule.selector);

    // Act
    const shared = selectors.indexOf(GROUPS);
    const groups = selectors.indexOf(PAGE_GROUPS);
    const root = selectors.indexOf(PAGE_ROOT);

    // Assert
    expect(shared).toBeGreaterThan(-1);
    expect(groups).toBeGreaterThan(shared);
    expect(root).toBeGreaterThan(groups);
  });

  it("animates nothing in a page change for a reader who asked for less motion", () => {
    // Arrange
    const stopped = ruleFor(css, GROUPS, REDUCED);

    // Act
    const scroll = ruleFor(css, "html", REDUCED);

    // Assert
    expect(stopped.declarations).toEqual({ animation: "none !important" });
    expect(scroll.declarations).toEqual({ "scroll-behavior": "auto" });
  });

  it("never transitions every property at once, and animates no size or position", () => {
    // Arrange
    const sheet = tight(TEMPLATE);

    // Act
    const banned = sheet.match(/transition:all|transition-property:(?:all|width|height|top|left)/g);

    // Assert
    expect(banned).toBeNull();
  });
});
