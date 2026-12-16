// Moving between pages.
//
// `open` goes to a page. Asked to morph, and where the browser can do it and
// the reader has not asked for less motion, the change runs inside a view
// transition: the pages cross-fade, and elements that share a
// view-transition-name (see transitionName in routes.js) grow from one page
// into the next. Everywhere else it is plain navigation, and that is the
// default.
//
// As a page is left, how far down the reader was and which control they
// used are written on its history entry, so coming back puts them where they
// were. The browser's own scroll restoration is left on: it still serves a
// reload and any entry this module did not write to. It restores the place
// the page was at when it was left, so that is the place written here too: a
// page can still be moving when a link on it is pressed.
//
// A link to a part of a page puts the focus on that part, as a browser does
// for a link within a page (see place.js).
//
// Every address this module writes keeps its closing slash, the home page's
// included, so a relative link on a page resolves the same way before and
// after the reader has moved about.
import { useCallback, useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { parsePath, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { prefersLessMotion } from "../components/motion";
import { focusPlace, targetOf } from "./place";
import { HOME_PATH, PAGE_CHANGE_CLASS } from "./routes";

const POP = "POP";
const AT_ONCE = Object.freeze({ behavior: "instant" });

const canMorph = () => typeof document.startViewTransition === "function" && !prefersLessMotion();

const jumpTo = (top) => window.scrollTo({ top, left: 0, behavior: "instant" });

// Stops a page that is about to be left, where it is. A glide left running
// carries on down the page that is opened next, which then does not start
// at its top.
const holdStill = () => window.scrollTo({ top: window.scrollY, left: window.scrollX, behavior: "instant" });

// What a history entry holds, when it is something that can hold anything.
const recordOf = (state) => (state !== null && typeof state === "object" && !Array.isArray(state) ? state : {});

const isPosition = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0;

const isSamePlace = (here, there) =>
  here.pathname === there.pathname && here.search === there.search && here.hash === there.hash;

const isSitePath = (pathname) =>
  typeof pathname === "string" && pathname.startsWith("/") && !pathname.startsWith("//") && !pathname.includes("\\");

/**
 * Reads a destination into a path, a query and a fragment, and refuses one
 * that is not inside this site.
 *
 * @param {(string|{pathname: string, search: ?string, hash: ?string})} to
 * @returns {{pathname: string, search: string, hash: string}}
 * @throws {TypeError} For anything but a path from the site's root.
 */
const placeOf = (to) => {
  const place = typeof to === "string" ? parsePath(to) : recordOf(to);
  if (!isSitePath(place.pathname)) throw new TypeError("Not an address in this site: a path from its root is needed");
  return { pathname: place.pathname, search: place.search || "", hash: place.hash || "" };
};

/**
 * Puts the closing slash back on the address shown. Under a basename the
 * router writes the site's root without it ("/site" for "/"); every page
 * here is a folder, and a relative link on a page is resolved against the
 * address. It changes the address alone: the entry's state, and what the
 * router holds, stay as they are. Call it after any write to the address.
 * Outside a browser's own history it does nothing.
 *
 * @param {string} pathname The path just written, as the router knows it:
 *     from the site's root, with its closing slash.
 * @returns {void}
 */
export const keepClosingSlash = (pathname) => {
  const { pathname: shown, search, hash } = window.location;
  const lostIt = pathname.endsWith("/") && !shown.endsWith("/") && `${shown}/`.endsWith(pathname);
  if (lostIt) window.history.replaceState(window.history.state, "", `${shown}/${search}${hash}`);
};

// Shows the part of a page its address names, or its top, and puts the focus
// on a part that is named. On the page the reader is already on, the scroll
// is the style sheet's to set: a glide, or none for a reader who asked for
// less motion. A page just drawn is shown at once, since a glide down it
// would be caught mid-way by the change of page.
const showPlace = (hash, { samePage }) => {
  const target = targetOf(hash);
  if (!target) jumpTo(0);
  else if (samePage) target.scrollIntoView();
  else target.scrollIntoView(AT_ONCE);
  if (hash) focusPlace(hash);
};

// One change of page at a time. A morph runs a frame or more after it is
// asked for; a second press in that time would queue a second change and
// push the same page twice. Every link on the site shares this one answer.
let changing = false;

const endChange = () => {
  changing = false;
  document.documentElement.classList.remove(PAGE_CHANGE_CLASS);
};

// Runs a change of page inside a view transition, with the document marked
// for as long as it takes, so the style sheet can time it. Where the browser
// cannot say when the transition is over, the mark comes off at once.
const morphInto = (change) => {
  changing = true;
  document.documentElement.classList.add(PAGE_CHANGE_CLASS);
  try {
    const { finished } = recordOf(document.startViewTransition(change));
    if (finished && typeof finished.then === "function") finished.then(endChange, endChange);
    else endChange();
  } catch (error) {
    endChange();
    throw error;
  }
};

// Puts the reader where a history entry says they were. A value the entry
// does not hold, or holds in a form that cannot be used, is passed over.
const restore = (state) => {
  const { scrollY, focusId } = recordOf(state);
  if (isPosition(scrollY)) jumpTo(scrollY);
  const control = typeof focusId === "string" && focusId ? document.getElementById(focusId) : null;
  if (control) control.focus({ preventScroll: true });
};

/**
 * The ways to move between the site's pages. Call it inside the router.
 *
 * `open(to, {morph, focusId})` goes to a page: it writes the reader's place
 * on the entry being left (their scroll position, and `focusId`, the id of
 * the control they used), pushes `to`, and shows the new page from its top,
 * or from the element its fragment names, which takes the focus. With
 * `morph` the change runs inside a view transition where one is possible.
 * Asked for the place the reader is already at, it adds no entry: it shows
 * the place again. Asked while a change of page is still on its way, it does
 * nothing.
 *
 * `back(fallbackTo)` returns to the home page: by one step of history when
 * the reader came from there, so they land on the card they opened;
 * otherwise by opening `fallbackTo`.
 *
 * @returns {{
 *   open: function((string|object), {morph: boolean, focusId: ?string}=): void,
 *   back: function((string|object)): void,
 * }}
 */
export const useSiteNavigation = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Shows again the place the reader is already at, on the entry in hand.
  const stay = useCallback(
    (here) => {
      navigate(here, { replace: true, state: location.state });
      keepClosingSlash(here.pathname);
      showPlace(here.hash, { samePage: true });
    },
    [navigate, location]
  );

  // Leaves the page for another place. The reader's place is read here, as
  // the page is left, and not when the control was pressed.
  const leave = useCallback(
    (here, place, focusId) => {
      const leaving = { ...recordOf(location.state), scrollY: window.scrollY, focusId };
      navigate(here, { replace: true, state: leaving });
      keepClosingSlash(here.pathname);
      flushSync(() => navigate(place, { state: { fromHome: here.pathname === HOME_PATH } }));
      keepClosingSlash(place.pathname);
      showPlace(place.hash, { samePage: place.pathname === here.pathname });
    },
    [navigate, location]
  );

  const open = useCallback(
    (to, { morph = false, focusId = null } = {}) => {
      const place = placeOf(to);
      if (changing) return;
      const here = { pathname: location.pathname, search: location.search, hash: location.hash };
      if (isSamePlace(here, place)) {
        stay(here);
        return;
      }
      if (place.pathname !== here.pathname) holdStill();
      const change = () => {
        changing = false;
        leave(here, place, typeof focusId === "string" ? focusId : null);
      };
      if (morph && canMorph()) morphInto(change);
      else change();
    },
    [location, stay, leave]
  );

  const back = useCallback(
    (fallbackTo) => {
      if (recordOf(location.state).fromHome === true) navigate(-1);
      else open(fallbackTo);
    },
    [navigate, location, open]
  );

  return { open, back };
};

/**
 * On a move through history (the browser's Back or Forward, or `back`),
 * restores the scroll position and the focused control that `open` wrote on
 * the entry, once the page it returns to is drawn. It does nothing when the
 * site first loads, or on arrival by a link.
 *
 * Call it once, in a component drawn after the routes, so it runs after the
 * page's own effects.
 *
 * @returns {void}
 */
export const useRestoreOnReturn = () => {
  const location = useLocation();
  const type = useNavigationType();
  const drawnKey = useRef(location.key);

  useLayoutEffect(() => {
    if (drawnKey.current === location.key) return;
    drawnKey.current = location.key;
    if (type === POP) restore(location.state);
  }, [location.key, location.state, type]);
};

/**
 * useRestoreOnReturn as a component that draws nothing: place it after the
 * routes, inside the router.
 *
 * @returns {null}
 */
export const RestoreOnReturn = () => {
  useRestoreOnReturn();
  return null;
};

const opensElsewhere = (link) =>
  Boolean(link) &&
  typeof link.hasAttribute === "function" &&
  (link.hasAttribute("download") || (Boolean(link.target) && link.target !== "_self"));

/**
 * Makes a click handler for an in-app link: a plain click runs `handler` in
 * place of a page load. A click the reader meant for a new tab or window (a
 * modifier key, the middle button), a click something else has handled, and
 * a link that opens a new tab or saves a file are all left to the browser.
 *
 * @param {function(React.MouseEvent): void} handler What to do in place of
 *     the page load.
 * @returns {function(React.MouseEvent): void} A click handler.
 */
export const inApp = (handler) => (event) => {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (opensElsewhere(event.currentTarget)) return;
  event.preventDefault();
  handler(event);
};
