import React, { useRef } from "react";
import styled from "styled-components";
import { Block, Shell, Opener, role } from "../_dossier";
import { useNarrow } from "../ui/layout";
import ProjectCard from "./ProjectCard";
import Filters from "./Filters";
import { CardGrid, More, Toggle } from "./parts";
import { CATEGORIES, PROJECTS } from "./projects";
import { ALL, useWorkQuery } from "./useWorkQuery";
import { ALL_WORK_ID } from "../../navigation/routes";

// How many cards the list shows before the reader asks for the rest: fewer
// on a phone, where each card is a screen tall.
const FIRST_SHOWN = 6;
const FIRST_SHOWN_NARROW = 4;

const HEADING_ID = "all-work-h";
const LIST_ID = "all-work-list";
// Where the cards sit, for their links' ids.
const PLACE = "all";

// What the reader gets when a filter matches nothing: what is missing, and
// the way back to everything.
const Empty = styled.div`
  max-width: 46ch;

  h3 {
    ${role("title")}
  }
  p {
    color: ${(p) => p.theme.stone};
    margin-top: ${(p) => p.theme.space.xs};
  }
  button {
    margin-top: ${(p) => p.theme.space.lg};
  }
`;

/**
 * What a screen reader is told when the list changes.
 *
 * @param {?string} label The pressed domain's name; null under All.
 * @param {number} shown How many cards are drawn.
 * @param {number} total How many the filter matches.
 * @returns {string}
 */
const countLine = (label, shown, total) => {
  if (label === null) {
    return shown < total ? `Showing ${shown} of ${total} projects.` : `Showing all ${total} projects.`;
  }
  if (total === 0) return `No projects under ${label}.`;
  return total === 1 ? `1 project in ${label}.` : `${total} projects in ${label}.`;
};

const NoWork = () => (
  <Empty>
    <h3>No projects yet.</h3>
    <p>They appear here when a project is added.</p>
  </Empty>
);

const NoMatch = ({ label, onShowAll }) => (
  <Empty>
    <h3>No projects under {label} yet.</h3>
    <p>Every other domain has work to show.</p>
    <Toggle type="button" onClick={onShowAll}>
      Show all work
    </Toggle>
  </Empty>
);

/**
 * All work: every project as a card, newest first, with chips that filter
 * the list by domain. Under All the list starts short and a button shows the
 * rest; under a domain the whole of that domain is drawn. The filter and the
 * button's state are kept in the address (see useWorkQuery). The button's
 * own words say which way it goes, so it carries no state beside them.
 *
 * @param {{projects: Array<object>, categories: Array<object>}} props Default
 *     to the page's own work and domains; a test passes its own.
 * @returns {React.ReactElement}
 */
const WorkIndex = ({ projects = PROJECTS, categories = CATEGORIES }) => {
  const { filter, full, setFilter, toggleFull } = useWorkQuery(categories);
  const narrow = useNarrow();
  const allChip = useRef(null);

  const first = narrow ? FIRST_SHOWN_NARROW : FIRST_SHOWN;
  const domain = categories.find((category) => category.id === filter) || null;
  const label = domain ? domain.label : null;
  const pool = domain ? projects.filter((project) => project.category === domain.id) : projects;
  const canExpand = !domain && pool.length > first;
  const shown = canExpand && !full.all ? pool.slice(0, first) : pool;

  // The button pressed goes with the message it sits in, so focus is sent
  // to the chip that now reads as pressed.
  const showAll = () => {
    setFilter(ALL);
    if (allChip.current) allChip.current.focus();
  };

  return (
    <Block id={ALL_WORK_ID} aria-labelledby={HEADING_ID}>
      <Shell>
        <Opener id={HEADING_ID} title="All work" lede="Every project, newest first." />
        {projects.length === 0 ? (
          <NoWork />
        ) : (
          <>
            <Filters categories={categories} active={filter} onPick={setFilter} allRef={allChip} />
            <span className="sr-only" role="status" aria-live="polite">
              {countLine(label, shown.length, pool.length)}
            </span>
            {shown.length === 0 ? <NoMatch label={label} onShowAll={showAll} /> : null}
            {shown.length > 0 ? (
              <CardGrid $three id={LIST_ID} role="list">
                {shown.map((project) => (
                  <ProjectCard key={project.slug} project={project} place={PLACE} />
                ))}
              </CardGrid>
            ) : null}
            {canExpand ? (
              <More>
                <Toggle type="button" aria-controls={LIST_ID} onClick={() => toggleFull("all")}>
                  {full.all ? "Show fewer projects" : `Show all ${pool.length} projects`}
                </Toggle>
              </More>
            ) : null}
          </>
        )}
      </Shell>
    </Block>
  );
};

export default WorkIndex;
