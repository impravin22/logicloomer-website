import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "styled-components";
import theme, { THEMES } from "../components/Themes";
import Sandbox from "../components/Sandbox";
import { siteHref } from "../components/site";
import { LAB_PATH, SITE_TITLE, pageTitle } from "../navigation/routes";
import { elementsIn, enclosing, parentOf } from "../domTestKit";
import {
  contrastOf,
  dashesIn,
  internalNamesIn,
  leftToTheBrowser,
  mockScrolling,
  probe,
  renderSite,
  styleOf,
} from "./pageTestKit";

// The lab: the orchestrator sandbox on a page of its own, with what it did on
// the home page (pick a request, watch it route, inject a failure) and what
// it does when it cannot start.

// The sandbox is drawn with less motion, so a run is whole at once and the
// tests need no timers. Prefixed "mock" so jest's hoist guard allows it.
const mockMotion = { reduce: true };
jest.mock("framer-motion", () => {
  const actual = jest.requireActual("framer-motion");
  return { __esModule: true, ...actual, useReducedMotion: () => mockMotion.reduce };
});

// The page takes no props, so the sandbox it draws is wrapped: when a test
// sets `mockSandbox.fail`, the orchestrator throws while it is drawn.
const mockSandbox = { fail: false };
jest.mock("../components/Orchestrator", () => {
  const actual = jest.requireActual("../components/Orchestrator");
  const { createElement } = jest.requireActual("react");
  const OrchestratorOrThrow = (props) => {
    if (mockSandbox.fail) throw new Error("ECONNREFUSED 10.0.0.12: the sandbox failed on purpose in this test.");
    return createElement(actual.default, props);
  };
  return { __esModule: true, ...actual, default: OrchestratorOrThrow };
});

const HEADING = "The orchestrator";
const INTRO = "Pick a request and watch it route through the system.";
const SANDBOX = /^Interactive agent orchestrator/;
const DOWN = "The sandbox could not start. The Work page shows the same systems.";
const AA_TEXT = 4.5;
const AA_LINE = 3;

const heading = () => screen.getByRole("heading", { level: 1 });
const home = () => screen.getByRole("link", { name: "Home" });
const sandbox = () => screen.getByRole("group", { name: SANDBOX });
const chip = (name) => within(sandbox()).getByRole("button", { name });
const graph = () => within(sandbox()).getByRole("group", { name: /^Routing graph/ });
const fieldOf = (palette) => ({ ...palette, ...palette.surfaces.field });

