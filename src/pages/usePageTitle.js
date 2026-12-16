import { useEffect } from "react";
import { pageTitle } from "../navigation/routes";

/**
 * Names a page in the tab: its own name, then the owner's. A page with no
 * name to give takes the site's title, as the home page does.
 *
 * That is all a page does for itself on arrival. Where the reader's focus
 * goes is decided in one place, for every page alike (see
 * navigation/Arrival.js); a page only keeps a heading that can take it.
 *
 * @param {string=} name The page's own name, such as a project's title.
 * @returns {void}
 */
export const usePageTitle = (name) => {
  useEffect(() => {
    document.title = pageTitle(name);
  }, [name]);
};
