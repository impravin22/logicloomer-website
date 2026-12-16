import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "styled-components";
import { THEMES } from "../Themes";
import ProjectCard from "./ProjectCard";
import { PROJECTS, bySlug, categoryOf, inCategory } from "./projects";
import { PLATES } from "../plates/specs";
import { BASENAME, transitionName, workPath } from "../../navigation/routes";
import { elementsIn, parentOf, partNamed, transitionNamesIn } from "../../domTestKit";
import { TEXT_SCOPE, loadInternalNames, nameRulesFrom } from "../../site/internalNames";

// One project as one card: a single link, stretched over the card, that
// opens the project's page. Its chart and title take the names they share
// with that page only while the card is opening.

// The way to another page is replaced by a stand-in a test can read; the
// click handling beside it is the real one. Prefixed "mock" for jest's hoist
// guard.
const mockOpen = jest.fn();
jest.mock("../../navigation/viewTransition", () => {
  const actual = jest.requireActual("../../navigation/viewTransition");
  return { __esModule: true, ...actual, useSiteNavigation: () => ({ open: mockOpen, back: () => {} }) };
});

const STACK_ON_CARD = 4;
const MODES = ["dark", "light"];
// What must never be drawn: the internal names, read from the private list
// that is kept out of git (see site/internalNames.js). With no such list,
// loading throws and this suite fails.
const INTERNAL_NAMES = loadInternalNames().filter((rule) => rule.scope === TEXT_SCOPE);
// Made-up names, for the test that proves the scan would catch a real one.
const MADE_UP_NAMES = nameRulesFrom([
  { name: "ORB", pattern: "\\borb\\b", flags: "gi" },
  { name: "Q-BOT or QBOT", pattern: "\\bq[-_ ]?bot", flags: "gi" },
  { name: "Acmeworks", pattern: "acmeworks", flags: "gi" },
]);
// Attributes that hold no words: generated class names and drawing data.
const WORDLESS_ATTRIBUTES = ["class", "d", "viewBox", "style"];

// An address that runs script, put together here so no line of this file is one.
const SCRIPT_ADDRESS = ["javascript", "alert(1)"].join(":");

const GATEWAY = bySlug("mcp-gateway");
const SALES = bySlug("ai-sales");
const BLEND = bySlug("blend");

const draw = (ui, mode = "dark") =>
  render(
    <MemoryRouter>
      <ThemeProvider theme={THEMES[mode]}>
        <ul>{ui}</ul>
      </ThemeProvider>
    </MemoryRouter>
  );

const cardLink = (project) => screen.getByRole("link", { name: project.title });
// The cards themselves: a card's stack is a list too, and its items are not cards.
const cards = () =>
  screen.getAllByRole("listitem").filter((item) => parentOf(item).getAttribute("aria-label") !== "Stack");
const theCard = () => cards()[0];

/**
 * Clicks a link and says whether the page left the click to the browser.
 * jsdom cannot follow a link, so once the page has had its say the click is
 * stopped here.
 *
 * @param {HTMLElement} link The link to click.
 * @param {object=} init The click: a modifier key or a button.
 * @returns {boolean} True when the browser would have followed the link itself.
 */
const clickAndWatch = (link, init) => {
  const seen = [];
  const watch = (event) => {
    seen.push(!event.defaultPrevented);
    event.preventDefault();
  };
  document.addEventListener("click", watch);
  fireEvent.click(link, init);
  document.removeEventListener("click", watch);
  return seen[0];
};
// The names an element and everything in it carry for a change of page.
const namesIn = transitionNamesIn;
// Every word a card puts in the page: its text, and each attribute that can hold words.
const wordsOf = (root) =>
  [root, ...elementsIn(root)]
    .flatMap((node) => [...node.attributes])
    .filter((attribute) => !WORDLESS_ATTRIBUTES.includes(attribute.name))
    .map((attribute) => attribute.value)
    .concat(root.textContent);

