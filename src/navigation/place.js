// The place an address names on the page drawn, and moving the focus to it.
//
// A browser does this itself for a link within a page: the part the fragment
// names is where the Tab key carries on from. The site changes page in place
// (see viewTransition.js), so it does the same by hand: the part takes the
// focus, and where the address names no part of the page, the page's heading
// does. Scrolling is not decided here.

// Every page draws one main with this id, and its one h1 inside it.
const PAGE_HEADING = "#main h1";

const WITHOUT_SCROLLING = Object.freeze({ preventScroll: true });

/**
 * The element a fragment names, if the page drawn has one.
 *
 * @param {string} hash The fragment as the address holds it, such as
 *     "#roles"; empty when the address has none.
 * @returns {?HTMLElement}
 */
export const targetOf = (hash) => {
  if (typeof hash !== "string" || hash.length < 2) return null;
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch (error) {
    // A fragment that is not valid percent-encoding names nothing.
    return null;
  }
};

// A part of a page (a section, a heading) cannot take the focus as it is. It
// is let to, out of the tab order. A control already can, and is left alone:
// the same attribute would take it out of the tab order.
const letTakeFocus = (element) => {
  if (element.tabIndex < 0 && !element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
};

/**
 * Moves the focus to the part of the page a fragment names, or to the page's
 * heading when it names none. The browser is asked not to scroll: where the
 * page is shown from is the caller's to decide.
 *
 * @param {string} hash The fragment, such as "#roles"; empty for none.
 * @returns {?HTMLElement} The element that has the focus; null on a page
 *     with neither the part nor a heading.
 */
export const focusPlace = (hash) => {
  const place = targetOf(hash) || document.querySelector(PAGE_HEADING);
  if (!place) return null;
  if (document.activeElement === place) return place;
  letTakeFocus(place);
  place.focus(WITHOUT_SCROLLING);
  return place;
};
