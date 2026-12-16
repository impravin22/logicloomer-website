// The work, and the ways the pages find their way through it.
//
// Every fact lives in projects.data.json: the app reads it here, and the
// build script (scripts/assemble-site.js) requires the same file to write a
// page shell for each project. A field a project has no fact for is left out
// of the file, and the page leaves its place out too. In copy, a span between
// two pairs of asterisks is set in the stronger weight (see ui/richText.js).
import data from "./projects.data.json";

/**
 * Freezes a value and everything inside it, so a list shared by every page
 * cannot be changed by one of them.
 *
 * @param {*} value An object, an array or a plain value.
 * @returns {*} The same value, frozen all the way down.
 */
const deepFreeze = (value) => {
  if (value === null || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
};

const { categories, selected, newest, projects } = deepFreeze(data);

/** The filter chips: `{id, label, icon}`, in the order the page shows them. */
export const CATEGORIES = categories;

/** The slugs of the four systems shown large on the home page. */
export const SELECTED = selected;

/** The slug of the newest system: the card beside the hero's words. */
export const NEWEST = newest;

const yearOf = (project) => Number.parseInt(project.year || "0", 10);
const isSelected = (project) => SELECTED.includes(project.slug);

/**
 * Every project, in the page's order. Newest first; within a year the four
 * selected systems come after the rest, since they are already shown above
 * the list. A project with no year is last.
 */
export const PROJECTS = Object.freeze(
  [...projects].sort((a, b) => yearOf(b) - yearOf(a) || Number(isSelected(a)) - Number(isSelected(b)))
);

/** Every project's slug, in the page's order. */
export const SLUGS = Object.freeze(PROJECTS.map((project) => project.slug));

/**
 * The project with a slug.
 *
 * @param {string} slug A slug as it appears in an address.
 * @returns {?object} The project, or null when no project has that slug.
 */
export const bySlug = (slug) => PROJECTS.find((project) => project.slug === slug) || null;

/**
 * The category with an id.
 *
 * @param {string} id A category id, such as "agents".
 * @returns {?{id: string, label: string, icon: string}} The category, or null.
 */
export const categoryOf = (id) => CATEGORIES.find((category) => category.id === id) || null;

/**
 * The projects filed under a category, in the page's order.
 *
 * @param {string} id A category id.
 * @returns {Array<object>} The projects; none for an id that is not a category.
 */
export const inCategory = (id) => PROJECTS.filter((project) => project.category === id);

/**
 * The projects either side of one, in the page's order, wrapping at its ends.
 *
 * @param {string} slug The project in hand.
 * @returns {{previous: ?object, next: ?object}} Both null for an unknown slug.
 */
export const neighbours = (slug) => {
  const index = PROJECTS.findIndex((project) => project.slug === slug);
  if (index < 0) return { previous: null, next: null };
  const count = PROJECTS.length;
  return { previous: PROJECTS[(index - 1 + count) % count], next: PROJECTS[(index + 1) % count] };
};
