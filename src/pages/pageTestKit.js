// What the page tests share: the site's routes around a stand-in home page,
// each page followed by the arrival the app gives it, a reading of where the
// router is, a reading of the styles an element was given, and a scan for
// names that must never reach a page. Test support only: no page imports
// this file.
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import { MemoryRouter, Route, Routes, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { dark } from "../components/Themes";
import { Page } from "../navigation/Arrival";
import { ABOUT_PATH, ALL_WORK_ID, HOME_PATH, LAB_PATH, WORK_ID, WORK_ROUTE } from "../navigation/routes";
import { RestoreOnReturn, useSiteNavigation } from "../navigation/viewTransition";
import { TEXT_SCOPE, loadInternalNames } from "../site/internalNames";
import About from "./About";
import CaseStudy from "./CaseStudy";
import Lab from "./Lab";
import NotFound from "./NotFound";

/** The id of the control on the stand-in home page that opens a page. */
export const OPENER_ID = "opener";

const PROBE = "probe";

// The home page, as far as the other pages need one: the two sections their
// links name, and one control that opens whatever address a test asks for,
// the way a card does.
const HomeStub = ({ opens }) => {
  const { open } = useSiteNavigation();
  return (
    <main id="main">
      <h1>Home page</h1>
      <button type="button" id={OPENER_ID} onClick={() => open(opens, { focusId: OPENER_ID })}>
        Open the page
      </button>
      <section id={WORK_ID}>Selected work</section>
      <section id={ALL_WORK_ID}>All work</section>
    </main>
  );
};

// What the router holds, written where a test can read it, the browser's own
// Back, and a write to the entry in hand, as the site makes just before the
// reader leaves a page. A plain span: an output element would be one more
// status region.
const Probe = () => {
  const location = useLocation();
  const type = useNavigationType();
  const navigate = useNavigate();
  return (
    <>
      <span
        data-testid={PROBE}
        data-path={location.pathname}
        data-hash={location.hash}
        data-type={type}
        data-state={JSON.stringify(location.state)}
      />
      <button type="button" onClick={() => navigate(-1)}>
        Browser back
      </button>
      <button type="button" onClick={() => navigate(location, { replace: true, state: { noted: true } })}>
        Write on this entry
      </button>
    </>
  );
};

/**
 * Draws the site at an address: the four pages on their routes, each inside
 * the Page the app draws its routes in, so focus on arrival is decided here as
 * it is on the site; a stand-in for the home page; and the probe.
 *
 * @param {{entries: Array<(string|object)>, index: ?number, opens: string, theme: object}=} options
 *     `entries` is the history to start from (the last one is shown, unless
 *     `index` says otherwise); `opens` is the address the home page's control
 *     opens; `theme` defaults to the dark theme.
 * @returns {object} What Testing Library's render returns.
 */
export const renderSite = ({ entries = [HOME_PATH], index, opens = ABOUT_PATH, theme = dark } = {}) =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={entries} initialIndex={index}>
        <Routes>
          <Route path={HOME_PATH} element={<HomeStub opens={opens} />} />
          <Route
            path={WORK_ROUTE}
            element={
              <Page>
                <CaseStudy />
              </Page>
            }
          />
          <Route
            path={ABOUT_PATH}
            element={
              <Page>
                <About />
              </Page>
            }
          />
          <Route
            path={LAB_PATH}
            element={
              <Page>
                <Lab />
              </Page>
            }
          />
          <Route
            path="*"
            element={
              <Page>
                <NotFound />
              </Page>
            }
          />
        </Routes>
        <RestoreOnReturn />
        <Probe />
      </MemoryRouter>
    </ThemeProvider>
  );

/**
 * Where the router is, and how it got there.
 *
 * @returns {{path: string, hash: string, type: string, state: *}}
 */
export const probe = () => {
  const { path, hash, type, state } = screen.getByTestId(PROBE).dataset;
  return { path, hash, type, state: JSON.parse(state) };
};

/**
 * Stands in for the two scrolling calls jsdom does not have. Call it in
 * beforeEach with the test runner's own spy maker, and call what it returns
 * in afterEach.
 *
 * @param {function(): function} spy Makes one recording function, such as
 *     jest.fn.
 * @returns {function(): void} Puts the real ones back.
 */
export const mockScrolling = (spy) => {
  const realScrollTo = window.scrollTo;
  const realScrollIntoView = Element.prototype.scrollIntoView;
  window.scrollTo = spy();
  Element.prototype.scrollIntoView = spy();
  return () => {
    window.scrollTo = realScrollTo;
    Element.prototype.scrollIntoView = realScrollIntoView;
  };
};

/**
 * Clicks a link and says whether the page left the click to the browser, as
 * it must for a click meant for a new tab or window. jsdom cannot follow a
 * link, so the click is stopped once the page has had its say.
 *
 * @param {Element} link The link to click.
 * @param {object=} init The click's own details, such as {metaKey: true}.
 * @returns {boolean} True when nothing on the page took the click.
 */