describe("A project card's link", () => {
  it("is the card's only link, named by the project's title", () => {
    // Arrange
    const project = GATEWAY;

    // Act
    draw(<ProjectCard project={project} place="selected" />);
    const card = theCard();

    // Assert
    expect(within(card).getAllByRole("link")).toHaveLength(1);
    expect(within(card).getByRole("link")).toHaveAccessibleName(project.title);
    expect(within(card).queryByRole("button")).not.toBeInTheDocument();
  });

  it("goes to the project's page under the folder the site is served from, in the same tab", () => {
    // Arrange
    const project = GATEWAY;

    // Act
    draw(<ProjectCard project={project} place="selected" />);

    // Assert: a real address, so a new tab and a page with no script both work
    expect(cardLink(project)).toHaveAttribute("href", `${BASENAME}${workPath(project.slug)}`);
    expect(cardLink(project)).toHaveAttribute("href", "/logicloomer-website/work/mcp-gateway/");
    expect(cardLink(project)).not.toHaveAttribute("target");
  });

  it("sits in a heading, level three unless the page asks for another", () => {
    // Arrange
    const ui = (
      <>
        <ProjectCard project={GATEWAY} place="selected" />
        <ProjectCard project={SALES} place="hero" heading="h2" />
      </>
    );

    // Act
    draw(ui);

    // Assert
    expect(screen.getByRole("heading", { level: 3, name: GATEWAY.title })).toContainElement(cardLink(GATEWAY));
    expect(screen.getByRole("heading", { level: 2, name: SALES.title })).toContainElement(cardLink(SALES));
  });

  it("takes an id from where the card sits, so the same project drawn twice has two ids", () => {
    // Arrange
    const ui = (
      <>
        <ProjectCard project={GATEWAY} place="selected" />
        <ProjectCard project={GATEWAY} place="all" />
      </>
    );

    // Act
    draw(ui);
    const ids = screen.getAllByRole("link", { name: GATEWAY.title }).map((link) => link.id);

    // Assert
    expect(ids).toEqual(["card-selected-mcp-gateway", "card-all-mcp-gateway"]);
  });
});

