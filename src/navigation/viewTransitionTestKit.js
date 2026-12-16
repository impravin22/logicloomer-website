// What the tests of moving between pages share: a stand-in home page and
// case page that move about the way the site's own do, a reading of where
// the router is, and stand-ins for what jsdom does not have. Test support
// only: no page imports this file.
import React from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { ALL_WORK, ALL_WORK_ID, HOME_PATH, PAGE_CHANGE_CLASS, WORK_ROUTE } from "./routes";
import { RestoreOnReturn, useSiteNavigation } from "./viewTransition";

/** The id of the card on the stand-in home page. */
export const CARD_ID = "card-mcp-gateway";
/** The page that card opens. */
export const GATEWAY = "/work/mcp-gateway/";
/** A jump to the top of a page, as the site makes it. */
export const TOP = Object.freeze({ top: 0, left: 0, behavior: "instant" });
/** The question a browser is asked about motion. */
export const REDUCE = "(prefers-reduced-motion: reduce)";

/**
 * The home page, as far as these tests need one: a card that opens a case
 * page, a second way to it with no options, a link to a part of this page,
 * and that part.
 *
 * @param {{morph: boolean}} props Whether the card asks for a morph.
 * @returns {React.ReactElement}
 */
export const Home = ({ morph }) => {
  const { open } = useSiteNavigation();
  return (
    <main id="main">
      <h1 tabIndex={-1}>Home page</h1>
      <button type="button" id={CARD_ID} onClick={() => open(GATEWAY, { morph, focusId: CARD_ID })}>
        Open the gateway
      </button>
      <button type="button" onClick={() => open(GATEWAY)}>
        Open with no options
      </button>
      <button type="button" onClick={() => open({ pathname: HOME_PATH, hash: `#${ALL_WORK_ID}` })}>
        Jump to all work
      </button>
      <section id={ALL_WORK_ID} aria-label="All work">
        All work
      </section>
    </main>
  );
};

/**
 * A case page, as far as these tests need one: the way back, and the way on
 * to another project.
 *
 * @returns {React.ReactElement}
 */
export const Case = () => {
  const { open, back } = useSiteNavigation();
  return (
    <main id="main">
      <h1 tabIndex={-1}>Case page</h1>
      <button type="button" onClick={() => back(ALL_WORK)}>
        Back to all work
      </button>
      <button type="button" onClick={() => open("/work/ai-sales/")}>
        Next project
      </button>
    </main>
  );
};

/**
 * What the router holds, written where a test can read it, and the browser's
 * own Back and Forward.
 *
 * @returns {React.ReactElement}
 */
export const Probe = () => {
  const location = useLocation();
  const type = useNavigationType();
  const navigate = useNavigate();
  return (
    <>
      <output
        data-testid="probe"
        data-path={location.pathname}
        data-search={location.search}
        data-hash={location.hash}
        data-type={type}
        data-state={JSON.stringify(location.state)}
      />
      <button type="button" onClick={() => navigate(-1)}>
        Browser back
      </button>
      <button type="button" onClick={() => navigate(1)}>
        Browser forward
      </button>
    </>
  );
};

/**
 * The two stand-in pages on their routes, in a router that keeps its history
 * in memory, with the restore that follows the routes and the probe.
 *
 * @param {{entries: Array<(string|object)>, index: ?number, morph: boolean,
 *     children: React.ReactNode}} props `children` are drawn beside the
 *     routes, inside the router.
 * @returns {React.ReactElement}
 */
export const Site = ({ entries = [HOME_PATH], index, morph = false, children = null }) => (
  <MemoryRouter initialEntries={entries} initialIndex={index}>
    <Routes>
      <Route path={HOME_PATH} element={<Home morph={morph} />} />
      <Route path={WORK_ROUTE} element={<Case />} />
    </Routes>
    <RestoreOnReturn />
    {children}
    <Probe />
  </MemoryRouter>
);

/**
 * Where the router is, and how it got there.
 *
 * @returns {{path: string, hash: string, type: string, state: *}}
 */
