import React from "react";
import styled from "styled-components";
import { useParams } from "react-router-dom";
import { Back, Block, Grid, Shell, role } from "../components/_dossier";
import { Plate } from "../components/plates/Plate";
import { plateFor } from "../components/plates/specs";
import { useChartDensity } from "../components/plates/useChartDensity";
import ProjectCard from "../components/projects/ProjectCard";
import { bySlug, categoryOf, neighbours } from "../components/projects/projects";
import { siteHref } from "../components/site";
import Icon from "../components/ui/Icon";
import StackLogos from "../components/ui/StackLogos";
import { ALL_WORK, isSlug, transitionName } from "../navigation/routes";
import { inApp, useSiteNavigation } from "../navigation/viewTransition";
import CaseStory from "./CaseStory";
import NotFound from "./NotFound";
import { usePageTitle } from "./usePageTitle";

// How many of the stack the header shows. The Stack part lists them all.
const STACK_IN_HEADER = 4;

const Page = styled.main`
  padding-top: ${(p) => p.theme.space.xl};
`;

// The page's head: the words on the left, the project's chart on the right.
// The title and the chart carry the names the card they came from is given
// while it opens (see transitionName), so the card grows into them. The h1
// is as wide as its words, the shape the card's title has.
const Head = styled(Grid)`
  row-gap: ${(p) => p.theme.space.xl};
  align-items: center;
  margin-top: ${(p) => p.theme.space.lg};

  > .words,
  > .chart,
  > .about {
    grid-column: 1 / -1;
    min-width: 0;
  }
  h1 {
    ${role("displayS")}
    margin: 0;
    width: fit-content;
    max-width: 100%;
  }
  .use {
    ${role("lead")}
    color: ${(p) => p.theme.stone};
    max-width: 40ch;
    margin-top: ${(p) => p.theme.space.lg};
  }
  > .about {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: ${(p) => p.theme.space.lg} ${(p) => p.theme.space["2xl"]};
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: ${(p) => p.theme.space.md} ${(p) => p.theme.space.xl};
  }
  .facts dt {
    ${role("small")}
    color: ${(p) => p.theme.stone2};
  }
  .facts dd {
    display: inline-flex;
    align-items: center;
    gap: ${(p) => p.theme.space.xs};
    margin-top: ${(p) => p.theme.space["2xs"]};
    color: ${(p) => p.theme.ink};
  }

  @media (min-width: ${(p) => p.theme.bp.stage}) {
    > .words {
      grid-column: 1 / span 6;
    }
    > .chart {
      grid-column: 7 / -1;
    }
  }
`;

// The projects either side: one above the other on a phone, side by side
// from a tablet up, each card as tall as its neighbour. A named part of the
// page, not a landmark for links: the nav and the footer are the site's two.
const Onward = styled.section`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${(p) => p.theme.layout.gap};

  h2 {
    ${role("title")}
    margin-bottom: ${(p) => p.theme.space.md};
  }
  > div {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  > div > article {
    flex: 1;
  }

  @media (min-width: ${(p) => p.theme.bp.grid2}) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

/**
 * The project an address names.
 *
 * @param {*} slug The slug as the address gives it.
 * @returns {?object} The project, or null for a value that is not a slug or
 *     is the slug of no project.
 */
export const projectAt = (slug) => (isSlug(slug) ? bySlug(slug) : null);

const isShown = (value) => typeof value === "string" && value.trim().length > 0;

// The domain, with its icon, then the role, year and status the project has.
const Facts = ({ project }) => {
  const category = categoryOf(project.category);
  const facts = [
    ["Role", project.role],
    ["Year", project.year],
    ["Status", project.status],
  ].filter(([, value]) => isShown(value));
  return (
    <dl className="facts">
      {category ? (
        <div>
          <dt>Domain</dt>
          <dd>
            <Icon name={category.icon} />
            {category.label}
          </dd>
        </div>
      ) : null}
      {facts.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
};

const Header = ({ project, spec }) => {
  const density = useChartDensity();
  return (
    <Head as="header">
      <div className="words">
        <h1 tabIndex={-1} style={{ viewTransitionName: transitionName("title", project.slug) }}>
          {project.title}
        </h1>
        <p className="use">{project.useCase}</p>
      </div>
      {spec ? (
        <div className="chart" style={{ viewTransitionName: transitionName("plate", project.slug) }}>
          <Plate spec={spec} density={density} />
        </div>
      ) : null}
      <div className="about">
        <Facts project={project} />
        <StackLogos items={project.stack} max={STACK_IN_HEADER} />
      </div>
    </Head>
  );
};

// The project before and the one after, as the cards the home page draws.
// They open plainly: one project's page gives way to the next, and no card
// grows into it. A project the list does not hold has no neighbours, and no
// foot.
const MoreWork = ({ slug }) => {
  const { previous, next } = neighbours(slug);
  if (!previous || !next) return null;
  return (
    <Block as="div" $gap="m">
      <Shell>
        <Onward aria-label="More work">
          <div>
            <h2>Previous project</h2>
            <ProjectCard as="article" project={previous} place="previous" morph={false} />
          </div>
          <div>
            <h2>Next project</h2>
            <ProjectCard as="article" project={next} place="next" morph={false} />
          </div>
        </Onward>
      </Shell>
    </Block>
  );
};

// One project's page: the way back, the header, the story in parts, and the
// projects either side of it. It is named in the tab after its project.
const CasePage = ({ project }) => {
  usePageTitle(project.title);
  const { back } = useSiteNavigation();
  const spec = plateFor(project.plate);

  return (
    <Page id="main">
      <Shell>
        <Back href={siteHref(ALL_WORK)} onClick={inApp(() => back(ALL_WORK))}>
          <Icon name="arrow-left" />
          All work
        </Back>
        <Header project={project} spec={spec} />
        <CaseStory project={project} spec={spec} />
      </Shell>
      <MoreWork slug={project.slug} />
    </Page>
  );
};

/**
 * The case-study page: the project the address names, or the not-found page
 * when the address names none. The slug comes from the address, so it is
 * checked before anything is looked up or drawn, and never shown.
 *
 * @returns {React.ReactElement}
 */
const CaseStudy = () => {
  const { slug } = useParams();
  const project = projectAt(slug);
  return project ? <CasePage key={project.slug} project={project} /> : <NotFound />;
};

export default CaseStudy;
