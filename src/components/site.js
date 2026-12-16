// The site's fixed addresses, named once.
//
// The app has pages at more than one depth (the home page, /work/<slug>/,
// /about/), so an address inside the site is written from the server's root,
// under the folder the site is published in. A relative one would be resolved
// against whichever page the reader is on, and break on every page but one.
import { BASENAME } from "../navigation/routes";

/**
 * The address of a path inside the site, as a link writes it: a real href, so
 * a new tab, a copied link and a reader with scripting off all reach the page.
 *
 * @param {string} path A path from the site's root, such as "/about/", with
 *     a fragment where the link names a section of the page.
 * @returns {string} Such as "/logicloomer-website/about/".
 * @throws {TypeError} For anything but a path from the site's root.
 */
export const siteHref = (path) => {
  if (typeof path !== "string" || !path.startsWith("/")) {
    throw new TypeError("Not an address in this site: a path from its root is needed");
  }
  return `${BASENAME}${path}`;
};

// The CV sits beside the app. The map (home/ in the repo) is a static page of
// its own, published one level down, under map/.
export const CV_URL = siteHref("/Pravy_CV.pdf");
export const MAP_URL = siteHref("/map/");

export const EMAIL = "impravin22@gmail.com";
export const GITHUB_URL = "https://github.com/impravin22";
export const GITLAB_URL = "https://gitlab.com/impravin22";

// The phone number as the page writes it, and the same number as a link.
export const PHONE = "+886 958 605 515";
export const PHONE_URL = `tel:${PHONE.replace(/\s+/g, "")}`;
