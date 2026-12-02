import React from "react";
import styled from "styled-components";
import { Shell, Grid, Ghost, role } from "./_dossier";
import { Primary } from "./ui/layout";
import { EMAIL } from "./site";
import { useMotion } from "./motion";
import ThreadField from "./ThreadField";
import ProjectCard from "./projects/ProjectCard";
import { NEWEST, bySlug } from "./projects/projects";
import { WORK_ID } from "../navigation/routes";

const NEWEST_PROJECT = bySlug(NEWEST);

// The first screen: the page's one sentence over a field of moving threads
// (logic loomer), its two actions, and the newest system as a card that
// opens. It runs up under the nav, so the threads are not cut off by it, and
// it is no taller than its words and the card: the heading, the sentence and
// the first action are all on a laptop's first screen.
const Intro = styled.header`
  position: relative;
  isolation: isolate;
  overflow: hidden;
  margin-top: calc(-1 * ${(p) => p.theme.layout.nav});
  padding-block: calc(${(p) => p.theme.layout.nav} + ${(p) => p.theme.space.xl}) ${(p) => p.theme.space["2xl"]};
`;

// The threads fill the screen behind everything, and are held back where the
// words are so the words stay easy to read. A glow is light, so it is the one
// place the page lets a colour thin out.
const Backdrop = styled.div`
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background: radial-gradient(
    ellipse 46% 52% at 78% 34%,
    color-mix(in oklab, ${(p) => p.theme.accent} 16%, transparent),
    transparent
  );
  mask-image: linear-gradient(to bottom, black 62%, transparent),
    linear-gradient(to right, color-mix(in srgb, black 8%, transparent) 18%, black 66%);
  -webkit-mask-composite: source-in;
  mask-composite: intersect;
`;

// The words on seven columns and the card on five, centred on each other,
// from the stage up; one column below it, the words first.
const Stage = styled(Grid)`
  row-gap: ${(p) => p.theme.space.xl};
  align-items: center;

  > .say,
  > .newest {
    grid-column: 1 / -1;
    min-width: 0;
  }
  h1 {
    ${role("display")}
    margin: 0;
    min-width: 0;
    overflow-wrap: break-word;
  }
  > .newest {
    margin: 0;
  }
  .lead {
    ${role("lead")}
    color: ${(p) => p.theme.stone};
    max-width: 34ch;
    margin-top: ${(p) => p.theme.space.lg};
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: ${(p) => p.theme.space.sm};
    margin-top: ${(p) => p.theme.space.lg};
  }

  @media (min-width: ${(p) => p.theme.bp.stage}) {
    > .say {
      grid-column: 1 / span 7;
    }
    > .newest {
      grid-column: 8 / -1;
    }
  }
`;

// Stops and starts the threads. Motion that starts by itself and keeps going
// must come with a way to stop it. It is left out where nothing moves.
const MotionToggle = styled.button`
  ${role("small")}
  display: inline-flex;
  align-items: center;
  min-height: ${(p) => p.theme.layout.control};
  margin-top: ${(p) => p.theme.space.sm};
  padding: 0;
  border: 0;
  background: none;
  color: ${(p) => p.theme.stone2};
  text-decoration: underline;
  text-underline-offset: 0.3em;
  cursor: pointer;
  transition: color ${(p) => p.theme.dur.micro} ${(p) => p.theme.ease};

  &:hover {
    color: ${(p) => p.theme.ink};
  }
  &:active {
    color: ${(p) => p.theme.accent};
  }
`;

/**
 * The first screen: the page's heading, one sentence, the two actions, the
 * control that stops the background, and the newest system as a real card.
 *
 * The heading can hold focus without being a tab stop, so the layout can
 * send a reader there on arrival.
 *
 * @param {{newest: ?object}} props Defaults to the project the data names as
 *     newest; with none, the card is left out.
 * @returns {React.ReactElement}
 */
const Hero = ({ newest = NEWEST_PROJECT }) => {
  const { paused, toggle } = useMotion();

  return (
    <Intro id="top">
      <Backdrop aria-hidden="true">
        <ThreadField />
      </Backdrop>
      <Shell>
        <Stage>
          <div className="say">
            <h1 tabIndex={-1}>I build production AI end to end.</h1>
            <p className="lead">Model selection, orchestration, security, and the UI it all lands in.</p>
            <div className="actions">
              <Primary href={`#${WORK_ID}`}>See the work</Primary>
              <Ghost href={`mailto:${EMAIL}`}>Email me</Ghost>
            </div>
            {toggle ? (
              <MotionToggle type="button" onClick={toggle}>
                {paused ? "Play background motion" : "Pause background motion"}
              </MotionToggle>
            ) : null}
          </div>
          {newest ? (
            <figure className="newest" aria-label="The newest system">
              <ProjectCard as="article" heading="h2" project={newest} place="hero" />
            </figure>
          ) : null}
        </Stage>
      </Shell>
    </Intro>
  );
};

export default Hero;
