import React from "react";
import styled from "styled-components";
import { Shell, role, NewTab } from "./_dossier";
import { Mark, useSiteLinks } from "./Navigation";
import { CV_URL, MAP_URL, GITHUB_URL, GITLAB_URL, siteHref } from "./site";
import { ABOUT_PATH, CONTACT_ID, HOME_PATH, LAB_PATH, WORK_ID } from "../navigation/routes";
import { inApp } from "../navigation/viewTransition";

// A mast: the wordmark over the site's links, then the legal line.
const FootRoot = styled.footer`
  margin-top: ${(p) => p.theme.gap.l};
  padding-block: ${(p) => p.theme.space["2xl"]};
`;

const FootMark = styled(Mark)`
  ${role("section")}
`;

const Links = styled.nav`
  display: flex;
  flex-wrap: wrap;
  gap: 0 ${(p) => p.theme.space.lg};
  margin-top: ${(p) => p.theme.space.md};
  color: ${(p) => p.theme.stone};

  a {
    display: inline-flex;
    align-items: center;
    min-height: ${(p) => p.theme.layout.control};
    transition: color ${(p) => p.theme.dur.micro} ${(p) => p.theme.ease};
  }
  a:hover {
    color: ${(p) => p.theme.ink};
  }
  a:active {
    color: ${(p) => p.theme.accent};
  }
  /* where the reader is, shown by a rule under the word as well as by colour */
  a[aria-current] {
    color: ${(p) => p.theme.ink};
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 0.32em;
  }
`;

const Legal = styled.div`
  ${role("small")}
  margin-top: ${(p) => p.theme.space.xl};
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: ${(p) => p.theme.space.xs} ${(p) => p.theme.space.lg};
  color: ${(p) => p.theme.stone2};
`;

/**
 * The footer: the wordmark over the site's links, the lab among them, then
 * the legal line. Draw it inside the router.
 *
 * @returns {React.ReactElement}
 */
const Footer = () => {
  const { atHome, toTop, toSection, toPage, currentAt } = useSiteLinks();

  return (
    <FootRoot>
      <Shell>
        <FootMark
          href={siteHref(HOME_PATH)}
          aria-label={atHome ? "Pravy, back to the top" : "Pravy, home"}
          onClick={inApp(toTop)}
        >
          pravy.
        </FootMark>
        <Links aria-label="Footer">
          <a href={siteHref(`${HOME_PATH}#${WORK_ID}`)} onClick={inApp(() => toSection(WORK_ID))}>
            Work
          </a>
          <a href={siteHref(ABOUT_PATH)} aria-current={currentAt(ABOUT_PATH)} onClick={inApp(() => toPage(ABOUT_PATH))}>
            About
          </a>
          <a href={siteHref(`${HOME_PATH}#${CONTACT_ID}`)} onClick={inApp(() => toSection(CONTACT_ID))}>
            Contact
          </a>
          <a href={siteHref(LAB_PATH)} aria-current={currentAt(LAB_PATH)} onClick={inApp(() => toPage(LAB_PATH))}>
            Lab
          </a>
          <a href={MAP_URL}>Map</a>
          <a href={CV_URL} target="_blank" rel="noreferrer noopener">
            CV
            <NewTab />
          </a>
          <a href={GITHUB_URL} target="_blank" rel="noreferrer noopener">
            GitHub
            <NewTab />
          </a>
          <a href={GITLAB_URL} target="_blank" rel="noreferrer noopener">
            GitLab
            <NewTab />
          </a>
        </Links>
        <Legal>
          <span>© 2026 Pravy Chittem</span>
          <span>Taipei, Taiwan</span>
        </Legal>
      </Shell>
    </FootRoot>
  );
};

export default Footer;
