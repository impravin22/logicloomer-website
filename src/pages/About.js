import React from "react";
import styled from "styled-components";
import { Shell, Ghost, NewTab, role } from "../components/_dossier";
import AreasOfWork, { INTRO } from "../components/AreasOfWork";
import Roles from "../components/Roles";
import { CV_URL, MAP_URL } from "../components/site";
import { usePageTitle } from "./usePageTitle";

const PAGE_NAME = "About";

const Page = styled.main`
  padding-top: ${(p) => p.theme.space["2xl"]};
`;

// The page's head: its name, who is speaking, and the two ways on.
const Head = styled.header`
  h1 {
    ${role("displayS")}
    margin: 0;
  }
  .intro {
    ${role("lead")}
    color: ${(p) => p.theme.stone};
    max-width: 62ch;
    margin-top: ${(p) => p.theme.space.lg};
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${(p) => p.theme.space.sm} ${(p) => p.theme.space.lg};
    margin-top: ${(p) => p.theme.space.lg};
  }
  .note {
    ${role("small")}
    color: ${(p) => p.theme.stone2};
    max-width: 36ch;
  }
`;

/**
 * The about page: who is speaking, what I do and where I have been, with the
 * CV and the map as the two ways on. It names itself in the tab; its heading
 * can hold focus, and the layout around the page decides when it does.
 *
 * @returns {React.ReactElement}
 */
const About = () => {
  usePageTitle(PAGE_NAME);

  return (
    <Page id="main">
      <Shell>
        <Head>
          <h1 tabIndex={-1}>About</h1>
          <p className="intro">{INTRO}</p>
          <div className="row">
            <Ghost href={CV_URL} target="_blank" rel="noreferrer noopener">
              Read the CV
              <NewTab />
            </Ghost>
            <Ghost href={MAP_URL}>See the graphical route</Ghost>
            <p className="note">Eight checkpoints from 2018 to 2026, on a map you can walk.</p>
          </div>
        </Head>
      </Shell>
      <AreasOfWork />
      <Roles />
    </Page>
  );
};

export default About;
