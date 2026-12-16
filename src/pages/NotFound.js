import React from "react";
import styled from "styled-components";
import { Shell, role } from "../components/_dossier";
import { siteHref } from "../components/site";
import { Primary } from "../components/ui/layout";
import { ALL_WORK } from "../navigation/routes";
import { inApp, useSiteNavigation } from "../navigation/viewTransition";
import { usePageTitle } from "./usePageTitle";

const PAGE_NAME = "Not found";

// A page of one message, held in the middle of the screen.
const Stand = styled.main`
  display: grid;
  align-content: center;
  min-height: 70dvh;
  padding-block: ${(p) => p.theme.space["2xl"]};

  h1 {
    ${role("section")}
    margin: 0;
    max-width: 20ch;
  }
  p {
    ${role("lead")}
    max-width: 46ch;
    margin-top: ${(p) => p.theme.space.md};
    color: ${(p) => p.theme.stone};
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: ${(p) => p.theme.space.sm};
    margin-top: ${(p) => p.theme.space.lg};
  }
`;

/**
 * An address with nothing behind it: says so, and gives the way to the list
 * of every project. The address itself is never shown.
 *
 * @returns {React.ReactElement}
 */
const NotFound = () => {
  usePageTitle(PAGE_NAME);
  const { open } = useSiteNavigation();

  return (
    <Stand id="main">
      <Shell>
        <h1 tabIndex={-1}>No project at this address.</h1>
        <p>The link may be old, or the project may have moved. Every project is listed under all work.</p>
        <div className="actions">
          <Primary href={siteHref(ALL_WORK)} onClick={inApp(() => open(ALL_WORK))}>
            See all work
          </Primary>
        </div>
      </Shell>
    </Stand>
  );
};

export default NotFound;
