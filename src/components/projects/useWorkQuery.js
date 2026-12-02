// What the reader chose on the home page, kept in the address: the domain
// the work is filtered by, and which lists are shown in full. Both change
// how tall the page is, so they have to survive a return to it: the reader
// who opens a card and comes back finds the list as they left it, and the
// card they opened still in it.
//
// The address is read as hostile. A filter that is not one of the page's
// domains is All, and a list is shown in full only for the one value this
// module writes.
import { useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { keepClosingSlash } from "../../navigation/viewTransition";
import { CATEGORIES } from "./projects";

/** The filter that shows every domain. It is never written to the address. */
export const ALL = "all";

const FILTER_KEY = "filter";
// The lists that can be shown in full, by the key each has in the address.
const FULL_KEYS = Object.freeze(["all", "open"]);
const ON = "1";

const isDomain = (id, categories) => typeof id === "string" && categories.some((category) => category.id === id);

/**
 * Reads the reader's choices from an address's query.
 *
 * @param {string} search The query, with or without its question mark.
 * @param {Array<{id: string}>=} categories The domains a filter may name.
 * @returns {{filter: string, full: {all: boolean, open: boolean}}} `filter`
 *     is a domain's id or ALL; `full` says which lists are shown whole.
 */
export const readWorkQuery = (search, categories = CATEGORIES) => {
  const params = new URLSearchParams(typeof search === "string" ? search : "");
  const asked = params.get(FILTER_KEY);
  return {
    filter: isDomain(asked, categories) ? asked : ALL,
    full: Object.fromEntries(FULL_KEYS.map((key) => [key, params.get(key) === ON])),
  };
};

/**
 * Writes the reader's choices into a query, in place of any it already
 * holds. Keys this module does not own are left as they are.
 *
 * @param {string} search The query as it stands.
 * @param {{filter: string, full: {all: boolean, open: boolean}}} choice
 * @returns {string} The new query with its question mark, or "" for none.
 */
export const searchFor = (search, { filter, full }) => {
  const kept = [...new URLSearchParams(typeof search === "string" ? search : "")].filter(
    ([key]) => key !== FILTER_KEY && !FULL_KEYS.includes(key)
  );
  const own = [
    ...(filter === ALL ? [] : [[FILTER_KEY, filter]]),
    ...FULL_KEYS.filter((key) => full[key]).map((key) => [key, ON]),
  ];
  const text = new URLSearchParams([...kept, ...own]).toString();
  return text ? `?${text}` : "";
};

/**
 * The reader's choices on the home page, and the ways to change them. Each
 * change replaces the address of the entry the reader is on (a filter is not
 * a page, so Back does not walk through the chips) and keeps the entry's
 * state and fragment, and the address's closing slash, as the site's own
 * navigation does.
 *
 * @param {Array<{id: string}>=} categories The domains a filter may name.
 * @returns {{
 *   filter: string,
 *   full: {all: boolean, open: boolean},
 *   setFilter: function(string): void,
 *   toggleFull: function(("all"|"open")): void,
 * }} `setFilter` takes a domain's id or ALL, and reads anything else as ALL.
 */
export const useWorkQuery = (categories = CATEGORIES) => {
  const location = useLocation();
  const navigate = useNavigate();
  const choice = useMemo(() => readWorkQuery(location.search, categories), [location.search, categories]);

  const write = useCallback(
    (next) => {
      const place = { pathname: location.pathname, search: searchFor(location.search, next), hash: location.hash };
      navigate(place, { replace: true, state: location.state });
      keepClosingSlash(place.pathname);
    },
    [navigate, location]
  );

  const setFilter = useCallback(
    (id) => write({ ...choice, filter: isDomain(id, categories) ? id : ALL }),
    [write, choice, categories]
  );

  const toggleFull = useCallback(
    (list) => {
      if (!FULL_KEYS.includes(list)) return;
      write({ ...choice, full: { ...choice.full, [list]: !choice.full[list] } });
    },
    [write, choice]
  );

  return { ...choice, setFilter, toggleFull };
};