describe("Opening a project card", () => {
  it("opens the project's page with a morph, and says which link to return to", () => {
    // Arrange
    draw(<ProjectCard project={GATEWAY} place="selected" />);
    const link = cardLink(GATEWAY);

    // Act
    const leftToTheBrowser = clickAndWatch(link);

    // Assert
    expect(leftToTheBrowser).toBe(false);
    expect(mockOpen).toHaveBeenCalledTimes(1);
    expect(mockOpen).toHaveBeenCalledWith(workPath(GATEWAY.slug), { morph: true, focusId: link.id });
  });

  it("opens from the keyboard with Enter on the focused link", async () => {
    // Arrange
    const user = userEvent.setup();
    draw(<ProjectCard project={GATEWAY} place="selected" />);

    // Act
    await user.tab();
    await user.keyboard("{Enter}");

    // Assert: one tab stop, and Enter follows it
    expect(cardLink(GATEWAY)).toHaveFocus();
    expect(mockOpen).toHaveBeenCalledWith(workPath(GATEWAY.slug), { morph: true, focusId: "card-selected-mcp-gateway" });
  });

  it.each([
    ["the control key", { ctrlKey: true }],
    ["the command key", { metaKey: true }],
    ["the shift key", { shiftKey: true }],
    ["the alt key", { altKey: true }],
    ["the middle button", { button: 1 }],
  ])("leaves a click with %s to the browser, which opens the address itself", (what, click) => {
    // Arrange
    draw(<ProjectCard project={GATEWAY} place="selected" />);
    const card = theCard();

    // Act
    const leftToTheBrowser = clickAndWatch(cardLink(GATEWAY), click);

    // Assert
    expect(leftToTheBrowser).toBe(true);
    expect(mockOpen).not.toHaveBeenCalled();
    expect(namesIn(card)).toEqual([]);
  });

  it("names its chart and its title for the change of page while it opens, and at no other time", async () => {
    // Arrange
    const whileOpening = [];
    draw(<ProjectCard project={GATEWAY} place="selected" />);
    const card = theCard();
    mockOpen.mockImplementation(() => whileOpening.push(namesIn(card)));
    const atRest = namesIn(card);

    // Act
    fireEvent.click(cardLink(GATEWAY));

    // Assert
    expect(atRest).toEqual([]);
    expect(whileOpening).toEqual([[transitionName("plate", GATEWAY.slug), transitionName("title", GATEWAY.slug)]]);
    await waitFor(() => expect(namesIn(card)).toEqual([]));
  });

  it("names the chart's own box and the title's own words, the two parts the project's page shares", () => {
    // Arrange
    const named = {};
    draw(<ProjectCard project={GATEWAY} place="selected" />);
    const card = theCard();
    mockOpen.mockImplementation(() => {
      named.plate = partNamed(card, transitionName("plate", GATEWAY.slug));
      named.title = partNamed(card, transitionName("title", GATEWAY.slug));
    });

    // Act
    fireEvent.click(cardLink(GATEWAY));

    // Assert
    expect(named.plate).toContainElement(within(card).getByRole("img", { name: PLATES[GATEWAY.plate].label }));
    expect(named.title).toHaveTextContent(GATEWAY.title);
    expect(cardLink(GATEWAY)).toContainElement(named.title);
  });

  it("names only the card that was clicked when the page draws the same project twice", () => {
    // Arrange: a doubled name would stop the whole change of page
    const whileOpening = [];
    draw(
      <>
        <ProjectCard project={GATEWAY} place="selected" />
        <ProjectCard project={GATEWAY} place="all" />
      </>
    );
    const [first, second] = cards();
    mockOpen.mockImplementation(() => whileOpening.push({ first: namesIn(first), second: namesIn(second) }));

    // Act
    fireEvent.click(within(second).getByRole("link"));

    // Assert
    expect(whileOpening).toHaveLength(1);
    expect(whileOpening[0].first).toEqual([]);
    expect(whileOpening[0].second).toHaveLength(2);
    expect(new Set(whileOpening[0].second).size).toBe(2);
  });

  it("opens plainly where the page asks for no morph, and names no part for the change of page", () => {
    // Arrange
    const whileOpening = [];
    draw(<ProjectCard project={GATEWAY} place="next" morph={false} />);
    const card = theCard();
    const link = cardLink(GATEWAY);
    mockOpen.mockImplementation(() => whileOpening.push(namesIn(card)));

    // Act
    const leftToTheBrowser = clickAndWatch(link);

    // Assert
    expect(leftToTheBrowser).toBe(false);
    expect(mockOpen).toHaveBeenCalledTimes(1);
    expect(mockOpen).toHaveBeenCalledWith(workPath(GATEWAY.slug), { morph: false, focusId: "card-next-mcp-gateway" });
    expect(whileOpening).toEqual([[]]);
    expect(namesIn(card)).toEqual([]);
    expect(link).toHaveAttribute("href", `${BASENAME}${workPath(GATEWAY.slug)}`);
  });

  it("takes the names off again when the page could not be opened", async () => {
    // Arrange
    draw(<ProjectCard project={GATEWAY} place="selected" />);
    const card = theCard();
    const refusal = new TypeError("Refused on purpose in this test.");
    mockOpen.mockImplementation(() => {
      throw refusal;
    });
    const thrown = [];
    const onError = (event) => {
      thrown.push(event.error);
      event.preventDefault();
    };
    window.addEventListener("error", onError);

    // Act
    fireEvent.click(cardLink(GATEWAY));
    window.removeEventListener("error", onError);

    // Assert: the failure is not swallowed, and no name is left behind
    expect(thrown.length).toBeGreaterThan(0);
    thrown.forEach((error) => expect(error).toBe(refusal));
    await waitFor(() => expect(namesIn(card)).toEqual([]));
  });
});

