import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "styled-components";
import { THEMES } from "./Themes";
import { MotionProvider } from "./motion";
import Home from "../pages/Home";
import { PROJECTS, SLUGS } from "./projects/projects";
import { EMAIL, GITHUB_URL, GITLAB_URL, PHONE, PHONE_URL } from "./site";
import { ABOUT_PATH, BASENAME, workPath } from "../navigation/routes";
import { childrenOf, elementsIn } from "../domTestKit";
import { TEXT_SCOPE, loadInternalNames } from "../site/internalNames";

// The whole home page, as it is drawn inside the site's theme and its one
// answer to "is the background motion paused?": its outline, its links, its
// one motion control, and the words it must never show.

// A link that runs script, in any case and after any leading space.
const SCRIPT_SCHEME = /^\s*javascript:/i;
const REGION_NAMES = ["Selected work", "All work", "Open source", "Ventures", "About", "Contact"];
const MODES = ["dark", "light"];
// What must never be drawn: the internal names, read from the private list
// that is kept out of git (see site/internalNames.js). With no such list,
// loading throws and this suite fails.
const INTERNAL_NAMES = loadInternalNames().filter((rule) => rule.scope === TEXT_SCOPE);
// Written as character codes, so this file holds neither dash.
const DASHES = new RegExp(`[${String.fromCharCode(0x2014)}${String.fromCharCode(0x2013)}]`);
// A dot set between two facts, in place of a sentence.
const MIDDLE_DOT = String.fromCharCode(0x00b7);
// Attributes that hold no words: generated class names and drawing data.
const WORDLESS_ATTRIBUTES = ["class", "d", "viewBox", "style"];
const ORIGINAL_MATCH_MEDIA = window.matchMedia;

// The page's fixed addresses: the mail, the phone number, the two profiles,
// the selected work on this page, the about page and each project's page.
const WORK_HREFS = SLUGS.map((slug) => `${BASENAME}${workPath(slug)}`);
const ALLOWED_HREFS = new Set([
  `mailto:${EMAIL}`,
  PHONE_URL,
  GITHUB_URL,
  GITLAB_URL,
  "#work",
  `${BASENAME}${ABOUT_PATH}`,
  ...WORK_HREFS,
]);

// Every list whole and the screen wide, so the page draws every card it has.
const WHOLE_PAGE = "/?all=1&open=1";
const wideScreen = () => {
  window.matchMedia = (query) => ({ ...ORIGINAL_MATCH_MEDIA(query), matches: query.includes("min-width") });
};

const drawPage = (entry = WHOLE_PAGE, mode = "dark") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <ThemeProvider theme={THEMES[mode]}>
        <MotionProvider>
          <Home />
        </MotionProvider>
      </ThemeProvider>
    </MemoryRouter>
  );

const allLinks = () => screen.getAllByRole("link", { hidden: true });
const hrefOf = (link) => link.getAttribute("href") ?? "";
const relTokens = (link) => (link.getAttribute("rel") ?? "").split(/\s+/);
// An element's words as a reader gets them, the visually hidden ones included.
const wordsOf = (element) => element.textContent.replace(/\s+/g, " ").trim();
const levelOf = (heading) => Number(heading.getAttribute("aria-level") ?? heading.tagName.slice(1));
// Every id the page carries, read from its markup.
const pageIds = () => [...document.body.innerHTML.matchAll(/\sid="([^"]*)"/g)].map((match) => match[1]);
// Every word the page puts in front of a reader: its text, and each attribute that can hold words.
const everythingSaid = (root) =>
  [root, ...elementsIn(root)]
    .flatMap((node) => [...node.attributes])
    .filter((attribute) => !WORDLESS_ATTRIBUTES.includes(attribute.name))
    .map((attribute) => attribute.value)
    .concat(root.textContent);

beforeEach(() => {
  wideScreen();
});

afterEach(() => {
  window.matchMedia = ORIGINAL_MATCH_MEDIA;
});

