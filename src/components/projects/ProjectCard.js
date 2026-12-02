import React, { useRef } from "react";
import styled from "styled-components";
import { role } from "../_dossier";
import { Plate } from "../plates/Plate";
import { plateFor } from "../plates/specs";
import Icon from "../ui/Icon";
import StackLogos from "../ui/StackLogos";
import { isSlug, transitionName, workPath } from "../../navigation/routes";
import { inApp, useSiteNavigation } from "../../navigation/viewTransition";
import { siteHref } from "../site";
import { categoryOf } from "./projects";

// How many of a project's stack a card shows.
const STACK_ON_CARD = 4;
// The parts of a card that grow into the project's page.
const MORPH_PARTS = Object.freeze(["plate", "title"]);

// One project as one link. The link is in the title and is stretched over
// the whole card, so the card is one tab stop and the whole of it can be
// pressed. Only transform and opacity move: the card lifts and its rim
// lights under a pointer, and neither happens for a reader who asked for
// less motion. The focus ring goes round the card, at once.
const Item = styled.li`
  position: relative;
  list-style: none;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: ${(p) => p.theme.card};
  border: 1px solid ${(p) => p.theme.hair};
  border-radius: ${(p) => p.theme.radiusPlate};
  transition: transform ${(p) => p.theme.dur.short} ${(p) => p.theme.ease};

  /* the rim, lit: drawn over the border and faded in */
  &::before {
    content: "";
    position: absolute;
    inset: -1px;
    border: 1px solid ${(p) => p.theme.accent};
    border-radius: inherit;
    opacity: 0;
    pointer-events: none;
    transition: opacity ${(p) => p.theme.dur.short} ${(p) => p.theme.ease};
  }

  @media (hover: hover) {
    &:hover {
      transform: translateY(calc(-1 * ${(p) => p.theme.space["3xs"]}));
    }
    &:hover::before {
      opacity: 1;
    }
  }
  &:active {
    transform: scale(0.99);
    transition-duration: ${(p) => p.theme.dur.micro};
  }

  @media (prefers-reduced-motion: reduce) {
    &:hover,
    &:active {
      transform: none;
    }
  }
`;

const Text = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: ${(p) => p.theme.space.sm};
  padding: ${(p) => p.theme.space.lg};

  .title {
    ${role("title")}
    color: ${(p) => p.theme.ink};
  }
  .title a {
    color: inherit;
    outline: none;
  }
  /* the hit area: the whole card */
  .title a::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 1;
    border-radius: ${(p) => p.theme.radiusPlate};
  }
  .title a:focus-visible::after {
    outline: ${(p) => p.theme.space["3xs"]} solid ${(p) => p.theme.focus};
    outline-offset: ${(p) => p.theme.space["2xs"]};
  }
  /* a box of its own, so the title can travel to the project's page */
  .title span {
    display: inline-block;
  }
  .meta {
    ${role("small")}
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: ${(p) => p.theme.space["2xs"]} ${(p) => p.theme.space.md};
    color: ${(p) => p.theme.stone2};
  }
  .meta .kind {
    display: inline-flex;
    align-items: center;
    gap: ${(p) => p.theme.space.xs};
  }
  .use {
    color: ${(p) => p.theme.stone};
    max-width: 46ch;
  }
  .figure {
    ${role("small")}
    color: ${(p) => p.theme.ink};
  }
  .stack {
    margin-top: auto;
    padding-top: ${(p) => p.theme.space.xs};
  }
`;

// Runs a task once the browser has pictured the page as it stands: two
// frames on. A browser with no frames to wait for pictures nothing.
const afterNextPicture = (task) => {
  if (typeof window.requestAnimationFrame !== "function") {
    task();
    return;
  }
  window.requestAnimationFrame(() => window.requestAnimationFrame(task));
};

/**
 * Gives a card's parts the names they share with the project's page, so the
 * browser grows one into the other. A page may draw the same project twice,
 * and a name on two elements stops the whole change of page, so the names go
 * on the card in hand alone, and come off again.
 *
 * @param {string} slug The project's slug.
 * @param {{plate: ?HTMLElement, title: ?HTMLElement}} parts The card's parts.
 * @returns {function(): void} Takes the names off.
 */
const nameParts = (slug, parts) => {
  const named = MORPH_PARTS.filter((kind) => parts[kind]).map((kind) => ({ kind, node: parts[kind] }));
  named.forEach(({ kind, node }) => {
    node.style.viewTransitionName = transitionName(kind, slug);
  });
  return () =>
    named.forEach(({ node }) => {
      node.style.viewTransitionName = "";
    });
};

const Meta = ({ category, year }) =>
  category || year ? (
    <p className="meta">
      {category ? (
        <span className="kind">
          <Icon name={category.icon} />
          {category.label}
        </span>
      ) : null}
      {year ? <span>{year}</span> : null}
    </p>
  ) : null;

/**
 * One project as a card: its chart, title, domain and year, its use case,
 * one figure where the project has one, and up to four of its stack. The
 * whole card is one link to the project's page: a real address, so a new tab
 * and a page with no script both work, and a plain click that changes page
 * in place with the card growing into the page it opens.
 *
 * @param {{project: object, place: string, density: ("compact"|"full"),
 *     heading: string, as: string, morph: boolean}} props
 *     `place` names where the card sits ("hero", "selected", "all"), so the
 *     same project drawn twice has two link ids; `heading` is the title's
 *     heading element; `as` is the card's own element; `morph` lets the card
 *     grow into the page it opens, and a card drawn with it off opens that
 *     page plainly.
 * @returns {?React.ReactElement} Nothing for a project whose slug is not one:
 *     it has no page to open.
 */
const ProjectCard = ({ project, place = "work", density = "compact", heading = "h3", as = "li", morph = true }) => {
  const plateRef = useRef(null);
  const titleRef = useRef(null);
  const { open } = useSiteNavigation();
  if (!project || !isSlug(project.slug)) return null;

  const Heading = heading;
  const spec = plateFor(project.plate);
  const linkId = `card-${place}-${project.slug}`;
  const to = workPath(project.slug);

  // Growing into the page: the card's parts carry the page's names while it
  // opens, and lose them once the browser has pictured the change.
  const openWithMorph = () => {
    const release = nameParts(project.slug, { plate: plateRef.current, title: titleRef.current });
    try {
      open(to, { morph: true, focusId: linkId });
    } finally {
      afterNextPicture(release);
    }
  };
  const openPlainly = () => open(to, { morph: false, focusId: linkId });
  const openIt = morph ? openWithMorph : openPlainly;

  return (
    <Item as={as}>
      {spec ? (
        <div ref={plateRef}>
          <Plate spec={spec} density={density} />
        </div>
      ) : null}
      <Text>
        <Heading className="title">
          <a id={linkId} href={siteHref(to)} onClick={inApp(openIt)}>
            <span ref={titleRef}>{project.title}</span>
          </a>
        </Heading>
        <Meta category={categoryOf(project.category)} year={project.year} />
        <p className="use">{project.useCase}</p>
        {project.figure ? <p className="figure">{project.figure}</p> : null}
        <StackLogos className="stack" items={project.stack} max={STACK_ON_CARD} />
      </Text>
    </Item>
  );
};

export default ProjectCard;