describe("What a project card shows", () => {
  it("shows the project's domain with its icon as decoration, and its year", () => {
    // Arrange
    const project = GATEWAY;
    const domain = categoryOf(project.category);

    // Act
    draw(<ProjectCard project={project} place="selected" />);
    const card = theCard();
    const label = within(card).getByText(domain.label);

    // Assert
    expect(within(card).getByText(project.year)).toBeInTheDocument();
    expect(within(label).getByRole("img", { hidden: true })).toHaveAttribute("aria-hidden", "true");
    expect(within(label).getByRole("img", { hidden: true })).toHaveAttribute("data-icon", domain.icon);
  });

  it("shows the one-line use case", () => {
    // Arrange
    const project = GATEWAY;

    // Act
    draw(<ProjectCard project={project} place="selected" />);

    // Assert
    expect(screen.getByText(project.useCase)).toBeInTheDocument();
  });

  it("shows the project's one figure where it has one", () => {
    // Arrange
    const project = GATEWAY;

    // Act
    draw(<ProjectCard project={project} place="selected" />);

    // Assert
    expect(project.figure).toBe("25 tools live");
    expect(screen.getByText("25 tools live")).toBeInTheDocument();
  });

  it("shows no figure, and no place held for one, where the project has none", () => {
    // Arrange
    const project = SALES;
    const everyFigure = PROJECTS.map((each) => each.figure).filter(Boolean);

    // Act
    draw(<ProjectCard project={project} place="selected" />);
    const card = theCard();

    // Assert
    expect(project.figure).toBeUndefined();
    expect(elementsIn(card, ".figure")).toEqual([]);
    everyFigure.forEach((figure) => expect(within(card).queryByText(figure)).not.toBeInTheDocument());
  });

  it("shows the first four of a longer stack, each by name", () => {
    // Arrange
    const project = GATEWAY;

    // Act
    draw(<ProjectCard project={project} place="selected" />);
    const stack = within(screen.getByRole("list", { name: "Stack" })).getAllByRole("listitem");

    // Assert
    expect(project.stack.length).toBeGreaterThan(STACK_ON_CARD);
    expect(stack.map((item) => item.textContent)).toEqual(project.stack.slice(0, STACK_ON_CARD));
  });

  it("never shows more than four of a stack, on any project's card", () => {
    // Arrange
    const projects = PROJECTS;

    // Act
    draw(projects.map((project) => <ProjectCard key={project.slug} project={project} place="all" />));
    const counts = screen.getAllByRole("list", { name: "Stack" }).map((list) => within(list).getAllByRole("listitem").length);

    // Assert
    expect(counts.length).toBeGreaterThan(0);
    expect(Math.max(...counts)).toBeLessThanOrEqual(STACK_ON_CARD);
  });

  it("draws the project's chart, named by the chart's label", () => {
    // Arrange
    const project = GATEWAY;

    // Act
    draw(<ProjectCard project={project} place="selected" />);

    // Assert
    expect(screen.getByRole("img", { name: PLATES[project.plate].label })).toBeInTheDocument();
  });

  it("is a card of words alone where the project has no chart", () => {
    // Arrange
    const project = BLEND;

    // Act
    draw(<ProjectCard project={project} place="venture" />);

    // Assert
    expect(project.plate).toBeUndefined();
    expect(cardLink(project)).toHaveAttribute("href", `${BASENAME}${workPath(project.slug)}`);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("still opens, with no chart, when the chart it names has not been drawn", () => {
    // Arrange
    const project = { ...GATEWAY, plate: "no-such-chart" };

    // Act
    draw(<ProjectCard project={project} place="selected" />);
    fireEvent.click(cardLink(project));

    // Assert
    expect(PLATES["no-such-chart"]).toBeUndefined();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(mockOpen).toHaveBeenCalledWith(workPath(project.slug), { morph: true, focusId: "card-selected-mcp-gateway" });
  });

  it("draws a project that has only the fields every project has", () => {
    // Arrange
    const project = { slug: "bare", title: "Bare Project", category: "data", useCase: "One line about the work.", stack: [] };

    // Act
    draw(<ProjectCard project={project} place="all" />);
    const card = theCard();

    // Assert
    expect(cardLink(project)).toHaveAttribute("href", `${BASENAME}/work/bare/`);
    expect(within(card).getByText("One line about the work.")).toBeInTheDocument();
    expect(within(card).getByText(categoryOf("data").label)).toBeInTheDocument();
    expect(within(card).queryByRole("list", { name: "Stack" })).not.toBeInTheDocument();
    expect(within(card).queryByRole("img")).not.toBeInTheDocument();
  });

  it.each(MODES)("draws the same card in the %s theme", (mode) => {
    // Arrange
    const project = GATEWAY;

    // Act
    draw(<ProjectCard project={project} place="selected" />, mode);

    // Assert
    expect(cardLink(project)).toHaveAttribute("href", `${BASENAME}${workPath(project.slug)}`);
    expect(screen.getByText(project.useCase)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: PLATES[project.plate].label })).toBeInTheDocument();
  });
});

