// Arriving at a page.
//
// When a page is arrived at by a link, the focus moves to its heading, so a
// keyboard or screen-reader user starts at the top of the new page and not
// on a control of the last one. A link that names a part of the page puts
// the focus on that part, as a browser does for a link within a page. This
// is the one place the site does that for a new page: a page only names
// itself in the tab (see pages/usePageTitle.js) and keeps a heading that can
// take focus. The way back is the other half, and lives in viewTransition.js:
// RestoreOnReturn puts the reader on the control they used.
import React, { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { focusPlace } from "./place";

const PUSH = "PUSH";

/**
 * Moves the focus onto the page drawn before it, once, when it is drawn: to
 * the part of the page the address names, or to the page's heading when it
 * names none, or a part the page does not have. It draws nothing itself.
 *
 * It leaves the focus alone when the site first loads and on the way back
 * through history: the browser, and RestoreOnReturn, see to those.
 *
 * @returns {null}
 */
export const Arrival = () => {
  const { hash } = useLocation();
  const type = useNavigationType();
  const arrivedBy = useRef({ type, hash });

  useLayoutEffect(() => {
    if (arrivedBy.current.type === PUSH) focusPlace(arrivedBy.current.hash);
  }, []);

  return null;
};

/**
 * A routed page, and the arrival that follows it: every route draws its page
 * inside one. The arrival is keyed by the path, so it runs again when one
 * case page opens another.
 *
 * Draw it inside a router.
 *
 * @param {{children: React.ReactNode}} props The page: it draws its own main.
 * @returns {React.ReactElement}
 */
export const Page = ({ children }) => {
  const { pathname } = useLocation();
  return (
    <>
      {children}
      <Arrival key={pathname} />
    </>
  );
};
