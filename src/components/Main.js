import React, { useEffect, useRef } from "react";
import styled from "styled-components";
import { useLocation } from "react-router-dom";
import GlobalStyle from "../globalStyles";
import { ThemeMode } from "../theme/ThemeMode";

import { Shell, Ghost, Lnk, NewTab, role } from "./_dossier";
import ErrorBoundary from "./ErrorBoundary";
import { MotionProvider } from "./motion";
import { CV_URL, EMAIL } from "./site";
import { Primary } from "./ui/layout";
import Navigation from "./Navigation";
import Footer from "./Footer";
import { pageTitle } from "../navigation/routes";
import { inApp } from "../navigation/viewTransition";

// Where every page keeps its content: each page draws one main with this id.
const MAIN_ID = "main";

// The first thing the Tab key reaches: a way past the nav. It sits above the
// page, out of sight, until it has the focus; it is shown and hidden at once,
// with nothing animated.
const Skip = styled.a`
  ${role("small")}
  position: fixed;
  top: ${(p) => p.theme.space.xs};
  left: ${(p) => p.theme.space.xs};
  z-index: 400;
  display: inline-flex;
  align-items: center;
  min-height: ${(p) => p.theme.layout.control};
  padding-inline: ${(p) => p.theme.space.md};
  border: 1px solid ${(p) => p.theme.rim};
  border-radius: ${(p) => p.theme.pill};
  background: ${(p) => p.theme.paper};
  color: ${(p) => p.theme.ink};
  transform: translateY(-200%);

  &:focus,
  &:focus-visible {
    transform: none;
  }
`;

// Puts the reader on the page's heading, which every page lets take focus.
// A page with no such heading is left to the browser, which follows the
// link's own address to the page's main; so is a click meant for a new tab
// or window (see inApp).
const skipToMain = (event) => {
  const heading = document.querySelector(`#${MAIN_ID} h1[tabindex]`);
  if (heading) inApp(() => heading.focus())(event);
};

const Stand = styled.main`
  display: grid;
  align-content: center;
  min-height: 100dvh;
  padding-block: ${(p) => p.theme.space["2xl"]};

  h1 {
    ${role("section")}
    margin: 0;
    max-width: 20ch;
  }
  p {
    ${role("lead")}
    max-width: 46ch;
    margin: ${(p) => p.theme.space.md} 0 0;
    color: ${(p) => p.theme.stone};
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: ${(p) => p.theme.space.sm};
    margin-top: ${(p) => p.theme.space.lg};
  }
`;

// The message's one filled button. It is a button, not a link, so it sheds
// the edge and the pointer a browser gives one.
const Retry = styled(Primary).attrs({ as: "button", type: "button" })`
  border: 0;
  cursor: pointer;
`;

const reloadPage = () => window.location.reload();

// What the error state says first, and its name in the tab: the same words
// without their full stop.
const PAGE_DOWN_HEADING = "This page could not be shown.";
const PAGE_DOWN_NAME = PAGE_DOWN_HEADING.replace(/\.$/, "");

/**
 * The site's error state: what the reader gets in place of the page if any
 * part of it throws while it is drawn. It says what happened, what to do
 * next and how to reach me, it takes the focus, so a screen reader says it,
 * and it names itself in the tab, which would otherwise keep the name of the
 * page drawn before. The error itself goes to the log and is never shown.
 *
 * @param {{onRetry: function(): void}} props Defaults to loading the page
 *     again.
 * @returns {React.ReactElement}
 */
export const PageDown = ({ onRetry = reloadPage }) => {
  const heading = useRef(null);

  useEffect(() => {
    document.title = pageTitle(PAGE_DOWN_NAME);
    if (heading.current) heading.current.focus();
  }, []);

  return (
    <Stand id={MAIN_ID}>
      <Shell>
        <h1 ref={heading} tabIndex={-1}>
          {PAGE_DOWN_HEADING}
        </h1>
        <p>
          Reload it to try again. To reach me in the meantime, write to{" "}
          <Lnk href={`mailto:${EMAIL}`}>{EMAIL}</Lnk> or{" "}
          <Lnk href={CV_URL} target="_blank" rel="noreferrer noopener">
            read the CV
            <NewTab />
          </Lnk>
          .
        </p>
        <div className="actions">
          <Retry onClick={onRetry}>Reload the page</Retry>
          <Ghost href={`mailto:${EMAIL}`}>Email me</Ghost>
        </div>
      </Shell>
    </Stand>
  );
};

/**
 * The layout every page is drawn in: the theme the reader chose, the global
 * sheet, then the skip link, the nav, the page and the footer behind one
 * boundary, with one answer for all of them to "is the background motion
 * paused?". The page is the routed element, and brings its own main.
 *
 * Draw it inside the router: the boundary tries again when the address
 * changes.
 *
 * @param {{children: React.ReactNode}} props The routed page.
 * @returns {React.ReactElement}
 */
const Main = ({ children }) => {
  const { pathname } = useLocation();

  return (
    <ThemeMode>
      <GlobalStyle />
      <ErrorBoundary fallback={<PageDown />} resetKey={pathname}>
        <MotionProvider>
          <Skip href={`#${MAIN_ID}`} onClick={skipToMain}>
            Skip to content
          </Skip>
          <Navigation />
          {children}
          <Footer />
        </MotionProvider>
      </ErrorBoundary>
    </ThemeMode>
  );
};

export default Main;
