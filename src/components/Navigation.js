import React, { useCallback } from "react";
import styled from "styled-components";
import { useLocation } from "react-router-dom";
import { Shell, role, NewTab } from "./_dossier";
import Icon from "./ui/Icon";
import { CV_URL, EMAIL, MAP_URL, siteHref } from "./site";
import { ABOUT_PATH, HOME_PATH, WORK_ID } from "../navigation/routes";
import { inApp, useSiteNavigation } from "../navigation/viewTransition";
import { useThemeMode } from "../theme/ThemeMode";

// Where every project's page lives: the part of the site the Work link stands for.
const WORK_PAGES = "/work/";

// What the theme switch says and shows in each theme: the name says what
// pressing it does, so it names the other theme.
const SWITCH = Object.freeze({
  dark: { label: "Switch to light theme", icon: "sun" },
  light: { label: "Switch to dark theme", icon: "moon" },
});

// Every page is a folder, so a path is compared with its closing slash on.
const asFolder = (pathname) => (pathname.endsWith("/") ? pathname : `${pathname}/`);

const toTopOfPage = () => window.scrollTo({ top: 0, left: 0 });

/**
 * How the site's own links behave, for the nav and the footer. Each link
 * keeps a real address (see siteHref), and a plain click on it is handled
 * here, in place:
 *
 * `toTop` goes to the top of the home page; `toSection(id)` to one of its
 * sections; `toPage(path)` to another page. A place on the page the reader
 * is already on is scrolled to, never opened again: the home page keeps its
 * filter, which lives in the address. Going to another page cross-fades
 * where the browser can do it.
 *
 * `currentAt(path)` is the aria-current of a link to `path`, and
 * `currentUnder(prefix)` that of a link to the part of the site whose pages
 * start with `prefix`.
 *
 * @returns {{
 *   atHome: boolean,
 *   toTop: function(): void,
 *   toSection: function(string): void,
 *   toPage: function(string): void,
 *   currentAt: function(string): (string|undefined),
 *   currentUnder: function(string): (string|undefined),
 * }}
 */
export const useSiteLinks = () => {
  const { open } = useSiteNavigation();
  const { pathname, search } = useLocation();
  const here = asFolder(pathname);
  const atHome = here === HOME_PATH;

  const toTop = useCallback(() => {
    if (atHome) toTopOfPage();
    else open(HOME_PATH, { morph: true });
  }, [atHome, open]);

  const toSection = useCallback(
    (id) => {
      const hash = `#${id}`;
      if (atHome) open({ pathname: HOME_PATH, search, hash });
      else open({ pathname: HOME_PATH, hash }, { morph: true });
    },
    [atHome, search, open]
  );

  const toPage = useCallback(
    (path) => {
      if (here === path) toTopOfPage();
      else open(path, { morph: true });
    },
    [here, open]
  );

  const currentAt = (path) => (here === path ? "page" : undefined);
  const currentUnder = (prefix) => (here.startsWith(prefix) ? "true" : undefined);

  return { atHome, toTop, toSection, toPage, currentAt, currentUnder };
};

// One line that stays on screen, so the index is one tap away from anywhere.
const Bar = styled.header`
  position: sticky;
  top: 0;
  z-index: 300;
  /* glass, so the page runs on behind it; solid where a browser cannot mix
     a colour */
  background: ${(p) => p.theme.paper};
  background: color-mix(in srgb, ${(p) => p.theme.paper} 64%, transparent);
  backdrop-filter: blur(14px);
`;

// The wordmark and the links share one line. On a screen too narrow for
// both (a small phone, or a page zoomed far in) the links take a line of
// their own under the wordmark, so nothing is cut off at the edge.
const Row = styled(Shell)`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0 ${(p) => p.theme.space.md};
  min-height: ${(p) => p.theme.layout.nav};
`;

/** The wordmark: the site's name as a link. The footer sets it larger. */
export const Mark = styled.a`
  font-family: ${(p) => p.theme.grot};
  ${role("title")}
  color: ${(p) => p.theme.ink};
  display: inline-flex;
  align-items: center;
  min-height: ${(p) => p.theme.layout.control};
`;

