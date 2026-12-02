// The parts the lists of work share: the grid the cards sit in, the small
// pill button (a filter chip, a "show all"), and the row under a list that
// holds one.
import styled, { css } from "styled-components";
import { role } from "../_dossier";

// One across on a phone, two from a tablet up, and three on a wide screen
// where the list asks for it ($three). The gap is the same both ways.
export const CardGrid = styled.ul`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${(p) => p.theme.layout.gap};

  @media (min-width: ${(p) => p.theme.bp.grid2}) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  ${(p) =>
    p.$three &&
    css`
      @media (min-width: ${p.theme.bp.hero}) {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    `}
`;

// A filter chip, and any other small toggle: a pill tall enough to press.
// Pressed, it changes its fill and its text as well as its state, so colour
// is never the only sign.
export const Toggle = styled.button`
  ${role("small")}
  display: inline-flex;
  align-items: center;
  gap: ${(p) => p.theme.space.xs};
  min-height: ${(p) => p.theme.layout.control};
  padding-inline: ${(p) => p.theme.space.md};
  border: 1px solid ${(p) => p.theme.rim};
  border-radius: ${(p) => p.theme.pill};
  background: ${(p) => p.theme.paper};
  color: ${(p) => p.theme.ink};
  cursor: pointer;
  transition:
    background-color ${(p) => p.theme.dur.micro} ${(p) => p.theme.ease},
    border-color ${(p) => p.theme.dur.micro} ${(p) => p.theme.ease},
    color ${(p) => p.theme.dur.micro} ${(p) => p.theme.ease};

  &:hover {
    border-color: ${(p) => p.theme.accent};
  }
  &:active {
    transform: translateY(1px);
  }
  /* the ring follows the pill, and is there at once */
  &:focus-visible {
    border-radius: ${(p) => p.theme.pill};
  }
  &[aria-pressed="true"] {
    background: ${(p) => p.theme.ink};
    border-color: ${(p) => p.theme.ink};
    color: ${(p) => p.theme.paper};
  }
`;

// The row under a list that holds its "show all" button.
export const More = styled.div`
  margin-top: ${(p) => p.theme.space.xl};
`;
