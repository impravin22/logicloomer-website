import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useTheme } from "styled-components";
import { DEFAULT_MODE, ThemeMode, readStoredMode, useThemeMode } from "./ThemeMode";
import { THEMES, THEME_KEY, dark, light } from "../components/Themes";

// The reader's choice of theme: dark unless they chose light, kept in local
// storage, shown on the document element, and handed to every styled
// component. A stored value is the reader's browser's to write, so it is read
// as hostile: only the two names are ever acted on.

const REDUCE = "(prefers-reduced-motion: reduce)";
const SWITCH = "Switch theme";

// What a component under the provider is given, written where a test can read
// it, and every mode it was ever drawn in.
const drawn = [];
const Probe = () => {
  const theme = useTheme();
  const { mode, toggle } = useThemeMode();
  drawn.push(theme.mode);
  return (
    <>
      <output data-testid="probe" data-mode={mode} data-theme-mode={theme.mode} data-paper={theme.paper} />
      {toggle ? (
        <button type="button" onClick={toggle}>
          {SWITCH}
        </button>
      ) : null}
    </>
  );
};

const probe = () => screen.getByTestId("probe").dataset;
const root = () => document.documentElement;
const onDocument = () => ({
  theme: root().getAttribute("data-theme"),
  scheme: root().style.getPropertyValue("color-scheme"),
});
const motionPreference = (reduce) =>
  jest.fn((query) => ({
    matches: reduce && query === REDUCE,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
const pressSwitch = () => userEvent.setup().click(screen.getByRole("button", { name: SWITCH }));

// What a test put in the document's head, taken out again after it.
const addedToHead = [];

const realMatchMedia = window.matchMedia;
const realStorage = Object.getOwnPropertyDescriptor(window, "localStorage");

// Local storage as a private window gives it: reaching for it throws.
const blockStorage = () =>
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("The operation is insecure.", "SecurityError");
    },
  });

beforeEach(() => {
  drawn.length = 0;
  window.localStorage.clear();
  root().removeAttribute("data-theme");
  root().removeAttribute("style");
  window.matchMedia = motionPreference(false);
  delete document.startViewTransition;
});

afterEach(() => {
  jest.restoreAllMocks();
  if (realStorage) Object.defineProperty(window, "localStorage", realStorage);
  else delete window.localStorage;
  window.matchMedia = realMatchMedia;
  delete document.startViewTransition;
  addedToHead.splice(0).forEach((element) => element.remove());
});

describe("The theme a visit starts in", () => {
  it("is dark when the reader has made no choice", () => {
    // Arrange
    const ui = (
      <ThemeMode>
        <Probe />
      </ThemeMode>
    );

    // Act
    render(ui);

    // Assert
    expect(DEFAULT_MODE).toBe("dark");
    expect(probe().mode).toBe("dark");
    expect(probe().paper).toBe(dark.paper);
    expect(onDocument()).toEqual({ theme: "dark", scheme: "dark" });
  });

  it("is light from the first frame when the reader chose light, with no dark frame before it", () => {
    // Arrange
    window.localStorage.setItem(THEME_KEY, "light");

    // Act
    render(
      <ThemeMode>
        <Probe />
      </ThemeMode>
    );

    // Assert
    expect(drawn).toEqual(["light"]);
    expect(probe().paper).toBe(light.paper);
    expect(onDocument()).toEqual({ theme: "light", scheme: "light" });
  });

  it.each([
    ["another case", "LIGHT"],
    ["a space before it", " light"],
    ["a line break after it", "light\n"],
    ["an inherited key", "constructor"],
    ["the prototype key", "__proto__"],
    ["a method name", "toString"],
    ["markup", '"><script>alert(1)</script>'],
    ["an object as text", '{"mode":"light"}'],
    ["a number", "1"],
    ["the word null", "null"],
    ["an empty value", ""],
    ["a very long value", "light".repeat(20000)],
  ])("is dark for a stored value that is not one of the two names: %s", (_, stored) => {
    // Arrange
    window.localStorage.setItem(THEME_KEY, stored);

    // Act
    render(
      <ThemeMode>
        <Probe />
      </ThemeMode>
    );

    // Assert: the stored text is acted on nowhere, and written nowhere
    expect(readStoredMode()).toBe("dark");
    expect(drawn).toEqual(["dark"]);
    expect(probe().paper).toBe(dark.paper);
    expect(onDocument()).toEqual({ theme: "dark", scheme: "dark" });
    expect(document.documentElement.outerHTML).not.toContain("<script>alert(1)</script>");
  });

  it("is dark, and the page still draws, when reaching for storage throws, as in a private window", () => {
    // Arrange
    blockStorage();

    // Act
    render(
      <ThemeMode>
        <Probe />
      </ThemeMode>
    );

    // Assert
    expect(readStoredMode()).toBe("dark");
    expect(probe().mode).toBe("dark");
    expect(onDocument()).toEqual({ theme: "dark", scheme: "dark" });
  });

  it("is dark when reading the stored value throws", () => {
    // Arrange
    jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Storage is not readable.");
    });

    // Act
    const mode = readStoredMode();

    // Assert
    expect(mode).toBe("dark");
  });
});

