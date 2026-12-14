import React from "react";
import styled from "styled-components";
import { Grid, Lnk, NewTab, role } from "../components/_dossier";
import Legend from "../components/plates/Legend";
import { CV_URL, EMAIL } from "../components/site";
import Icon from "../components/ui/Icon";
import { Rich } from "../components/ui/richText";
import StackLogos from "../components/ui/StackLogos";

// A link out of the site is drawn only for a secure address. Anything else
// in a project's links (a script address, a data address, a path) is left out.
const SECURE_ADDRESS = /^https:\/\//;

// One part of the story: its heading beside its text, from the stage up.
const Part = styled(Grid)`
  row-gap: ${(p) => p.theme.space.md};
  padding-top: ${(p) => p.theme.space["2xl"]};

  > h2,
  > .text {
    grid-column: 1 / -1;
    min-width: 0;
  }
  > h2 {
    ${role("title")}
    display: flex;
    align-items: baseline;
    gap: ${(p) => p.theme.space.sm};
  }
  > h2 svg {
    flex-shrink: 0;
    color: ${(p) => p.theme.stone2};
  }
  > .text p {
    color: ${(p) => p.theme.stone};
    max-width: 62ch;
  }
  > .text p + p {
    margin-top: ${(p) => p.theme.space.md};
  }
  > .text strong {
    color: ${(p) => p.theme.ink};
    font-weight: 500;
  }

  @media (min-width: ${(p) => p.theme.bp.stage}) {
    > h2 {
      grid-column: 1 / span 4;
    }
    > .text {
      grid-column: 5 / -1;
    }
  }
`;

const Figures = styled.ul`
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: ${(p) => p.theme.space.lg} ${(p) => p.theme.space["2xl"]};

  & + p {
    margin-top: ${(p) => p.theme.space.lg};
  }
  li {
    display: flex;
    flex-direction: column;
    gap: ${(p) => p.theme.space["2xs"]};
    max-width: 22ch;
  }
  .value {
    ${role("section")}
    color: ${(p) => p.theme.ink};
  }
  .counts {
    ${role("small")}
    color: ${(p) => p.theme.stone};
  }
`;

// The key to the chart's shapes, under the words that describe it.
const Key = styled.div`
  margin-top: ${(p) => p.theme.space.md};
`;

// One question put to the system and what it said, claim by claim, each with
// the places in the source that back it.
const Answer = styled.ol`
  list-style: none;
  display: grid;
  gap: ${(p) => p.theme.space.lg};
  margin-top: ${(p) => p.theme.space.lg};
`;

const Sources = styled.ul`
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 0 ${(p) => p.theme.space.lg};

  a {
    ${role("small")}
    display: inline-flex;
    align-items: center;
    min-height: ${(p) => p.theme.layout.control};
    min-width: 0;
    padding: ${(p) => p.theme.space.sm} 0;
    overflow-wrap: anywhere;
  }
`;

const LinkRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0 ${(p) => p.theme.space.lg};

  p + & {
    margin-top: ${(p) => p.theme.space.xs};
  }
  a {
    display: inline-flex;
    align-items: center;
    min-height: ${(p) => p.theme.layout.control};
  }