describe("Page outline", () => {
  it("has exactly one h1", () => {
    // Arrange
    const entry = WHOLE_PAGE;

    // Act
    drawPage(entry);

    // Assert
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("never skips a heading level going down the page", () => {
    // Arrange
    drawPage();

    // Act
    const levels = screen.getAllByRole("heading").map(levelOf);
    const skips = levels.flatMap((level, index) =>
      index > 0 && level > levels[index - 1] + 1 ? [`h${levels[index - 1]} to h${level} at heading ${index + 1}`] : []
    );

    // Assert
    expect(levels[0]).toBe(1);
    expect(levels.length).toBeGreaterThan(REGION_NAMES.length + PROJECTS.length);
    expect(skips).toEqual([]);
  });

  it("has exactly six labelled regions, one per section", () => {
    // Arrange
    drawPage();

    // Act
    const regions = screen.getAllByRole("region");

    // Assert
    expect(regions).toHaveLength(REGION_NAMES.length);
    regions.forEach((region, index) => expect(region).toHaveAccessibleName(REGION_NAMES[index]));
  });

  it("gives every element id once, though one project's card and chart are drawn in more than one place", () => {
    // The hero, the selected work and the index can all draw the same
    // project, so each card's link and each chart's arrowhead takes an id of
    // its own. A repeated id fails WCAG 2.1 SC 4.1.1 (Parsing).
    // Arrange
    drawPage();

    // Act
    const ids = pageIds();
    const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
    const arrowheads = ids.filter((id) => id.startsWith("plate-head-"));
    const cardLinks = ids.filter((id) => id.startsWith("card-"));

    // Assert
    expect(cardLinks.length).toBeGreaterThan(PROJECTS.length);
    expect(arrowheads.length).toBeGreaterThan(PROJECTS.length);
    expect(duplicates).toEqual([]);
  });

  it.each(MODES)("draws the same outline in the %s theme", (mode) => {
    // Arrange
    const entry = WHOLE_PAGE;

    // Act
    drawPage(entry, mode);

    const regions = screen.getAllByRole("region");

    // Assert
    expect(regions).toHaveLength(REGION_NAMES.length);
    regions.forEach((region, index) => expect(region).toHaveAccessibleName(REGION_NAMES[index]));
    expect(allLinks().length).toBeGreaterThan(PROJECTS.length);
  });
});

describe("Page links", () => {
  it("only links to the allowed addresses, with no javascript: link and no bare #", () => {
    // Arrange
    drawPage();

    // Act
    const hrefs = allLinks().map(hrefOf);
    const unexpected = hrefs.filter((href) => !ALLOWED_HREFS.has(href));
    const scripted = hrefs.filter((href) => SCRIPT_SCHEME.test(href));
    const placeholders = hrefs.filter((href) => href.trim() === "#" || href.trim() === "");

    // Assert
    expect(hrefs.length).toBeGreaterThan(20);
    expect(unexpected).toEqual([]);
    expect(scripted).toEqual([]);
    expect(placeholders).toEqual([]);
  });

  it("links every project's own page at least once", () => {
    // Arrange
    drawPage();

    // Act
    const hrefs = new Set(allLinks().map(hrefOf));
    const missing = WORK_HREFS.filter((href) => !hrefs.has(href));

    // Assert
    expect(WORK_HREFS).toHaveLength(PROJECTS.length);
    expect(missing).toEqual([]);
  });

  it("opens every new-tab link with noopener and noreferrer", () => {
    // Arrange
    drawPage();

    // Act
    const newTab = allLinks().filter((link) => link.getAttribute("target") === "_blank");
    const unsafe = newTab
      .filter((link) => !["noopener", "noreferrer"].every((token) => relTokens(link).includes(token)))
      .map(hrefOf);

    // Assert
    expect(newTab.length).toBeGreaterThan(0);
    expect(unsafe).toEqual([]);
  });

  it("opens no card in a new tab: a project's page is part of this site", () => {
    // Arrange
    drawPage();

    // Act
    const cards = allLinks().filter((link) => link.id.startsWith("card-"));
    const elsewhere = cards.filter((link) => link.hasAttribute("target"));

    // Assert
    expect(cards.length).toBeGreaterThan(PROJECTS.length);
    expect(elsewhere).toEqual([]);
  });

  it("lands every in-page link on an element the page has", () => {
    // Arrange
    drawPage();

    // Act
    const ids = new Set(pageIds());
    const inPage = allLinks()
      .map(hrefOf)
      .filter((href) => href.startsWith("#"));
    const dangling = inPage.filter((href) => !ids.has(href.slice(1)));

    // Assert
    expect(inPage.length).toBeGreaterThan(0);
    expect(dangling).toEqual([]);
  });

  it("says of every link that opens a new tab that it does, at the end of its words", () => {
    // Arrange
    drawPage();

    // Act
    const newTab = allLinks().filter((link) => link.getAttribute("target") === "_blank");
    const silent = newTab.map(wordsOf).filter((words) => !/, opens in a new tab$/.test(words));

    // Assert
    expect(newTab.length).toBeGreaterThan(0);
    expect(silent).toEqual([]);
  });

  it("links the phone number as written, to the same number with no spaces, in the same tab", () => {
    // Arrange
    drawPage();

    // Act
    const phone = screen.getByRole("link", { name: PHONE });

    // Assert
    expect(PHONE_URL).toMatch(/^tel:\+\d{9,15}$/);
    expect(PHONE_URL).toBe(`tel:${PHONE.replace(/\s/g, "")}`);
    expect(phone).toHaveAttribute("href", PHONE_URL);
    expect(phone).not.toHaveAttribute("target");
  });

  it("names every link and every button in words", () => {
    // Arrange
    drawPage();

    // Act
    const controls = [...allLinks(), ...screen.getAllByRole("button")];
    const unnamed = controls.filter((control) => wordsOf(control).length === 0);

    // Assert
    expect(unnamed).toEqual([]);
  });
});

describe("Page background motion", () => {
  it("has one control that pauses and plays every moving background", async () => {
    // Arrange
    const user = userEvent.setup();
    drawPage();
    const controls = screen.getAllByRole("button", { name: /background motion$/ });

    // Act
    await user.click(controls[0]);

    // Assert
    expect(controls).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Play background motion" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pause background motion" })).not.toBeInTheDocument();
  });

  it("keeps that control in the hero, with the heading it sits under", () => {
    // Arrange
    drawPage();

    // Act
    const [hero] = childrenOf(screen.getByRole("main"));

    // Assert
    expect(within(hero).getByRole("button", { name: "Pause background motion" })).toBeInTheDocument();
    expect(within(hero).getByRole("heading", { level: 1 })).toBeInTheDocument();
  });
});