export const leftToTheBrowser = (link, init) => {
  let taken = null;
  const afterThePage = (event) => {
    taken = event.defaultPrevented;
    event.preventDefault();
  };
  document.addEventListener("click", afterThePage);
  fireEvent.click(link, init);
  document.removeEventListener("click", afterThePage);
  return taken === false;
};

// Names used inside the company. None may reach a page, in its words or in
// anything a screen reader meets. They are kept out of git and read from a
// private file (see site/internalNames.js); with no such file, loading
// throws and every suite that reads a page fails.
const INTERNAL_NAMES = loadInternalNames();

// Class names carry no copy; a style holds only values from the theme.
const SKIPPED_ATTRIBUTES = ["class", "style"];

const attributeValues = (element) =>
  [...element.attributes].filter((attribute) => !SKIPPED_ATTRIBUTES.includes(attribute.name)).map((attribute) => attribute.value);

/**
 * Every piece of text a page shows or says: its text nodes and the values of
 * its attributes (ids, addresses, accessible names).
 *
 * @param {Element} root The element to read.
 * @returns {Array<string>}
 */
export const everythingSaidIn = (root) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  const found = [...attributeValues(root)];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    found.push(...(node.nodeType === Node.TEXT_NODE ? [node.nodeValue] : attributeValues(node)));
  }
  return found;
};

/**
 * The internal names a page shows or says.
 *
 * @param {Element} root The element to read.
 * @param {ReadonlyArray<{scope: string, find: function(string): Array<string>}>=} rules
 *     The names to look for (see site/internalNames.js). Defaults to the
 *     private list; a test that proves the scan passes made-up ones.
 * @returns {Array<string>} Each name found; none on a clean page.
 */
export const internalNamesIn = (root, rules = INTERNAL_NAMES) => {
  const said = everythingSaidIn(root).join("\n");
  return rules.filter((rule) => rule.scope === TEXT_SCOPE).flatMap((rule) => rule.find(said));
};

/**
 * The dashes the site never writes: an em dash and an en dash, by character
 * code so this file holds neither.
 *
 * @param {Element} root The element to read.
 * @returns {Array<string>} Each one found.
 */
export const dashesIn = (root) => {
  const banned = new RegExp(`[${String.fromCharCode(0x2014)}${String.fromCharCode(0x2013)}]`, "g");
  return [...everythingSaidIn(root).join("\n").matchAll(banned)].map((match) => match[0]);
};

const RULE = /([^{}]+)\{([^{}]*)\}/g;
const COMMENT = /\/\*[^]*?\*\//g;

// A selector with its spacing made even, so ".a > .b" and ".a>.b" are one.
const spaced = (selector) => selector.replace(/\s*>\s*/g, ">").replace(/\s+/g, " ").trim();

const declarationsOf = (body) =>
  Object.fromEntries(
    body
      .split(";")
      .map((line) => line.split(":"))
      .filter((parts) => parts.length >= 2)
      .map(([name, ...value]) => [name.trim(), value.join(":").trim()])
  );

/**
 * The styles styled-components wrote for an element, read from the page's
 * style sheets: every declaration under a selector made of one of the
 * element's own classes and `suffix`. Later rules win, as they do on a page;
 * a rule inside a media query is read as if it applied.
 *
 * @param {Element} element The element drawn.
 * @param {string=} suffix What follows the element's class in the selector,
 *     such as ":hover" or " .edge".
 * @returns {Object<string, string>} Each property and its value.
 */
export const styleOf = (element, suffix = "") => {
  const sheet = [...document.querySelectorAll("style")]
    .map((tag) => tag.textContent)
    .join("\n")
    .replace(COMMENT, "");
  const selectors = [...element.classList].map((name) => spaced(`.${name}${suffix}`));
  return [...sheet.matchAll(RULE)]
    .filter(([, selector]) => selector.split(",").some((one) => selectors.includes(spaced(one))))
    .reduce((found, [, , body]) => ({ ...found, ...declarationsOf(body) }), {});
};

const HEX_COLOUR = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;

// WCAG 2.1 relative luminance of one six-digit hex colour.
const luminanceOf = (hex) => {
  const match = HEX_COLOUR.exec(hex);
  if (!match) throw new Error(`Not a six-digit hex colour: ${hex}`);
  const [red, green, blue] = match.slice(1).map((pair) => {
    const value = parseInt(pair, 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/**
 * The WCAG 2.1 contrast ratio between two six-digit hex colours, from 1 to 21.
 *
 * @param {string} hexA A colour as the theme writes it: a hash and six digits.
 * @param {string} hexB The other colour.
 * @returns {number}
 * @throws {Error} For a value that is not a six-digit hex colour.
 */
export const contrastOf = (hexA, hexB) => {
  const [lighter, darker] = [luminanceOf(hexA), luminanceOf(hexB)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
};
