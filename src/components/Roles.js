import React from "react";
import styled from "styled-components";
import { Block, Shell } from "./_dossier";
import { Entry } from "./AreasOfWork";
import { Beside } from "./ui/layout";

// The roles, newest first, as the about page lists them.
export const ROLES = [
  {
    title: "Forward Deployment Pod Lead",
    org: "ViewSonic, CEO Office",
    when: "Jul 2026 to now",
    body: (
      <>
        I lead the forward-deployed AI pod. We sit with marketing, supply chain, legal and the
        business units, find where the work actually stalls, and ship the fix into their day. The{" "}
        <b>auto issue solver, the one-login MCP gateway and the workflow-health read</b> on the
        Work page all come out of this pod.
      </>
    ),
  },
  {
    title: "Senior AI Systems Architect",
    org: "ViewSonic, CEO Office",
    when: "Mar 2022 to Jun 2026",
    body: (
      <>
        Sole architect of the enterprise AI platform (Rapid-OKR), plus the evaluation frameworks
        behind it: Doerr-style OKR criteria encoded into LLM-validated rubrics and an L1 to L5
        competency model. Earlier, a 2× distillation, the 8-GPU training cluster, and object
        detection across 500K images.
      </>
    ),
  },
  {
    title: "AI Software Developer",
    org: "Neurelli",
    when: "Aug 2020 to Mar 2022",
    body: "Smart manufacturing, from factory data to the production line. Boosted-tree models that help large manufacturers hold precision on their parts, deployed on the client's site; LCD-defect detection with a variational autoencoder, 85% accurate in production; licence-plate recognition at line speed on TensorRT and CUDA. Models trained on a Docker, Kubernetes and Kubeflow cluster.",
  },
  {
    title: "M.Sc. Electrical Engineering & Computer Science",
    org: "National Taipei University of Technology",
    when: "2018 to 2020",
    body: (
      <>
        Thesis: GPU-accelerated flood simulation with CUDA, a <b>15× speedup, published at IEEE</b>.
      </>
    ),
  },
];

// One column, so the roles are read in order.
const RoleList = styled.ul`
  list-style: none;
  display: grid;
  row-gap: ${(p) => p.theme.space.xl};
`;

/**
 * Where I have been: the four roles, newest first, under their own heading.
 * A section of the about page.
 *
 * @returns {React.ReactElement}
 */
const Roles = () => (
  <Block aria-labelledby="been-h" $gap="s">
    <Shell>
      <Beside>
        <div className="head">
          <h2 id="been-h">Where I’ve been</h2>
        </div>
        <RoleList className="body" role="list">
          {ROLES.map((item) => (
            <Entry key={item.title}>
              <h3>{item.title}</h3>
              <p className="facts">
                <span className="org">{item.org}</span>
                <span className="when">{item.when}</span>
              </p>
              <p className="words">{item.body}</p>
            </Entry>
          ))}
        </RoleList>
      </Beside>
    </Shell>
  </Block>
);

export default Roles;