describe("The owner's wording, across the page", () => {
  it("shows the Marketing Operations card and no internal name, in text or in an attribute", () => {
    // Arrange
    const view = drawPage();

    // Act
    const said = everythingSaid(view.container);
    const found = INTERNAL_NAMES.flatMap((name) => said.filter((text) => name.test(text)));

    // Assert
    expect(screen.getAllByRole("heading", { level: 3, name: "Marketing Operations" }).length).toBeGreaterThan(0);
    expect(INTERNAL_NAMES.length).toBeGreaterThan(0);
    expect(found).toEqual([]);
    const chartNames = screen.getAllByRole("img", { hidden: true }).map((image) => image.getAttribute("aria-label") ?? "");
    expect(chartNames.filter((label) => INTERNAL_NAMES.some((name) => name.test(label)))).toEqual([]);
  });

  it("writes no em dash, no en dash and no dot between facts", () => {
    // Arrange
    const view = drawPage();

    // Act
    const said = everythingSaid(view.container);
    const dashed = said.filter((text) => DASHES.test(text));
    const dotted = said.filter((text) => text.includes(MIDDLE_DOT));

    // Assert
    expect(said.length).toBeGreaterThan(PROJECTS.length);
    expect(dashed).toEqual([]);
    expect(dotted).toEqual([]);
  });
});