describe("Switching theme", () => {
  it("hands every styled component the other theme, shows it on the document, and remembers it", async () => {
    // Arrange
    render(
      <ThemeMode>
        <Probe />
      </ThemeMode>
    );

    // Act
    await pressSwitch();

    // Assert
    expect(probe().mode).toBe("light");
    expect(probe().themeMode).toBe("light");
    expect(probe().paper).toBe(THEMES.light.paper);
    expect(onDocument()).toEqual({ theme: "light", scheme: "light" });
    expect(window.localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("switches back to dark on the next press, and remembers that too", async () => {
    // Arrange
    render(
      <ThemeMode>
        <Probe />
      </ThemeMode>
    );

    // Act
    await pressSwitch();
    await pressSwitch();

    // Assert
    expect(probe().paper).toBe(dark.paper);
    expect(onDocument()).toEqual({ theme: "dark", scheme: "dark" });
    expect(window.localStorage.getItem(THEME_KEY)).toBe("dark");
  });

  it("gives the browser's own bar the page's ground, where the page names one", async () => {
    // Arrange
    const meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    meta.setAttribute("content", dark.paper);
    document.head.appendChild(meta);
    addedToHead.push(meta);
    render(
      <ThemeMode>
        <Probe />
      </ThemeMode>
    );

    // Act
    await pressSwitch();

    // Assert
    expect(meta).toHaveAttribute("content", light.paper);
  });

  it("still switches for this visit when the choice cannot be stored, and says so in the log", async () => {
    // Arrange
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    });
    render(
      <ThemeMode>
        <Probe />
      </ThemeMode>
    );

    // Act
    await pressSwitch();

    // Assert
    expect(probe().mode).toBe("light");
    expect(onDocument()).toEqual({ theme: "light", scheme: "light" });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/could not be stored/);
  });

  it("cross-fades through a view transition where the browser can do one", async () => {
    // Arrange
    const seen = {};
    document.startViewTransition = jest.fn((change) => {
      seen.before = { ...onDocument(), paper: probe().paper };
      change();
      seen.after = { ...onDocument(), paper: probe().paper };
      return {};
    });
    render(
      <ThemeMode>
        <Probe />
      </ThemeMode>
    );

    // Act
    await pressSwitch();

    // Assert: the old theme is still drawn when the transition starts, and the
    // new one is drawn, and on the document, before the change returns
    expect(document.startViewTransition).toHaveBeenCalledTimes(1);
    expect(seen.before).toEqual({ theme: "dark", scheme: "dark", paper: dark.paper });
    expect(seen.after).toEqual({ theme: "light", scheme: "light", paper: light.paper });
  });

  it("switches at once, with no transition, for a reader who asked for less motion", async () => {
    // Arrange
    window.matchMedia = motionPreference(true);
    document.startViewTransition = jest.fn();
    render(
      <ThemeMode>
        <Probe />
      </ThemeMode>
    );

    // Act
    await pressSwitch();

    // Assert
    expect(document.startViewTransition).not.toHaveBeenCalled();
    expect(probe().mode).toBe("light");
  });

  it("switches at once where the browser cannot say whether motion is wanted", async () => {
    // Arrange
    delete window.matchMedia;
    document.startViewTransition = jest.fn();
    render(
      <ThemeMode>
        <Probe />
      </ThemeMode>
    );

    // Act
    await pressSwitch();

    // Assert
    expect(document.startViewTransition).not.toHaveBeenCalled();
    expect(probe().mode).toBe("light");
  });

  it("switches at once where the browser has no view transitions", async () => {
    // Arrange
    render(
      <ThemeMode>
        <Probe />
      </ThemeMode>
    );

    // Act
    await pressSwitch();

    // Assert
    expect(document.startViewTransition).toBeUndefined();
    expect(probe().mode).toBe("light");
  });
});

describe("useThemeMode outside the provider", () => {
  it("answers dark, with nothing to switch", () => {
    // Arrange
    const Lone = () => {
      const { mode, toggle } = useThemeMode();
      return <output data-testid="lone" data-mode={mode} data-can-switch={String(toggle !== null)} />;
    };

    // Act
    render(<Lone />);

    // Assert
    expect(screen.getByTestId("lone").dataset).toEqual(expect.objectContaining({ mode: "dark", canSwitch: "false" }));
  });
});
