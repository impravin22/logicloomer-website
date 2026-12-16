import React from "react";
import { act, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import { bySlug } from "./components/projects/projects";
import { BASENAME, SITE_TITLE, pageTitle } from "./navigation/routes";
import { elementsIn } from "./domTestKit";

// The shell and the real pages together: what the two sides promised each
// other. A page draws its own `main#main` with the page's one h1 and names
// itself in the tab; the shell draws the skip link, the nav and the footer
// around it, and its links to the home page's sections land on sections the
// home page really has.

const GATEWAY = "mcp-gateway";
const PAGES = [
  ["the home page", "/", SITE_TITLE],
  ["a case page", `/work/${GATEWAY}/`, pageTitle(bySlug(GATEWAY).title)],
  ["a case page no project has", "/work/not-a-project/", pageTitle("Not found")],
  ["the about page", "/about/", pageTitle("About")],
  ["the lab", "/lab/", pageTitle("Lab")],
  ["an address no page has", "/nowhere/", pageTitle("Not found")],
];

const Site = ({ at }) => (
  <MemoryRouter initialEntries={[at]}>
    <App />
  </MemoryRouter>
);

// The lab's code is asked for when its page is first drawn. Reading it takes
// the test runner as long as the machine is busy, which is not what a test
// should wait on, so it is read once here, ahead of every test.
beforeAll(() => import("./pages/Lab"));

// Draws a page, and the lab once its code has answered. Every page but the
// lab is there at once. The lab holds its place first and is drawn when its
// code answers: the page asked for that code before this helper does, so its
// answer comes first, inside act, which then draws the page. No clock decides
// whether the page arrived in time, and nothing here waits on one. The
// heading is the sign that the page is drawn: the loading state has none.
const draw = async (at) => {
  const view = render(<Site at={at} />);
  await act(async () => {
    await import("./pages/Lab");
  });
  expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  return view;
};

// A header or footer is the page's banner or its footer landmark only when
// it is not inside a part of the page: a case page's own header, inside its
// main, is neither. The test library counts every header, so the ones a page
// draws inside its main are left out, as a browser leaves them out.
const outsideMain = (elements) => elements.filter((element) => !screen.getByRole("main").contains(element));

// Every id the page carries, read from its markup.
const pageIds = () => [...document.body.innerHTML.matchAll(/\sid="([^"]*)"/g)].map((match) => match[1]);

const realScrollTo = window.scrollTo;

beforeEach(() => {
  window.localStorage.clear();
  window.scrollTo = jest.fn();
  document.title = "";
});

afterEach(() => {
  window.scrollTo = realScrollTo;
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("style");
});

describe("Every page, in the shell", () => {
  it.each(PAGES)("draws %s as one main, with the page's one heading, between the nav and the footer", async (_, at) => {
    // Arrange
    await draw(at);

    // Act
    const mains = screen.getAllByRole("main");
    const headings = screen.getAllByRole("heading", { level: 1 });

    // Assert
    expect(mains).toHaveLength(1);
    expect(mains[0]).toHaveAttribute("id", "main");
    expect(headings).toHaveLength(1);
    expect(mains[0]).toContainElement(headings[0]);
    expect(outsideMain(screen.getAllByRole("banner"))).toHaveLength(1);
    expect(outsideMain(screen.getAllByRole("contentinfo"))).toHaveLength(1);
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Footer" })).toBeInTheDocument();
  });

  it.each(PAGES)("lets the skip link reach the heading of %s", async (_, at) => {
    // Arrange
    await draw(at);
    const skip = screen.getByRole("link", { name: "Skip to content" });

    // Act
    skip.click();

    // Assert
    expect(skip).toHaveAttribute("href", "#main");
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });

  it.each(PAGES)("names %s in the tab as its page shell does", async (_, at, title) => {
    // Arrange
    await draw(at);

    // Act
    const shown = document.title;

    // Assert
    expect(shown).toBe(title);
  });

  it("gives each kind of page a title of its own", () => {
    // Arrange
    const titles = PAGES.map(([, , title]) => title);

    // Act
    const distinct = new Set(titles);

    // Assert: the two not-found addresses share the one not-found title
    expect(distinct.size).toBe(titles.length - 1);
  });

  it.each(PAGES)("gives no id twice on %s", async (_, at) => {
    // Arrange
    await draw(at);

    // Act
    const ids = pageIds();
    const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);

    // Assert
    expect(repeated).toEqual([]);
  });

  it.each(PAGES)("gives every link on %s a real address: none is a bare # or left empty", async (_, at) => {
    // Arrange
    await draw(at);

    // Act
    const hrefs = elementsIn(document, "a").map((link) => link.getAttribute("href"));
    const placeholders = hrefs.filter((href) => href === null || ["", "#"].includes(href.trim()));

    // Assert
    expect(hrefs.length).toBeGreaterThan(0);
    expect(placeholders).toEqual([]);
  });

  it.each(PAGES)("invents no LinkedIn link on %s, in an address, a name or a word", async (_, at) => {
    // Arrange
    await draw(at);

    // Act
    const mentions = document.body.innerHTML.match(/linkedin/gi);

    // Assert
    expect(mentions).toBeNull();
  });
});

describe("The chrome's links into the home page", () => {
  it("land on sections the home page has", async () => {
    // Arrange
    await draw("/");
    const chrome = [screen.getByRole("navigation", { name: "Primary" }), screen.getByRole("navigation", { name: "Footer" })];

    // Act
    const fragments = chrome
      .flatMap((nav) => within(nav).getAllByRole("link"))
      .map((link) => link.getAttribute("href"))
      .filter((href) => href.startsWith(`${BASENAME}/#`))
      .map((href) => href.slice(`${BASENAME}/#`.length));
    const missing = [...new Set(fragments)].filter((id) => !pageIds().includes(id));

    // Assert
    expect([...new Set(fragments)].sort()).toEqual(["contact", "work"]);
    expect(missing).toEqual([]);
  });

  it("finds the sections the pages agreed on: selected work, all work, the about teaser and contact", async () => {
    // Arrange
    await draw("/");

    // Act
    const present = ["work", "all-work", "about", "contact"].filter((id) => pageIds().includes(id));

    // Assert
    expect(present).toEqual(["work", "all-work", "about", "contact"]);
  });
});
