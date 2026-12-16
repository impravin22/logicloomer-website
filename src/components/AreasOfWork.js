import React from "react";
import styled from "styled-components";
import { Block, Shell, role } from "./_dossier";
import Icon from "./ui/Icon";
import { Beside } from "./ui/layout";

// One entry in either of the about page's lists: its name, a line of facts
// where it has one, and its words. Entries part by space alone.
export const Entry = styled.li`
  min-width: 0;

  h3 {
    ${role("title")}
    display: flex;
    align-items: baseline;
    gap: ${(p) => p.theme.space.sm};
  }
  h3 svg {
    flex-shrink: 0;
    color: ${(p) => p.theme.stone2};
  }
  .facts {
    ${role("small")}
    display: flex;
    flex-wrap: wrap;
    gap: ${(p) => p.theme.space["2xs"]} ${(p) => p.theme.space.md};
    margin-top: ${(p) => p.theme.space.xs};
  }
  .org {
    color: ${(p) => p.theme.ink};
  }
  .when {
    color: ${(p) => p.theme.stone2};
  }
  .words {
    color: ${(p) => p.theme.stone};
    max-width: 46ch;
    margin-top: ${(p) => p.theme.space.sm};
  }
  .words b {
    color: ${(p) => p.theme.ink};
    font-weight: 500;
  }
`;

// The areas: two across where there is room, one column on a phone.
const Areas = styled.ul`
  list-style: none;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${(p) => p.theme.space.xl} ${(p) => p.theme.layout.gap};

  @media (min-width: ${(p) => p.theme.bp.grid2}) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

/**
 * Who is speaking: the words the about page opens with, and the home page's
 * About section says again. They are written here once.
 */
export const INTRO =
  "Now I lead a forward-deployed AI pod: we sit with a team, find where the work stalls, and ship the fix into their day. Before that I was sole architect of an enterprise AI platform 1,300+ people use every day.";

// The areas of the work, as the about page lists them. `icon` is the name of
// the icon drawn beside the area's own name (see ui/Icon.js).
export const DOMAINS = [
  {
    term: "Forward deployment",
    icon: "users-gear",
    body: (
      <>
        Sit with the team, find the bottleneck in the data, ship the fix, then make it stick.{" "}
        <b>Claude, Claude Code, MCP</b>, agents wired into CI, and a human sign-off wherever
        production is at stake.
      </>
    ),
  },
  {
    term: "AI architecture",
    icon: "sitemap",
    body: (
      <>
        AI-native workflows from a blank repo to an org-wide platform:{" "}
        <b>elicitation, scoring, deterministic aggregation, then narrative</b>. Agent
        orchestration, RAG, domain-driven design.
      </>
    ),
  },
  {
    term: "LLM engineering",
    icon: "brain",
    body: (
      <>
        DSPy signatures with behavioural anchors so scores stop flickering. <b>LangGraph</b>,
        structured output, LLM-as-judge evaluation, distillation.
      </>
    ),
  },
  {
    term: "Vision & ML",
    icon: "eye",
    body: (
      <>
        Vision-language document pipelines, large-scale object detection, graph neural nets, LCD
        defect detection, and smart-manufacturing models deployed in the plant.{" "}
        <b>Gemini Vision, PyTorch</b>.
      </>
    ),
  },
  {
    term: "Optimisation & infra",
    icon: "gauge-high",
    body: (
      <>
        Quantisation, distillation, and an 8-GPU Kubernetes cluster for distributed training.{" "}
        <b>TensorRT, CUDA, OpenVINO</b>.
      </>
    ),
  },
  {
    term: "Security & safety",
    icon: "shield-halved",
    body: "I treat internal AI like an external product: full OWASP LLM Top 10, AST validation, ethics gating.",
  },
];

/**
 * What I do: the six areas of the work, each with its icon, under their own
 * heading. A section of the about page.
 *
 * @returns {React.ReactElement}
 */
const AreasOfWork = () => (
  <Block aria-labelledby="do-h" $gap="s">
    <Shell>
      <Beside>
        <div className="head">
          <h2 id="do-h">What I do</h2>
          <p>The layers I actually own.</p>
        </div>
        <Areas className="body" role="list">
          {DOMAINS.map((area) => (
            <Entry key={area.term}>
              <h3>
                <Icon name={area.icon} />
                {area.term}
              </h3>
              <p className="words">{area.body}</p>
            </Entry>
          ))}
        </Areas>
      </Beside>
    </Shell>
  </Block>
);

export default AreasOfWork;