describe("The lab page", () => {
  let restoreScrolling;
  let consoleError;

  beforeEach(() => {
    restoreScrolling = mockScrolling(jest.fn);
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    document.title = SITE_TITLE;
    mockSandbox.fail = false;
  });

  afterEach(() => {
    consoleError.mockRestore();
    restoreScrolling();
  });

  describe("its head", () => {
    it("has one h1, The orchestrator, inside the one main landmark", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH] });

      // Act
      const headings = screen.getAllByRole("heading");
      const mains = screen.getAllByRole("main");

      // Assert
      expect(headings).toHaveLength(1);
      expect(headings[0].tagName).toBe("H1");
      expect(headings[0]).toHaveTextContent(HEADING);
      expect(mains).toHaveLength(1);
      expect(mains[0]).toHaveAttribute("id", "main");
      expect(mains[0]).toContainElement(headings[0]);
      expect(consoleError).not.toHaveBeenCalled();
    });

    it("names the page Lab in the tab", () => {
      // Arrange
      const expected = pageTitle("Lab");

      // Act
      renderSite({ entries: [LAB_PATH] });

      // Assert
      expect(expected).toBe("Lab | Pravy");
      expect(document.title).toBe(expected);
    });

    it("says what to do, in the sandbox's own words", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH] });

      // Act
      const intro = screen.getByText(INTRO);

      // Assert
      expect(intro.tagName).toBe("P");
    });
  });

  describe("the way home", () => {
    it("is a link to the home page, the first thing the Tab key reaches", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ entries: [LAB_PATH] });

      // Act
      await user.tab();

      // Assert
      expect(home()).toHaveFocus();
      expect(home()).toHaveAttribute("href", siteHref("/"));
      expect(home()).not.toHaveAttribute("target");
    });

    it("draws its arrow as decoration, so the link's name is its word alone", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH] });

      // Act
      const arrow = within(home()).getByRole("img", { hidden: true });

      // Assert
      expect(arrow).toHaveAttribute("data-icon", "arrow-left");
      expect(arrow).toHaveAttribute("aria-hidden", "true");
      expect(home()).toHaveAccessibleName("Home");
    });

    it("opens the home page without a page load", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ entries: [LAB_PATH] });

      // Act
      await user.click(home());

      // Assert
      expect(probe()).toMatchObject({ path: "/", hash: "", type: "PUSH" });
      expect(heading()).toHaveTextContent("Home page");
      expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
    });

    it.each([
      ["the meta key", { metaKey: true }],
      ["the control key", { ctrlKey: true }],
      ["the middle button", { button: 1 }],
    ])("leaves a click with %s to the browser", (what, init) => {
      // Arrange
      renderSite({ entries: [LAB_PATH] });

      // Act
      const left = leftToTheBrowser(home(), init);

      // Assert
      expect(left).toBe(true);
      expect(probe().path).toBe(LAB_PATH);
    });
  });

  describe("the sandbox", () => {
    it("is on the page, with its requests, its failure switch and its request box", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH] });

      // Act
      const requests = within(within(sandbox()).getByRole("group", { name: "Example requests" })).getAllByRole("button");

      // Assert
      expect(requests.map((request) => request.textContent)).toEqual([
        "Summarise a PDF",
        "Debug a stack trace",
        "What is our Q3 revenue?",
        "Book a flight",
      ]);
      expect(chip("inject failure")).toHaveAttribute("aria-pressed", "false");
      expect(within(sandbox()).getByRole("textbox", { name: "Type a request to route" })).toBeInTheDocument();
      expect(within(sandbox()).getByRole("button", { name: "Route" })).toBeInTheDocument();
    });

    it("draws every stage of the system in the graph", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH] });

      // Act
      const stages = ["Request", "Router", "Retriever", "Code-exec", "Analyst", "Validator", "Answer"];

      // Assert
      stages.forEach((stage) => expect(within(graph()).getByText(stage)).toBeInTheDocument());
    });

    it("routes the first request as soon as the page is drawn", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH] });

      // Act
      const pressed = chip("Summarise a PDF");

      // Assert
      expect(pressed).toHaveAttribute("aria-pressed", "true");
      expect(within(sandbox()).getByText(/intent classified: retrieval/)).toBeInTheDocument();
    });

    it("routes a picked request and writes its trace", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ entries: [LAB_PATH] });

      // Act
      await user.click(chip("What is our Q3 revenue?"));

      // Assert
      expect(chip("What is our Q3 revenue?")).toHaveAttribute("aria-pressed", "true");
      expect(chip("Summarise a PDF")).toHaveAttribute("aria-pressed", "false");
      expect(within(sandbox()).getByText(/intent classified: analytics/)).toBeInTheDocument();
      expect(within(sandbox()).getByText(/route: analyst, parameterised SQL/)).toBeInTheDocument();
    });

    it("re-routes through a fallback when a failure is injected", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ entries: [LAB_PATH] });

      // Act
      await user.click(chip("inject failure"));
      await user.click(chip("Debug a stack trace"));

      // Assert
      expect(chip("failure: on")).toHaveAttribute("aria-pressed", "true");
      expect(within(sandbox()).getByText(/code-exec: timeout injected/)).toBeInTheDocument();
      expect(within(sandbox()).getByText(/fallback to retriever/)).toBeInTheDocument();
      expect(within(sandbox()).getByText(/flagged degraded/)).toBeInTheDocument();
    });

    it("can be driven from the keyboard alone", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ entries: [LAB_PATH] });
      const box = within(sandbox()).getByRole("textbox", { name: "Type a request to route" });

      // Act
      box.focus();
      await user.keyboard("please debug this python error{Enter}");

      // Assert
      expect(within(sandbox()).getByText(/intent classified: code/)).toBeInTheDocument();
    });

    it.each([
      ["an image tag with a handler", "<img src=x onerror=alert(1)>"],
      ["a script tag", "<script>alert(1)</script>"],
      ["a template expression", "{{constructor.constructor('alert(1)')()}}"],
      ["a very long request", "debug ".repeat(4000)],
    ])("treats %s typed into the request box as text, and still routes it", async (what, hostile) => {
      // Arrange
      const alert = jest.spyOn(window, "alert").mockImplementation(() => {});
      renderSite({ entries: [LAB_PATH] });
      const box = within(sandbox()).getByRole("textbox", { name: "Type a request to route" });
      const imagesBefore = elementsIn(sandbox(), "img, script").length;

      // Act
      fireEvent.change(box, { target: { value: hostile } });
      fireEvent.submit(enclosing(box, "form"));

      // Assert
      expect(box).toHaveValue(hostile);
      expect(elementsIn(sandbox(), "img, script")).toHaveLength(imagesBefore);
      expect(within(sandbox()).getByText(/intent classified/)).toBeInTheDocument();
      expect(alert).not.toHaveBeenCalled();
      alert.mockRestore();
    });

    it("does nothing with an empty request", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH] });
      const box = within(sandbox()).getByRole("textbox", { name: "Type a request to route" });
      const before = sandbox().textContent;

      // Act
      fireEvent.change(box, { target: { value: "   " } });
      fireEvent.submit(enclosing(box, "form"));

      // Assert
      expect(sandbox().textContent).toBe(before);
    });
  });

  describe("when the sandbox cannot start", () => {
    it("keeps the page, and says in words that the sandbox could not start", () => {
      // Arrange
      mockSandbox.fail = true;

      // Act
      renderSite({ entries: [LAB_PATH] });

      // Assert
      expect(heading()).toHaveTextContent(HEADING);
      expect(home()).toBeInTheDocument();
      expect(screen.getByRole("alert")).toHaveTextContent(DOWN);
      expect(screen.queryByRole("status")).toBeNull();
      expect(screen.queryByRole("group", { name: SANDBOX })).toBeNull();
    });

    it("never shows the error, and logs it for the developer", () => {
      // Arrange
      mockSandbox.fail = true;

      // Act
      renderSite({ entries: [LAB_PATH] });
      const main = screen.getByRole("main");

      // Assert
      expect(main).not.toHaveTextContent(/ECONNREFUSED|10\.0\.0\.12|on purpose/);
      expect(consoleError).toHaveBeenCalledWith("A section failed to render", expect.any(Error), expect.anything());
    });

    it("still names the page and leaves the way home working", async () => {
      // Arrange
      const user = userEvent.setup();
      mockSandbox.fail = true;
      renderSite({ entries: [LAB_PATH] });

      // Act
      await user.click(home());

      // Assert
      expect(probe()).toMatchObject({ path: "/", type: "PUSH" });
    });
  });

  describe("focus", () => {
    it("moves to the heading when the reader arrives by a link", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ opens: LAB_PATH });

      // Act
      await user.click(screen.getByRole("button", { name: "Open the page" }));

      // Assert
      expect(probe()).toMatchObject({ path: LAB_PATH, type: "PUSH" });
      expect(heading()).toHaveFocus();
      expect(heading()).toHaveAttribute("tabindex", "-1");
    });

    it("stays where it is when the site first loads on this page", () => {
      // Arrange
      const entries = [LAB_PATH];

      // Act
      renderSite({ entries });

      // Assert
      expect(probe().type).toBe("POP");
      expect(heading()).not.toHaveFocus();
    });

    it("is not taken by the heading when the reader comes back to this page through history", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ entries: [LAB_PATH] });
      await user.click(home());

      // Act
      await user.click(screen.getByRole("button", { name: "Browser back" }));

      // Assert
      expect(probe()).toMatchObject({ path: LAB_PATH, type: "POP" });
      expect(heading()).not.toHaveFocus();
    });
  });

  describe("what it never shows", () => {
    it("holds no internal name and no dash the site does not write, in its words or its attributes", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH] });

      // Act
      const main = screen.getByRole("main");

      // Assert
      expect(internalNamesIn(main)).toEqual([]);
      expect(dashesIn(main)).toEqual([]);
    });
  });

  describe.each(Object.keys(THEMES))("in the %s theme", (name) => {
    const palette = THEMES[name];
    const field = fieldOf(palette);

    it("draws the sandbox on that theme's field", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH], theme: palette });

      // Act
      const plate = parentOf(sandbox());

      // Assert
      expect(styleOf(plate)).toMatchObject({ background: field.paper, color: field.ink });
    });

    it("sets a pressed request in dark type on the accent fill, inside an edge that shows on the ground", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH], theme: palette });

      // Act
      const pressed = styleOf(chip("Summarise a PDF"));

      // Assert
      expect(pressed).toMatchObject({ color: field.onPine, background: field.pine, border: `1px solid ${palette.accentEdge}` });
      expect(contrastOf(field.onPine, field.pine)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrastOf(palette.accentEdge, field.paper)).toBeGreaterThanOrEqual(AA_LINE);
    });

    it("sets a request at rest in the type colour on a node's fill, inside the control edge", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH], theme: palette });

      // Act
      const resting = chip("Book a flight");

      // Assert
      expect(styleOf(resting)).toMatchObject({ color: field.ink, background: field.card, border: `1px solid ${field.hair}` });
      expect(styleOf(resting, ":hover")["border-color"]).toBe(palette.accentEdge);
      expect(contrastOf(field.ink, field.card)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrastOf(field.hair, field.paper)).toBeGreaterThanOrEqual(AA_LINE);
    });

    it("gives the failure switch the same two states as a request", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ entries: [LAB_PATH], theme: palette });
      const off = styleOf(chip("inject failure"));

      // Act
      await user.click(chip("inject failure"));
      const on = styleOf(chip("failure: on"));

      // Assert
      expect(off).toMatchObject({ color: field.stone, background: field.paper, border: `1px solid ${field.hair}` });
      expect(on).toMatchObject({ color: field.onPine, background: field.pine, border: `1px solid ${palette.accentEdge}` });
      expect(contrastOf(field.stone, field.paper)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    it("sets the Route button in dark type on the accent fill, with an edge of its own", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH], theme: palette });

      // Act
      const form = enclosing(within(sandbox()).getByRole("button", { name: "Route" }), "form");
      const button = styleOf(form, " button");

      // Assert
      expect(button).toMatchObject({ color: field.onPine, background: field.pine });
      expect(button["box-shadow"]).toBe(`inset 0 0 0 1px ${palette.accentEdge}`);
      expect(styleOf(form, " button:hover").background).toBe(field.pineDeep);
      expect(contrastOf(field.onPine, field.pineDeep)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    it("sets the request box in the type colour, inside the control edge", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH], theme: palette });

      // Act
      const form = enclosing(within(sandbox()).getByRole("textbox"), "form");
      const input = styleOf(form, " input");

      // Assert
      expect(input).toMatchObject({ color: field.ink, background: field.paper, border: `1px solid ${field.hair}` });
      expect(styleOf(form, " input::placeholder").color).toBe(field.stone2);
      expect(contrastOf(field.stone2, field.paper)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    it("draws the route a request takes in a line that shows on the ground", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH], theme: palette });

      // Act
      const drawn = graph();

      // Assert
      expect(styleOf(drawn, " .edge").stroke).toBe(field.hair);
      expect(styleOf(drawn, " .edge.on").stroke).toBe(palette.accentEdge);
      expect(styleOf(drawn, " .node rect")).toMatchObject({ fill: field.card, stroke: field.hair });
      expect(styleOf(drawn, " .node.on rect").stroke).toBe(palette.accentEdge);
      expect(styleOf(drawn, " .packet").fill).toBe(palette.accentEdge);
      expect(contrastOf(palette.accentEdge, field.paper)).toBeGreaterThanOrEqual(AA_LINE);
    });

    it("fills the answer with the accent and names it in dark type", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH], theme: palette });

      // Act
      const drawn = graph();

      // Assert
      expect(styleOf(drawn, " .node text").fill).toBe(field.ink);
      expect(styleOf(drawn, " .node.answer.on rect").fill).toBe(field.pine);
      expect(styleOf(drawn, " .node.answer.on text").fill).toBe(field.onPine);
    });

    it("numbers the trace in an accent that reads as text on the ground", () => {
      // Arrange
      renderSite({ entries: [LAB_PATH], theme: palette });

      // Act
      const trace = parentOf(within(sandbox()).getByText(/intent classified/));

      // Assert
      expect(styleOf(trace).color).toBe(field.stone);
      expect(styleOf(trace, " .line b").color).toBe(palette.accent);
      expect(contrastOf(palette.accent, field.paper)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrastOf(field.stone, field.paper)).toBeGreaterThanOrEqual(AA_TEXT);
    });
  });
});