describe("A project card and hostile data", () => {
  let alertSpy;

  beforeEach(() => {
    alertSpy = jest.spyOn(window, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it("draws markup in a project's words as the characters it is", () => {
    // Arrange
    const project = {
      slug: "hostile",
      title: "<img src=x onerror=alert(1)>",
      category: "agents",
      year: "<script>alert(2)</script>",
      useCase: "<script>alert(3)</script>",
      figure: '"><svg onload=alert(4)>',
      stack: ["<b>bold</b>"],
    };

    // Act
    draw(<ProjectCard project={project} place="all" />);

    // Assert
    expect(screen.getByRole("link", { name: project.title })).toBeInTheDocument();
    expect(screen.getByText(project.useCase)).toBeInTheDocument();
    expect(screen.getByText(project.figure)).toBeInTheDocument();
    expect(screen.getByText("<b>bold</b>")).toBeInTheDocument();
    expect(document.images).toHaveLength(0);
    expect(elementsIn(document.body, "script, b, [onerror], [onload]")).toEqual([]);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it.each([
    ["a script address", SCRIPT_ADDRESS],
    ["a path that climbs out of the site", "../../elsewhere"],
    ["another site", "//elsewhere.example/work"],
    ["markup", '"><img src=x onerror=alert(1)>'],
    ["nothing", ""],
    ["a value that is not text", { toString: () => "mcp-gateway" }],
  ])("draws no card, and so no link, for a project whose slug is %s", (what, slug) => {
    // Arrange
    const project = { ...GATEWAY, slug };

    // Act
    draw(<ProjectCard project={project} place="all" />);

    // Assert
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(elementsIn(document.body, "li")).toEqual([]);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("draws the card of a project filed under a domain the page does not have, with no domain", () => {
    // Arrange
    const project = { ...GATEWAY, category: "__proto__" };

    // Act
    draw(<ProjectCard project={project} place="all" />);

    // Assert
    expect(cardLink(project)).toBeInTheDocument();
    expect(screen.queryByText(categoryOf(GATEWAY.category).label)).not.toBeInTheDocument();
    expect(screen.getByText(project.year)).toBeInTheDocument();
  });
});

describe("The owner's wording", () => {
  it("puts no internal name in any card's text or attributes", () => {
    // Arrange
    const projects = PROJECTS;

    // Act
    const view = draw(projects.map((project) => <ProjectCard key={project.slug} project={project} place="all" />));
    const words = wordsOf(view.container);
    const found = INTERNAL_NAMES.flatMap((name) => words.filter((text) => name.test(text)));

    // Assert
    expect(screen.getAllByRole("link")).toHaveLength(projects.length);
    expect(screen.getByRole("heading", { level: 3, name: "Marketing Operations" })).toBeInTheDocument();
    expect(INTERNAL_NAMES.length).toBeGreaterThan(0);
    expect(found).toEqual([]);
  });

  it("would catch an internal name, in text or in an attribute", () => {
    // Arrange
    const project = { ...GATEWAY, title: "The ORB platform", useCase: "Built on Acmeworks." };

    // Act
    const view = draw(<ProjectCard project={project} place="all" />);
    const words = wordsOf(view.container);
    const found = MADE_UP_NAMES.filter((name) => words.some((text) => name.test(text)));

    // Assert
    expect(found).toEqual([MADE_UP_NAMES[0], MADE_UP_NAMES[2]]);
  });
});

describe("Open-source cards", () => {
  it("are the same card: one link each, to the project's own page, in the same tab", () => {
    // Arrange
    const open = inCategory("open");

    // Act
    draw(open.map((project) => <ProjectCard key={project.slug} project={project} place="open" />));
    const drawn = cards();

    // Assert
    expect(open.length).toBeGreaterThan(0);
    expect(drawn).toHaveLength(open.length);
    drawn.forEach((card, index) => {
      const links = within(card).getAllByRole("link");
      expect(links).toHaveLength(1);
      expect(links[0]).toHaveAccessibleName(open[index].title);
      expect(links[0]).toHaveAttribute("href", `${BASENAME}${workPath(open[index].slug)}`);
      expect(links[0]).toHaveAttribute("id", `card-open-${open[index].slug}`);
      expect(links[0]).not.toHaveAttribute("target");
    });
  });

  it("draw each build's chart, named by the chart's label", () => {
    // Arrange
    const open = inCategory("open");

    // Act
    draw(open.map((project) => <ProjectCard key={project.slug} project={project} place="open" />));

    // Assert
    open.forEach((project) =>
      expect(screen.getByRole("img", { name: PLATES[project.plate].label })).toBeInTheDocument()
    );
  });

  it("open with the same morph as every other card", () => {
    // Arrange
    const [project] = inCategory("open");
    draw(<ProjectCard project={project} place="open" />);

    // Act
    fireEvent.click(cardLink(project));

    // Assert
    expect(mockOpen).toHaveBeenCalledWith(workPath(project.slug), { morph: true, focusId: `card-open-${project.slug}` });
  });
});
