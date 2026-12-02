import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import theme from "./Themes";
import Orchestrator, { STEP_MS } from "./Orchestrator";

// The orchestrator while it moves: a run is drawn one hop at a time on a
// clock, so a new request can arrive, or the page can be left, while a run
// is still in flight. What the sandbox shows once a run has settled (its
// requests, the failure switch, the trace) is tested with the lab page it
// lives on, in pages/Lab.test.js.

// Motion is left on here, so the real schedule of timers runs. Prefixed
// "mock" so jest's hoist guard allows it; the closure reads it at call time.
const mockMotion = { reduce: false };
jest.mock("framer-motion", () => {
  const actual = jest.requireActual("framer-motion");
  return { __esModule: true, ...actual, useReducedMotion: () => mockMotion.reduce };
});

// Long enough for the whole of any run: more hops than a route has.
const WHOLE_RUN_MS = STEP_MS * 7;
// Into the first hop of a run, and not past it.
const ONE_HOP_MS = STEP_MS + 40;

const draw = () =>
  render(
    <ThemeProvider theme={theme}>
      <Orchestrator />
    </ThemeProvider>
  );
const advance = (ms) => act(() => jest.advanceTimersByTime(ms));

describe("The orchestrator, mid-run", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it("drops the run in flight when a new request is picked, and draws only the new one", () => {
    // Arrange: the first request starts routing as the sandbox is drawn
    draw();
    advance(ONE_HOP_MS);

    // Act
    fireEvent.click(screen.getByRole("button", { name: /what is our q3 revenue/i }));
    advance(WHOLE_RUN_MS);

    // Assert
    expect(screen.getByText(/intent classified: analytics/i)).toBeInTheDocument();
    expect(screen.queryByText(/intent classified: retrieval/i)).toBeNull();
  });

  it("stops its clock when it is taken off the page, with no late update", () => {
    // Arrange
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = draw();
    advance(ONE_HOP_MS);

    // Act
    unmount();
    const afterwards = () => advance(WHOLE_RUN_MS);

    // Assert
    expect(afterwards).not.toThrow();
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
