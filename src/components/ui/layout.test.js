import React from "react";
import { act, render, renderHook, screen } from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import { THEMES } from "../Themes";
import { Primary as SitePrimary } from "../_dossier";
import { Beside, Bone, Primary, useNarrow } from "./layout";

// The parts more than one page shares: a heading beside what it heads, a
// block that holds a place while content loads, the filled button, and a
// reading of whether the screen is a phone's.

const MODES = ["dark", "light"];
const withTheme = (ui, mode = "dark") => render(<ThemeProvider theme={THEMES[mode]}>{ui}</ThemeProvider>);
const inTheme = (mode) => ({ children }) => <ThemeProvider theme={THEMES[mode]}>{children}</ThemeProvider>;

// The colour a token paints, as the browser reports it, so a test compares
// two computed values and names no colour of its own.
const painted = (token) => {
  const probe = document.createElement("span");
  probe.style.backgroundColor = token;
  return probe.style.backgroundColor;
};

/**
 * Stands in for window.matchMedia: one list per query, whose `matches` the
 * test can flip and announce to its listeners.
 */
const mockMatchMedia = (initial) => {
  const lists = new Map();
  const matchMedia = jest.fn((query) => {
    if (!lists.has(query)) {
      const listeners = new Set();
      lists.set(query, {
        matches: initial,
        media: query,
        listeners,
        addEventListener: jest.fn((type, listener) => listeners.add(listener)),
        removeEventListener: jest.fn((type, listener) => listeners.delete(listener)),
      });
    }
    return lists.get(query);
  });
  const set = (query, matches) => {
    const list = lists.get(query);
    list.matches = matches;
    list.listeners.forEach((listener) => listener({ matches, media: query }));
  };
  return { matchMedia, lists, set };
};

describe("Bone", () => {
  it("fills its line by default: the full width, one line high", () => {
    // Arrange
    const testId = "bone";

    // Act
    withTheme(<Bone data-testid={testId} />);
    const bone = screen.getByTestId(testId);

    // Assert
    expect(bone.tagName).toBe("SPAN");
    expect(bone).toBeEmptyDOMElement();
    expect(bone).toHaveStyle({ display: "block", width: "100%", height: "1lh" });
  });

  it("takes the size it is given, so nothing moves when the content lands", () => {
    // Arrange
    const size = { $width: "62%", $height: "1.5rem" };

    // Act
    withTheme(<Bone data-testid="bone" {...size} />);

    // Assert
    expect(screen.getByTestId("bone")).toHaveStyle({ width: "62%", height: "1.5rem" });
  });

  it.each(MODES)("is painted with the %s theme's own block colour", (mode) => {
    // Arrange
    const token = THEMES[mode].surfaces.well.card;

    // Act
    withTheme(<Bone data-testid="bone" />, mode);

    // Assert
    expect(window.getComputedStyle(screen.getByTestId("bone")).backgroundColor).toBe(painted(token));
  });
});

