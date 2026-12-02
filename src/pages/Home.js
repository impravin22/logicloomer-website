import React from "react";
import styled from "styled-components";
import { Block, Shell, Ghost, role } from "../components/_dossier";
import { Beside } from "../components/ui/layout";
import { INTRO } from "../components/AreasOfWork";
import Hero from "../components/Hero";
import Projects from "../components/Projects";
import Contact from "../components/Contact";
import { siteHref } from "../components/site";
import { ABOUT_ID, ABOUT_PATH } from "../navigation/routes";
import { inApp, useSiteNavigation } from "../navigation/viewTransition";
import { usePageTitle } from "./usePageTitle";

const ABOUT_LINK_ID = "about-link";

// Who is speaking, at reading size beside the section's heading.
const Speaking = styled(Beside)`
  .words {
    ${role("lead")}
    color: ${(p) => p.theme.stone};
    max-width: 62ch;
  }
`;

// A word about who is speaking, in the about page's own opening words, and
// the way on to that page. The link has a real address, and a plain click
// changes page in place.
const AboutTeaser = () => {
  const { open } = useSiteNavigation();
  const toAbout = () => open(ABOUT_PATH, { morph: true, focusId: ABOUT_LINK_ID });

  return (
    <Block id={ABOUT_ID} aria-labelledby="about-h">
      <Shell>
        <Speaking>
          <div className="head">
            <h2 id="about-h">About</h2>
          </div>
          <div className="body">
            <p className="words">{INTRO}</p>
            <div className="row">
              <Ghost id={ABOUT_LINK_ID} href={siteHref(ABOUT_PATH)} onClick={inApp(toAbout)}>
                What I do and where I’ve been
              </Ghost>
            </div>
          </div>
        </Speaking>
      </Shell>
    </Block>
  );
};

/**
 * The home page: the index of the work. The hero, the selected systems, all
 * work with its filters, the open-source builds, the ventures, a word about
 * who is speaking, and the way to get in touch.
 *
 * It names itself in the tab with the site's own title. Its heading can
 * hold focus, and the layout around the page decides when it does: on
 * arrival from another page, and from the skip link.
 *
 * @returns {React.ReactElement}
 */
const Home = () => {
  usePageTitle();

  return (
    <main id="main">
      <Hero />
      <Projects />
      <AboutTeaser />
      <Contact />
    </main>
  );
};

export default Home;