export const probe = () => {
  const { path, hash, type, state } = screen.getByTestId("probe").dataset;
  return { path, hash, type, state: JSON.parse(state) };
};

/**
 * The query of the address the router is at.
 *
 * @returns {string}
 */
export const search = () => screen.getByTestId("probe").dataset.search;

/**
 * Presses the button with a name.
 *
 * @param {string} name The button's accessible name.
 * @returns {boolean}
 */
export const click = (name) => fireEvent.click(screen.getByRole("button", { name }));

/**
 * Says how far down the page is scrolled, as a browser would.
 *
 * @param {number} value The distance from the top, in pixels.
 * @returns {void}
 */
export const setScrollY = (value) => {
  Object.defineProperty(window, "scrollY", { configurable: true, writable: true, value });
};

/**
 * Stands in for window.matchMedia: answers the question about motion as a
 * reader's system would.
 *
 * @param {boolean} reduce Whether the reader asked for less motion.
 * @param {function(function): function=} spy Wraps the stand-in so a test
 *     can read its calls, such as jest.fn.
 * @returns {function(string): object}
 */
export const motionPreference = (reduce, spy = (answer) => answer) =>
  spy((query) => ({
    matches: reduce && query === REDUCE,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

/**
 * Stands in for what jsdom does not have, and for the reader's answer about
 * motion: the two scrolling calls, a reader who asked for nothing, a page at
 * its top, and a browser with no view transitions. Call it in beforeEach with
 * the test runner's own spy maker, and call what it returns in afterEach.
 *
 * @param {function(function=): function} spy Makes one recording function,
 *     such as jest.fn.
 * @returns {function(): void} Puts the real ones back.
 */
export const mockBrowser = (spy) => {
  const real = {
    matchMedia: window.matchMedia,
    scrollTo: window.scrollTo,
    scrollIntoView: Element.prototype.scrollIntoView,
  };
  window.scrollTo = spy();
  Element.prototype.scrollIntoView = spy();
  window.matchMedia = motionPreference(false, spy);
  setScrollY(0);
  delete document.startViewTransition;
  return () => {
    window.matchMedia = real.matchMedia;
    window.scrollTo = real.scrollTo;
    Element.prototype.scrollIntoView = real.scrollIntoView;
    delete document.startViewTransition;
  };
};

/**
 * Whether the document carries the mark of a change of page under way.
 *
 * @returns {boolean}
 */
export const isChangingPage = () => document.documentElement.classList.contains(PAGE_CHANGE_CLASS);

/**
 * Takes the mark of a change of page off the document, so a test that failed
 * part-way does not fail the next one too.
 *
 * @returns {boolean} Whether the mark was still there: a test left a change
 *     of page under way.
 */
export const endAnyChange = () => {
  const wasChanging = isChangingPage();
  document.documentElement.classList.remove(PAGE_CHANGE_CLASS);
  return wasChanging;
};

/**
 * Stands in for document.startViewTransition as a browser runs it: the
 * change waits until the test runs it (the one asked for last), and the
 * transitions are over, oldest first, when the test says so.
 *
 * @param {function(function): function} spy Wraps the stand-in so a test can
 *     read its calls, such as jest.fn.
 * @returns {{start: function(function): object, runChange: function(): void,
 *     finish: function(): Promise<void>, fail: function(): Promise<void>}}
 */
export const deferredTransition = (spy) => {
  const held = { changes: [], settle: [] };
  const start = spy((change) => {
    held.changes.push(change);
    const finished = new Promise((resolve, reject) => held.settle.push({ resolve, reject }));
    // A transition that ends badly is the page's to hear of, not the test's.
    finished.catch(() => {});
    return { finished };
  });
  const runChange = () => act(() => held.changes.pop()());
  const finish = () => act(async () => held.settle.shift().resolve());
  const fail = () => act(async () => held.settle.shift().reject(new Error("The transition was skipped in this test.")));
  return { start, runChange, finish, fail };
};
