import React from "react";
import styled from "styled-components";
import { PlateSurface, role } from "./_dossier";
import ErrorBoundary from "./ErrorBoundary";
import Orchestrator from "./Orchestrator";

const SandboxPlate = styled(PlateSurface)`
  padding: ${(p) => p.theme.space.md};

  @media (min-width: ${(p) => p.theme.bp.grid2}) {
    padding: ${(p) => p.theme.space.lg};
  }
`;

const Down = styled.p`
  ${role("lead")}
  max-width: 30ch;
  padding-block: ${(p) => p.theme.space["2xl"]};
`;

// Shown in the plate if the sandbox throws. The error itself goes to the log.
// It is a failure, so it is said at once: an alert, not a status.
const SandboxDown = () => (
  <Down role="alert">The sandbox could not start. The Work page shows the same systems.</Down>
);

/**
 * The plate the orchestrator sandbox runs on. If the sandbox throws, the
 * reader gets a written message in its place, never the error, and the page
 * around the plate is untouched. The lab page draws it under its heading.
 *
 * @param {{sandbox: React.ReactNode, className: ?string}} props `sandbox` is
 *     the live piece on the plate: the Orchestrator, unless a test passes its
 *     own. `className` lets the page place the plate.
 * @returns {React.ReactElement}
 */
const Sandbox = ({ sandbox = <Orchestrator />, className }) => (
  <SandboxPlate className={className} tone="field">
    <ErrorBoundary fallback={<SandboxDown />}>{sandbox}</ErrorBoundary>
  </SandboxPlate>
);

export default Sandbox;
