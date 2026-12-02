import React from "react";
import styled from "styled-components";
import { Back, Grid, Shell, role } from "../components/_dossier";
import Sandbox from "../components/Sandbox";
import { siteHref } from "../components/site";
import Icon from "../components/ui/Icon";
import { HOME_PATH } from "../navigation/routes";
import { inApp, useSiteNavigation } from "../navigation/viewTransition";
import { usePageTitle } from "./usePageTitle";

const PAGE_NAME = "Lab";

const Page = styled.main`
  padding-top: ${(p) => p.theme.space.xl};
`;

// The heading beside the plate on a wide screen, above it on a narrow one.
const Bench = styled(Grid)`
  row-gap: ${(p) => p.theme.space.xl};
  margin-top: ${(p) => p.theme.space.lg};

  > .head,
  > .plate {
    grid-column: 1 / -1;
    min-width: 0;
  }
  h1 {
    ${role("section")}
    margin: 0;
  }
  .intro {
    ${role("lead")}
    color: ${(p) => p.theme.stone};
    max-width: 30ch;
    margin-top: ${(p) => p.theme.space.md};
  }

  @media (min-width: ${(p) => p.theme.bp.hero}) {
    align-items: start;

    > .head {
      grid-column: 1 / span 4;
    }
    > .plate {
      grid-column: 5 / span 8;
    }
  }
`;

/**
 * The lab: the orchestrator sandbox on a page of its own. Pick a request and
 * watch it route through the system. If the sandbox throws, the page stays
 * and says so in words.
 *
 * @returns {React.ReactElement}
 */
const Lab = () => {
  usePageTitle(PAGE_NAME);
  const { open } = useSiteNavigation();

  return (
    <Page id="main">
      <Shell>
        <Back href={siteHref(HOME_PATH)} onClick={inApp(() => open(HOME_PATH))}>
          <Icon name="arrow-left" />
          Home
        </Back>
        <Bench>
          <div className="head">
            <h1 tabIndex={-1}>The orchestrator</h1>
            <p className="intro">Pick a request and watch it route through the system.</p>
          </div>
          <Sandbox className="plate" />
        </Bench>
      </Shell>
    </Page>
  );
};

export default Lab;