const Links = styled.nav`
  ${role("small")}
  display: flex;
  align-items: center;
  gap: clamp(${(p) => p.theme.space.sm}, 3vw, ${(p) => p.theme.space.lg});
  color: ${(p) => p.theme.stone};

  a {
    display: inline-flex;
    align-items: center;
    min-height: ${(p) => p.theme.layout.control};
    white-space: nowrap;
  }
  a:not(.act) {
    transition: color ${(p) => p.theme.dur.micro} ${(p) => p.theme.ease};
  }
  a:not(.act):hover {
    color: ${(p) => p.theme.ink};
  }
  a:not(.act):active {
    color: ${(p) => p.theme.accent};
  }
  /* where the reader is: said to a screen reader by aria-current, and shown
     by a rule under the word as well as by its colour */
  a[aria-current] {
    color: ${(p) => p.theme.ink};
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 0.32em;
  }
  /* the nav's one action: an outlined pill, so the page keeps one filled button */
  .act {
    padding-inline: ${(p) => p.theme.space.md};
    border: 1px solid ${(p) => p.theme.rim};
    border-radius: ${(p) => p.theme.pill};
    background: ${(p) => p.theme.paper};
    color: ${(p) => p.theme.ink};
    transition:
      border-color ${(p) => p.theme.dur.short} ${(p) => p.theme.ease},
      color ${(p) => p.theme.dur.short} ${(p) => p.theme.ease};
  }
  .act:hover {
    border-color: ${(p) => p.theme.accent};
    color: ${(p) => p.theme.accent};
  }
  .act:active {
    transform: translateY(1px);
  }
  /* the theme switch: an icon alone, so it is named for screen readers */
  .theme {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: ${(p) => p.theme.layout.control};
    height: ${(p) => p.theme.layout.control};
    padding: 0;
    border: 0;
    border-radius: ${(p) => p.theme.pill};
    background: none;
    color: ${(p) => p.theme.stone};
    cursor: pointer;
    transition: color ${(p) => p.theme.dur.micro} ${(p) => p.theme.ease};
  }
  .theme:hover {
    color: ${(p) => p.theme.ink};
  }
  .theme:active {
    color: ${(p) => p.theme.accent};
    transform: translateY(1px);
  }
  /* on a phone the map and the CV are in the footer */
  @media not all and (min-width: ${(p) => p.theme.bp.grid2}) {
    .wide {
      display: none;
    }
  }
`;

/**
 * The nav: the wordmark, the index, the theme switch and the one action.
 * Draw it inside the router; the theme switch is drawn inside a ThemeMode.
 *
 * @returns {React.ReactElement}
 */
const Navigation = () => {
  const { toTop, toSection, toPage, currentAt, currentUnder } = useSiteLinks();
  const { mode, toggle } = useThemeMode();

  return (
    <Bar>
      <Row as="div">
        <Mark
          href={siteHref(HOME_PATH)}
          aria-label="Pravy, home"
          aria-current={currentAt(HOME_PATH)}
          onClick={inApp(toTop)}
        >
          pravy.
        </Mark>
        <Links aria-label="Primary">
          <a
            href={siteHref(`${HOME_PATH}#${WORK_ID}`)}
            aria-current={currentUnder(WORK_PAGES)}
            onClick={inApp(() => toSection(WORK_ID))}
          >
            Work
          </a>
          <a href={siteHref(ABOUT_PATH)} aria-current={currentAt(ABOUT_PATH)} onClick={inApp(() => toPage(ABOUT_PATH))}>
            About
          </a>
          <a className="wide" href={MAP_URL}>
            Map
          </a>
          <a className="wide" href={CV_URL} target="_blank" rel="noreferrer noopener">
            CV
            <NewTab />
          </a>
          {toggle ? (
            <button className="theme" type="button" aria-label={SWITCH[mode].label} onClick={toggle}>
              <Icon name={SWITCH[mode].icon} />
            </button>
          ) : null}
          <a className="act" href={`mailto:${EMAIL}`}>
            Email me
          </a>
        </Links>
      </Row>
    </Bar>
  );
};

export default Navigation;