`;

// The parts are one document under one heading, so each is a block with its
// own h2, not a page section.
const Section = ({ icon, title, children }) => (
  <Part>
    <h2>
      <Icon name={icon} />
      {title}
    </h2>
    <div className="text">{children}</div>
  </Part>
);

const hasText = (value) => typeof value === "string" && value.trim().length > 0;

// A part that is one paragraph of the project's own copy. No copy, no part.
const Prose = ({ icon, title, text }) =>
  hasText(text) ? (
    <Section icon={icon} title={title}>
      <p>
        <Rich text={text} />
      </p>
    </Section>
  ) : null;

const figuresOf = (project) =>
  (Array.isArray(project.figures) ? project.figures : []).filter(
    (figure) => figure && hasText(figure.value) && hasText(figure.label)
  );

// What changed: the project's figures, each with what it counts, then its
// outcome in words. Every number is the project's own; none is worked out here.
const Outcome = ({ project }) => {
  const figures = figuresOf(project);
  if (!hasText(project.outcome) && figures.length === 0) return null;
  return (
    <Section icon="chart-line" title="Outcome">
      {figures.length > 0 ? (
        <Figures role="list" aria-label="Figures">
          {figures.map((figure, index) => (
            <li key={`${index}-${figure.value}`}>
              <span className="value">{figure.value}</span>
              <span className="counts">{figure.label}</span>
            </li>
          ))}
        </Figures>
      ) : null}
      {hasText(project.outcome) ? (
        <p>
          <Rich text={project.outcome} />
        </p>
      ) : null}
    </Section>
  );
};

// The chart is drawn once, in the page's header. This part says what it
// shows and how to read it.
const Architecture = ({ spec }) =>
  spec ? (
    <Section icon="diagram-project" title="Architecture">
      <p>The chart at the top of this page. {spec.label}.</p>
      <Key>
        <Legend />
      </Key>
    </Section>
  ) : null;

const Stack = ({ items }) =>
  Array.isArray(items) && items.some(hasText) ? (
    <Section icon="layer-group" title="Stack">
      <StackLogos items={items} />
    </Section>
  ) : null;

/**
 * The links a project's page may draw: those with a label and a secure
 * address.
 *
 * @param {*} links A project's `links` field.
 * @returns {Array<{label: string, href: string}>}
 */
const outsideLinks = (links) =>
  (Array.isArray(links) ? links : []).filter(
    (link) => link && hasText(link.label) && typeof link.href === "string" && SECURE_ADDRESS.test(link.href)
  );

// A link that leaves the site: a new tab, with no way back into this page
// for the site it opens, and the words that say so.
const Outside = ({ href, children }) => (
  <Lnk href={href} target="_blank" rel="noreferrer noopener">
    {children}
    <NewTab />
  </Lnk>
);

// Where to read more: the project's own links, or, for a system with no
// public repository, a line that says so and an email address.
const Links = ({ project }) => {
  const links = outsideLinks(project.links);
  return (
    <Section icon="link" title="Links">
      {links.length === 0 ? <p>This system has no public repository. Email me and I will walk you through it.</p> : null}
      <LinkRow>
        {links.map((link) => (
          <Outside key={link.href} href={link.href}>
            {link.label}
          </Outside>
        ))}
        {links.length === 0 ? <Lnk href={`mailto:${EMAIL}`}>Email me</Lnk> : null}
        <Outside href={CV_URL}>Read the CV</Outside>
      </LinkRow>
    </Section>
  );
};

// The claims that have something to check: their words, and the links that are
// safe to open. A claim with no such link has no evidence, so it is left out.
const claimsOf = (example) =>
  (example && Array.isArray(example.answer) ? example.answer : [])
    .filter((claim) => claim && hasText(claim.text))
    .map((claim) => ({ text: claim.text, sources: outsideLinks(claim.sources) }))
    .filter((claim) => claim.sources.length > 0);

// A real answer the system gave, with a link to every line it cites, so the
// reader can check it.
const Example = ({ example }) => {
  const claims = claimsOf(example);
  if (claims.length === 0 || !hasText(example.question)) return null;
  return (
    <Section icon="magnifying-glass" title="An answer, with its evidence">
      <p>
        <strong>{example.question}</strong>
      </p>
      {hasText(example.note) && <p>{example.note}</p>}
      <Answer role="list" aria-label="The answer, claim by claim">
        {claims.map((claim, index) => (
          <li key={`${index}-${claim.text}`}>
            <p>{claim.text}</p>
            <Sources role="list" aria-label={`Evidence for claim ${index + 1}`}>
              {claim.sources.map((source, place) => (
                <li key={`${place}-${source.href}`}>
                  <Outside href={source.href}>{source.label}</Outside>
                </li>
              ))}
            </Sources>
          </li>
        ))}
      </Answer>
    </Section>
  );
};

/**
 * A project's story in headed parts, in the order they are read: the
 * problem, the brief, who uses it, what was built, the decision that
 * mattered, the architecture, a real answer with its evidence, what failed
 * first, the outcome, what came next, the stack and the links. A part the
 * project has no field for is left out.
 *
 * @param {{project: object, spec: ?object}} props The project, and its
 *     chart's spec where it has a chart.
 * @returns {React.ReactElement}
 */
const CaseStory = ({ project, spec = null }) => (
  <>
    <Prose icon="triangle-exclamation" title="The problem" text={project.problem} />
    <Prose icon="bullseye" title="The brief" text={project.brief} />
    <Prose icon="users" title="Who uses it" text={project.users} />
    <Prose icon="cubes" title="What I built" text={project.built} />
    <Prose icon="scale-balanced" title="The decision that mattered" text={project.decision} />
    <Architecture spec={spec} />
    <Example example={project.example} />
    <Prose icon="screwdriver-wrench" title="What failed first" text={project.failure} />
    <Outcome project={project} />
    <Prose icon="forward" title="What came next" text={project.next} />
    <Stack items={project.stack} />
    <Links project={project} />
  </>
);

export default CaseStory;