describe("The sandbox's plate", () => {
  const SECRET = "ECONNREFUSED 10.0.0.12";
  const Thrower = () => {
    throw new Error(SECRET);
  };
  let consoleError;

  beforeEach(() => {
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    mockSandbox.fail = false;
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it("draws the orchestrator when it is given nothing else", () => {
    // Arrange
    const plate = (
      <ThemeProvider theme={theme}>
        <Sandbox />
      </ThemeProvider>
    );

    // Act
    render(plate);

    // Assert
    expect(screen.getByRole("group", { name: SANDBOX })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("draws the piece it is given in the orchestrator's place", () => {
    // Arrange
    const plate = (
      <ThemeProvider theme={theme}>
        <Sandbox sandbox={<p>A stand-in piece</p>} />
      </ThemeProvider>
    );

    // Act
    render(plate);

    // Assert
    expect(screen.getByText("A stand-in piece")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: SANDBOX })).toBeNull();
  });

  it("says in words that the sandbox could not start when its piece throws, and keeps what is beside it", () => {
    // Arrange
    const page = (
      <ThemeProvider theme={theme}>
        <p>Beside the plate</p>
        <Sandbox sandbox={<Thrower />} />
      </ThemeProvider>
    );

    // Act
    render(page);

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent(DOWN);
    expect(screen.getByText("Beside the plate")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(SECRET);
    expect(consoleError).toHaveBeenCalledWith("A section failed to render", expect.any(Error), expect.anything());
  });

  it("takes the class it is given, so a page can place it", () => {
    // Arrange
    const plate = (
      <ThemeProvider theme={theme}>
        <Sandbox className="plate" sandbox={<p>A stand-in piece</p>} />
      </ThemeProvider>
    );

    // Act
    render(plate);

    // Assert
    expect(parentOf(screen.getByText("A stand-in piece"))).toHaveClass("plate");
  });
});
