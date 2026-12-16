// What the tests share for reading the page's own markup, where a query by
// role or by words cannot say what is being checked: which element a change
// of page names, whether hostile text became an element, what sits inside
// what, which control the Tab key reached. Every direct read of the page's
// nodes that a test needs is made here, so a test file itself asks only
// through Testing Library. Test support only: nothing the site ships imports
// this file.

/**
 * The elements inside a root that a selector matches, in the order the page
 * holds them.
 *
 * @param {Element|Document} root Where to look.
 * @param {string=} selector A CSS selector; every element when left out.
 * @returns {Array<Element>}
 */
export const elementsIn = (root, selector = "*") => [...root.querySelectorAll(selector)];

/**
 * The nearest element around another that a selector matches, the element
 * itself included: the header a heading sits in, the form a field belongs to.
 *
 * @param {Element} element Where to start.
 * @param {string} selector A CSS selector.
 * @returns {?Element} Null when nothing around it matches.
 */
export const enclosing = (element, selector) => element.closest(selector);

/**
 * The element another sits directly inside.
 *
 * @param {Element} element
 * @returns {?Element}
 */
export const parentOf = (element) => element.parentElement;

/**
 * The elements directly inside another, in order.
 *
 * @param {Element} element
 * @returns {Array<Element>}
 */
export const childrenOf = (element) => [...element.children];

/**
 * The element that has an id: the part of a page an address names, the list
 * a button controls.
 *
 * @param {string} id The id, with no hash.
 * @returns {?Element} Null when the page has no such element.
 */
export const withId = (id) => document.getElementById(id);

/**
 * The element that holds the focus: where the Tab key has just landed. The
 * page's body when nothing holds it.
 *
 * @returns {Element}
 */
export const focused = () => document.activeElement;

/**
 * The names an element and everything in it carry for a change of page:
 * each view-transition-name set on an element's own style.
 *
 * @param {Element} root The element to read.
 * @returns {Array<string>} The names, in the order the page holds them.
 */
export const transitionNamesIn = (root) =>
  [root, ...elementsIn(root)].map((node) => (node.style ? node.style.viewTransitionName : "")).filter(Boolean);

/**
 * The element, among one and everything in it, that carries a name for a
 * change of page.
 *
 * @param {Element} root The element to read.
 * @param {string} name A view-transition-name.
 * @returns {?Element} Null when nothing carries the name.
 */
export const partNamed = (root, name) =>
  [root, ...elementsIn(root)].find((node) => node.style && node.style.viewTransitionName === name) || null;
