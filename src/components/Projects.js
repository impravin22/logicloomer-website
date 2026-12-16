import React from "react";
import styled from "styled-components";
import { Block, Shell, Opener } from "./_dossier";
import { Beside, useNarrow } from "./ui/layout";
import { useChartDensity } from "./plates/useChartDensity";
import ProjectCard from "./projects/ProjectCard";
import WorkIndex from "./projects/WorkIndex";
import { CardGrid, More, Toggle } from "./projects/parts";
import { SELECTED, bySlug, inCategory } from "./projects/projects";
import { useWorkQuery } from "./projects/useWorkQuery";
import { WORK_ID } from "../navigation/routes";

// How many open-source builds a phone shows before the reader asks for the
// rest: the same count as the list above it.
const FIRST_SHOWN_NARROW = 4;

const SELECTED_PROJECTS = Object.freeze(SELECTED.map(bySlug).filter(Boolean));
const OPEN_PROJECTS = inCategory("open");
const VENTURES = inCategory("venture");

const OPEN_HEADING_ID = "open-h";
const OPEN_LIST_ID = "open-source-list";
// Where an open-source card sits, for its link's id.
const OPEN_PLACE = "open";

// The ventures, one under the other beside their heading, parted by the
// same gap as the cards of every other list.
const VentureList = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${(p) => p.theme.layout.gap};
`;

/**
 * Selected work: the four systems shown large, two across, each chart in
 * full where the screen is wide enough for one.
 *
 * @param {{projects: Array<object>}} props Defaults to the page's own four.
 * @returns {?React.ReactElement} Nothing when there are none.
 */
export const SelectedWork = ({ projects = SELECTED_PROJECTS }) => {
  const density = useChartDensity();
  if (projects.length === 0) return null;
  return (
    <Block id={WORK_ID} aria-labelledby="work-h" $gap="s">
      <Shell>
        <Opener id="work-h" title="Selected work" />
        <CardGrid role="list">
          {projects.map((project) => (
            <ProjectCard key={project.slug} project={project} place="selected" density={density} />
          ))}
        </CardGrid>
      </Shell>
    </Block>
  );
};

/**
 * Open source: the builds anyone can read, each as the same card as every
 * other project's. A phone shows the first four and a button for the rest;
 * whether the rest is shown is kept in the address. The button's own words
 * say which way it goes, so it carries no state beside them.
 *
 * @param {{projects: Array<object>}} props Defaults to the page's own builds.
 * @returns {?React.ReactElement} Nothing when there are none.
 */
export const OpenSource = ({ projects = OPEN_PROJECTS }) => {
  const { full, toggleFull } = useWorkQuery();
  const narrow = useNarrow();
  if (projects.length === 0) return null;
  const canExpand = narrow && projects.length > FIRST_SHOWN_NARROW;
  const shown = canExpand && !full.open ? projects.slice(0, FIRST_SHOWN_NARROW) : projects;
  return (
    <Block id="open-source" aria-labelledby={OPEN_HEADING_ID}>
      <Shell>
        <Opener id={OPEN_HEADING_ID} title="Open source" lede="Builds anyone can read." />
        <CardGrid $three id={OPEN_LIST_ID} role="list">
          {shown.map((project) => (
            <ProjectCard key={project.slug} project={project} place={OPEN_PLACE} />
          ))}
        </CardGrid>
        {canExpand ? (
          <More>
            <Toggle type="button" aria-controls={OPEN_LIST_ID} onClick={() => toggleFull("open")}>
              {full.open ? "Show fewer projects" : `Show all ${projects.length} projects`}
            </Toggle>
          </More>
        ) : null}
      </Shell>
    </Block>
  );
};

/**
 * Ventures: the heading beside each venture's card.
 *
 * @param {{projects: Array<object>}} props Defaults to the page's own ventures.
 * @returns {?React.ReactElement} Nothing when there are none.
 */
export const Ventures = ({ projects = VENTURES }) => {
  if (projects.length === 0) return null;
  return (
    <Block id="ventures" aria-labelledby="ventures-h">
      <Shell>
        <Beside>
          <div className="head">
            <h2 id="ventures-h">Ventures</h2>
          </div>
          <VentureList className="body">
            {projects.map((project) => (
              <ProjectCard key={project.slug} as="article" project={project} place="venture" />
            ))}
          </VentureList>
        </Beside>
      </Shell>
    </Block>
  );
};

/**
 * The work, as the home page shows it: the selected systems, the whole
 * index with its filters, the open-source builds, then the ventures.
 *
 * @returns {React.ReactElement}
 */
const Projects = () => (
  <>
    <SelectedWork />
    <WorkIndex />
    <OpenSource />
    <Ventures />
  </>
);

export default Projects;
