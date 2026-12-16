// The parts more than one page shares: a heading beside what it heads, a
// block that holds a place while content loads, the filled button, and a
// reading of whether the screen is a phone's.
import { useEffect, useState } from "react";
import styled, { keyframes, useTheme } from "styled-components";
import { Grid, Primary, role } from "../_dossier";

const breathe = keyframes`
  from { opacity: 1; }
  to { opacity: 0.45; }
`;

// A block that holds the place of content still on its way. It takes the
// size it is given ($width, $height), so nothing moves when the content
// lands. It is empty: say that the page is loading in words beside it.
export const Bone = styled.span`
  display: block;
  width: ${(p) => p.$width || "100%"};
  height: ${(p) => p.$height || "1lh"};
  border-radius: ${(p) => p.theme.radius};
  background: ${(p) => p.theme.surfaces.well.card};
  animation: ${breathe} ${(p) => p.theme.dur.long} ${(p) => p.theme.ease} infinite alternate;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

// A heading beside what it heads, from the stage up; one column below it.
// Children take the class "head" or "body".
export const Beside = styled(Grid)`
  row-gap: ${(p) => p.theme.space.xl};

  > .head,
  > .body {
    grid-column: 1 / -1;
    min-width: 0;
  }
  > .head h2 {
    ${role("section")}
  }
  > .head p {
    ${role("lead")}
    color: ${(p) => p.theme.stone};
    margin-top: ${(p) => p.theme.space.md};
    max-width: 30ch;
  }
  .statement {
    ${role("statement")}
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: ${(p) => p.theme.space.sm} ${(p) => p.theme.space.lg};
    margin-top: ${(p) => p.theme.space.lg};
  }
  .row .note {
    ${role("small")}
    color: ${(p) => p.theme.stone2};
    max-width: 36ch;
  }
  .row .reach {
    display: inline-flex;
    align-items: center;
    min-height: ${(p) => p.theme.layout.control};
  }
  .address {
    color: ${(p) => p.theme.stone};
  }

  @media (min-width: ${(p) => p.theme.bp.stage}) {
    > .head {
      grid-column: 1 / span 4;
    }
    > .body {
      grid-column: 5 / -1;
    }
  }
`;

// The page's filled button: the shared primitive, themed where it is made
// (see _dossier.js), under the name the pages import it by.
export { Primary };

const listFor = (query) =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(query) : null;

/**
 * Whether the screen is narrower than the two-across breakpoint: a phone.
 * Follows the window as it is resized. Where the browser cannot answer a
 * media query, the screen is read as wide.
 *
 * @returns {boolean}
 */
export const useNarrow = () => {
  const theme = useTheme();
  const query = `(min-width: ${theme.bp.grid2})`;
  const [narrow, setNarrow] = useState(() => {
    const list = listFor(query);
    return list ? !list.matches : false;
  });

  useEffect(() => {
    const list = listFor(query);
    if (!list) return undefined;
    const update = () => setNarrow(!list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);

  return narrow;
};