describe("Primary", () => {
  it.each(MODES)("is a link filled with the %s theme's accent fill, its label in the colour set for that fill", (mode) => {
    // Arrange
    const palette = THEMES[mode];

    // Act
    withTheme(<Primary href="#work">See the work</Primary>, mode);
    const button = screen.getByRole("link", { name: "See the work" });
    const style = window.getComputedStyle(button);

    // Assert
    expect(button).toHaveAttribute("href", "#work");
    expect(style.backgroundColor).toBe(painted(palette.accentFill));
    expect(style.color).toBe(painted(palette.onPine));
    expect(style.boxShadow).toContain(palette.accentEdge);
  });

  it.each(MODES)("is as safe drawn bare from the shared primitives: the same fill, label and edge in the %s theme", (mode) => {
    // Arrange
    const palette = THEMES[mode];

    // Act
    withTheme(<SitePrimary href="#work">See the work</SitePrimary>, mode);
    const style = window.getComputedStyle(screen.getByRole("link", { name: "See the work" }));

    // Assert: never the accent as text or line work under a dark label
    expect(style.backgroundColor).toBe(painted(palette.accentFill));
    expect(style.color).toBe(painted(palette.onPine));
    expect(style.boxShadow).toContain(palette.accentEdge);
  });

  it("is one button under both of its names", () => {
    // Arrange
    const fromLayout = Primary;

    // Act
    const fromPrimitives = SitePrimary;

    // Assert
    expect(fromLayout).toBe(fromPrimitives);
  });

  it("can be drawn as a button, for an action that is not an address", () => {
    // Arrange
    const onClick = jest.fn();

    // Act
    withTheme(
      <Primary as="button" type="button" onClick={onClick}>
        Try again
      </Primary>
    );
    screen.getByRole("button", { name: "Try again" }).click();

    // Assert
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("Beside", () => {
  it("lays a heading and its body out as two parts of one grid", () => {
    // Arrange
    const heading = "What I do";

    // Act
    withTheme(
      <Beside data-testid="beside">
        <div className="head">
          <h2>{heading}</h2>
        </div>
        <div className="body">The layers I actually own.</div>
      </Beside>
    );
    const grid = screen.getByTestId("beside");

    // Assert
    expect(grid).toHaveStyle({ display: "grid" });
    expect(grid).toContainElement(screen.getByRole("heading", { level: 2, name: heading }));
    expect(grid).toContainElement(screen.getByText("The layers I actually own."));
    expect(screen.getByText("The layers I actually own.")).toHaveClass("body");
  });
});

describe("useNarrow", () => {
  const realMatchMedia = window.matchMedia;
  const query = `(min-width: ${THEMES.dark.bp.grid2})`;

  afterEach(() => {
    window.matchMedia = realMatchMedia;
  });

  it("is true on a screen narrower than the two-across breakpoint, and false on a wider one", () => {
    // Arrange
    const narrowScreen = mockMatchMedia(false);
    const wideScreen = mockMatchMedia(true);

    // Act
    window.matchMedia = narrowScreen.matchMedia;
    const { result: onPhone } = renderHook(() => useNarrow(), { wrapper: inTheme("dark") });
    window.matchMedia = wideScreen.matchMedia;
    const { result: onDesktop } = renderHook(() => useNarrow(), { wrapper: inTheme("light") });

    // Assert
    expect(narrowScreen.matchMedia).toHaveBeenCalledWith(query);
    expect(onPhone.current).toBe(true);
    expect(onDesktop.current).toBe(false);
  });

  it("follows the window as it is resized", () => {
    // Arrange
    const screenSize = mockMatchMedia(true);
    window.matchMedia = screenSize.matchMedia;
    const { result } = renderHook(() => useNarrow(), { wrapper: inTheme("dark") });

    // Act
    act(() => screenSize.set(query, false));
    const afterShrinking = result.current;
    act(() => screenSize.set(query, true));
    const afterWidening = result.current;

    // Assert
    expect(afterShrinking).toBe(true);
    expect(afterWidening).toBe(false);
  });

  it("stops listening when the component goes", () => {
    // Arrange
    const screenSize = mockMatchMedia(true);
    window.matchMedia = screenSize.matchMedia;
    const { unmount } = renderHook(() => useNarrow(), { wrapper: inTheme("dark") });
    const list = screenSize.lists.get(query);

    // Act
    unmount();

    // Assert
    expect(list.addEventListener).toHaveBeenCalledWith("change", expect.any(Function));
    expect(list.removeEventListener).toHaveBeenCalledWith("change", expect.any(Function));
    expect(list.listeners.size).toBe(0);
  });

  it("reads a wide screen where the browser cannot answer a media query", () => {
    // Arrange
    window.matchMedia = undefined;

    // Act
    const { result } = renderHook(() => useNarrow(), { wrapper: inTheme("dark") });

    // Assert
    expect(result.current).toBe(false);
  });
});
