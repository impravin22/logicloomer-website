import { createGlobalStyle } from "styled-components";
import { dark } from "./components/Themes";
import { PAGE_CHANGE_CLASS } from "./navigation/routes";

// The sheet every page shares. Its first lines are the design's record: the
// Hallmark stamp, the critique line, and each waiver and answer the design was
// approved with. They are comments, so the browser is never sent them. The
// stamp's two colours are written through the dark theme, the default, so
// this file names no colour of its own.
const GlobalStyle = createGlobalStyle`
  /* Hallmark · shape: index-first · genre: modern-minimal · theme: brand (Onyx, kept) · redesign: full
   * paper: ${dark.paper} · accent: ${dark.accent} · display: Clash Grotesk · body: Satoshi · hero: stage, the sentence and its two actions beside the newest system as a card · nav: edge-aligned, a wordmark and one action · footer: a mast, the wordmark over the links · signature: each card's architecture chart, deciding node in lime, growing into its case page
   * axes: dark/grotesk-sans/chromatic-lime · posture: restrained · job: hire · modes: light+dark (dark is the default) · contrast: pass · fold: pass · v2.0.0 */
  /* Hallmark · pre-emit critique: P4 H4 E4 S5 R4 V3 · weakest: V, the brand and its threads are kept by the owner, so the change is in the composition: an index of cards that open, in place of one long page */
  /* Hallmark · waive 44c · /work/<slug>/ and /about/ open with a title block of 400 to 650px over a long document; the first part of the story starts inside the first screen · a case page and an about page are read downwards, so the header stays short and the first part is in view without scrolling */
  /* Hallmark · waive 26b · the shell's own buttons are the nav's theme switch and the error state's reload, and neither is ever disabled or carries aria-disabled; a page whose control has a disabled state styles :disabled in its own styled-components, which the static tier does not read · no control in the shell has a disabled condition to draw */
  /* Hallmark · dismissed F25 · on a phone each list shows four cards and a Show all button, as the owner asked, so the phone home is shorter; the cards it counts as hidden are one press away, not removed */
  /* Hallmark · waive 79 · under the case header the story's first part, The problem, starts at about 735px of the 900px screen; the story is one block of headed parts, which the fold check does not count as content · the space it measures under the header holds the first part of the case study */
  /* Hallmark · dismissed 77 · the case page is one document of eight headed parts (problem, users, build, decision, architecture, outcome, stack, links) between its header and the footer, not a landing page of sections */
  /* Hallmark · answered F20 · the lists it names are the stack chips and the chart key, which wrap by the width of their words and are not a grid of equal items */
  /* The values below are the tokens of components/Themes.js, dark and light, read through whichever of the two the layout provides. This sheet names no colour, face or duration of its own, bar the near-zero durations that stop motion for a reader who asked for less. */

  *, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }

  html {
    font-size: 100%;
    scroll-behavior: smooth;
    /* anything scrolled to, a focused control included, stays clear of the sticky nav */
    scroll-padding-top: ${(p) => p.theme.layout.nav};
    scrollbar-color: ${(p) => p.theme.stone2} ${(p) => p.theme.paper};
    -webkit-text-size-adjust: 100%;
  }

  /* a place a link names (a section, a page's main) lands with a margin above it */
  [id] { scroll-margin-top: ${(p) => p.theme.space.lg}; }

  /* clip, not hidden: hidden would break the sticky nav */
  html, body { overflow-x: clip; }

  body {
    font-family: ${(p) => p.theme.body};
    font-size: ${(p) => p.theme.type.body.size};
    background: ${(p) => p.theme.paper};
    color: ${(p) => p.theme.ink};
    line-height: ${(p) => p.theme.type.body.line};
    font-weight: 400;
    caret-color: ${(p) => p.theme.focus};
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  h1, h2, h3, h4, h5, h6 {
    font-family: ${(p) => p.theme.grot};
    font-synthesis: none;
    overflow-wrap: break-word;
    min-width: 0;
    text-wrap: balance;
  }

  p { text-wrap: pretty; }

  a { text-decoration: none; color: inherit; }

  button, input { font: inherit; }

  svg { display: block; }

  [hidden] { display: none !important; }

  ::selection { background: ${(p) => p.theme.focus}; color: ${(p) => p.theme.paper}; }

  /* Instant, never animated. Each surface sets its own ring colour. */
  :focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
    outline-offset: 3px;
    border-radius: 2px;
  }

  /* A heading or section given focus only as the place a link lands is not a
     control, so it draws no ring; every control keeps the one above. */
  [tabindex="-1"]:focus { outline: none; }

  .sr-only {
    position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
    overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border-width: 0;
  }

  /* One page into the next, and one theme into the other. These rules only
     set how long a transition takes and on what curve. Everything it moves
     cross-fades over the fade duration: the page, and any part that carries
     a name of its own, so a theme switch on a case page fades the title and
     the chart with the rest. */
  ::view-transition-group(*),
  ::view-transition-old(*),
  ::view-transition-new(*) {
    animation-duration: ${(p) => p.theme.dur.fade};
    animation-timing-function: ${(p) => p.theme.easePage};
  }
  /* A change of page alone: the document carries this class while one runs
     (see open in navigation/viewTransition.js). The browser moves whatever
     two pages share by name (a card's chart and title grow into the case
     page's header, see transitionName in navigation/routes.js), and that
     takes the page duration. The page itself keeps the shorter fade. */
  html.${PAGE_CHANGE_CLASS}::view-transition-group(*),
  html.${PAGE_CHANGE_CLASS}::view-transition-old(*),
  html.${PAGE_CHANGE_CLASS}::view-transition-new(*) {
    animation-duration: ${(p) => p.theme.dur.page};
  }
  html.${PAGE_CHANGE_CLASS}::view-transition-old(root),
  html.${PAGE_CHANGE_CLASS}::view-transition-new(root) {
    animation-duration: ${(p) => p.theme.dur.fade};
  }

  @media (prefers-reduced-motion: reduce) {
    html { scroll-behavior: auto; }
    *, *::before, *::after {
      animation-duration: 0.001ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.001ms !important;
    }
    ::view-transition-group(*),
    ::view-transition-old(*),
    ::view-transition-new(*) {
      animation: none !important;
    }
  }
`;

export default GlobalStyle;
