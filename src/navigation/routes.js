// The site's addresses and names, in one place: where it is served, the path
// of each page, the ids of the home page's sections, the name two elements
// share so one grows into the other, and the title each page puts in the tab.
//
// Every page is a folder with its own index.html (GitHub Pages has no
// rewrites), so every path ends with a slash.

/** The folder the site is published under: the router's basename. */
export const BASENAME = "/logicloomer-website";

export const HOME_PATH = "/";
export const ABOUT_PATH = "/about/";
export const LAB_PATH = "/lab/";

/** The route a case page is matched by; `:slug` is the project's slug. */
export const WORK_ROUTE = "/work/:slug/";

// The home page's sections a link can land on, by their ids. A section and
// every link to it take the id from here.
/** Selected work. */
export const WORK_ID = "work";
/** All work: every project, with its filters. */
export const ALL_WORK_ID = "all-work";
/** A word about who is speaking. */
export const ABOUT_ID = "about";
/** The ways to get in touch. */
export const CONTACT_ID = "contact";

/** Where the list of every project is: the home page's All work section. */
export const ALL_WORK = `${HOME_PATH}#${ALL_WORK_ID}`;

/** The home page's title, the same one the built page already has. */
export const SITE_TITLE = "Pravy, AI Forward Deployment Lead";

const OWNER = "Pravy";

/**
 * The class the document carries while one page changes into another. The
 * style sheet times a change of page by it, apart from a theme switch (see
 * globalStyles.js); `open` in viewTransition.js sets it and takes it off.
 */
export const PAGE_CHANGE_CLASS = "changing-page";

/** What a slug is made of: lower-case letters, digits and hyphens. */
export const SLUG_PATTERN = /^[a-z0-9-]+$/;

const TRANSITION_KINDS = Object.freeze(["plate", "title"]);
const SHOWN_LENGTH = 40;

// A refused value as an error message may show it: cut short, in quotes.
const shown = (value) => JSON.stringify(String(value).slice(0, SHOWN_LENGTH));

/**
 * Whether a value is a slug: text made of lower-case letters, digits and
 * hyphens only.
 *
 * @param {*} value Anything, such as a segment of an address.
 * @returns {boolean}
 */
export const isSlug = (value) => typeof value === "string" && SLUG_PATTERN.test(value);

const checkedSlug = (slug) => {
  if (!isSlug(slug)) throw new TypeError(`Not a project slug: ${shown(slug)}`);
  return slug;
};

/**
 * The path of a project's case page.
 *
 * @param {string} slug The project's slug.
 * @returns {string} Such as "/work/mcp-gateway/".
 * @throws {TypeError} For a value that is not a slug.
 */
export const workPath = (slug) => `/work/${checkedSlug(slug)}/`;

/**
 * The view-transition-name a card and its case page share, so the card's
 * chart or title grows into the page's. It is a plain CSS identifier, safe
 * to write into a style.
 *
 * @param {("plate"|"title")} kind Which part of the card.
 * @param {string} slug The project's slug.
 * @returns {string} Such as "vt-plate-mcp-gateway".
 * @throws {TypeError} For any other kind, or a value that is not a slug.
 */
export const transitionName = (kind, slug) => {
  if (!TRANSITION_KINDS.includes(kind)) throw new TypeError(`Not a transition kind: ${shown(kind)}`);
  return `vt-${kind}-${checkedSlug(slug)}`;
};

/**
 * The document title of a page other than the home page, which keeps
 * SITE_TITLE.
 *
 * @param {string} name The page's own name, such as a project's title.
 * @returns {string} Such as "About | Pravy". The site's title when there is
 *     no name to give.
 */
export const pageTitle = (name) => {
  const own = typeof name === "string" ? name.trim() : "";
  return own ? `${own} | ${OWNER}` : SITE_TITLE;
};
