import { screen, within } from "@testing-library/react";
import { THEMES } from "../components/Themes";
import { PLATES } from "../components/plates/specs";
import { PROJECTS, SLUGS, categoryOf } from "../components/projects/projects";
import { CV_URL, EMAIL } from "../components/site";
import { SITE_TITLE, pageTitle, transitionName, workPath } from "../navigation/routes";
import { childrenOf, elementsIn, enclosing, parentOf, transitionNamesIn } from "../domTestKit";
import { mockScrolling, renderSite, styleOf } from "./pageTestKit";

// One project's page: its header, and the story in headed parts drawn only
// from the project's own fields. The ways in and out of the page, and what
// it does with an address or a project it should not trust, are in
// CaseStudy.edges.test.js.

const GATEWAY = PROJECTS.find((project) => project.slug === "mcp-gateway");
const NEW_TAB = /\s?, opens in a new tab$/;

// Each part of the story, the field it is drawn from, and its heading.
const PARTS = [
  ["problem", "The problem"],
  ["brief", "The brief"],
  ["users", "Who uses it"],
  ["built", "What I built"],
  ["decision", "The decision that mattered"],
  ["plate", "Architecture"],
  ["example", "An answer, with its evidence"],
  ["failure", "What failed first"],
  ["outcome", "Outcome"],
  ["next", "What came next"],
  ["stack", "Stack"],
];
const ALWAYS = ["Links"];
const ONWARD = ["Previous project", "Next project"];

const has = (project, field) => {
  if (field === "outcome") return Boolean(project.outcome) || (project.figures || []).length > 0;
  if (field === "stack") return project.stack.length > 0;
  return Boolean(project[field]);
};
const partsOf = (project) => [...PARTS.filter(([field]) => has(project, field)).map(([, title]) => title), ...ALWAYS];
const plain = (copy) => copy.replace(/\*\*/g, "");
const bySlugHere = (slug) => PROJECTS.find((project) => project.slug === slug);

const show = (slug, options = {}) => renderSite({ entries: [workPath(slug)], ...options });
const main = () => screen.getByRole("main");
const heading = () => screen.getByRole("heading", { level: 1 });
const header = () => enclosing(heading(), "header");
const partTitles = () =>
  within(main())
    .getAllByRole("heading", { level: 2 })
    .map((item) => item.textContent);
const part = (title) => parentOf(within(main()).getByRole("heading", { level: 2, name: title }));
// The icon drawn beside a part's heading: decoration, so it is asked for among the hidden.
const partIcon = (title) =>
  within(within(main()).getByRole("heading", { level: 2, name: title })).getByRole("img", { hidden: true });
const queryPart = (title) => within(main()).queryByRole("heading", { level: 2, name: title });
const backLink = () => screen.getByRole("link", { name: "All work" });
// Each fact's name and its value: the terms and their definitions, in order.
const facts = () => {
  const values = within(header()).getAllByRole("definition");
  return Object.fromEntries(
    within(header())
      .getAllByRole("term")
      .map((term, index) => [term.textContent, values[index].textContent])
  );
};

describe("The case page", () => {
  let restoreScrolling;
  let consoleError;

  beforeEach(() => {
    restoreScrolling = mockScrolling(jest.fn);
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    document.title = SITE_TITLE;
  });

  afterEach(() => {
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    restoreScrolling();
  });

  describe("its header", () => {
    it("has one h1, the project's title, inside the one main landmark", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const headings = screen.getAllByRole("heading", { level: 1 });
      const mains = screen.getAllByRole("main");

      // Assert
      expect(headings).toHaveLength(1);
      expect(headings[0]).toHaveTextContent(/^One-Login MCP Gateway$/);
      expect(mains).toHaveLength(1);
      expect(mains[0]).toHaveAttribute("id", "main");
      expect(mains[0]).toContainElement(headings[0]);
    });

    it("names the page after the project in the tab", () => {
      // Arrange
      const expected = pageTitle(GATEWAY.title);

      // Act
      show("mcp-gateway");

      // Assert
      expect(expected).toBe("One-Login MCP Gateway | Pravy");
      expect(document.title).toBe(expected);
    });

    it("says what the project is for, under its title", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const useCase = within(header()).getByText(GATEWAY.useCase);

      // Assert
      expect(useCase.tagName).toBe("P");
      expect(heading().compareDocumentPosition(useCase) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it("lists the domain, role, year and status as a list of terms", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const listed = facts();

      // Assert
      expect(listed).toEqual({ Domain: "Agents and LLMs", Role: "Lead architect", Year: "2026", Status: "Production" });
    });

    it("draws the domain's icon beside its name, hidden from screen readers", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const domain = within(header()).getByText("Agents and LLMs");
      const icon = within(domain).getByRole("img", { hidden: true });

      // Assert
      expect(icon).toHaveAttribute("data-icon", categoryOf(GATEWAY.category).icon);
      expect(icon).toHaveAttribute("aria-hidden", "true");
    });

    it.each([
      ["vlm", { Domain: "Vision and edge", Year: "2026" }],
      ["medbuddy", { Domain: "Open source" }],
      ["spec-bridge", { Domain: "Data and platforms", Year: "2026", Status: "Prototype" }],
      ["blend", { Domain: "Ventures", Role: "Founder", Year: "2025 to 2026", Status: "Venture" }],
    ])("leaves out a fact %s has no value for", (slug, expected) => {
      // Arrange
      show(slug);

      // Act
      const listed = facts();

      // Assert
      expect(listed).toEqual(expected);
    });

    it("shows the first four of the stack, each with its logo where it has one", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const names = within(within(header()).getByRole("list", { name: "Stack" }))
        .getAllByRole("listitem")
        .map((item) => item.textContent);

      // Assert
      expect(names).toEqual(GATEWAY.stack.slice(0, 4));
      expect(names).toEqual(["TypeScript", "Node.js", "Fastify", "MCP"]);
    });

    it("draws the project's chart once on the page, in the header", () => {
      // Arrange
      const label = PLATES[GATEWAY.plate].label;
      show("mcp-gateway");

      // Act
      const charts = within(main()).getAllByRole("img", { name: label });

      // Assert
      expect(charts).toHaveLength(1);
      expect(header()).toContainElement(charts[0]);
    });

    it("draws no chart, and no place for one, for a project that has none", () => {
      // Arrange
      show("blend");

      // Act
      const charts = within(header()).queryAllByRole("img");

      const named = transitionNamesIn(main());

      // Assert
      expect(charts).toHaveLength(0);
      expect(queryPart("Architecture")).toBeNull();
      expect(named).toEqual([transitionName("title", "blend")]);
    });
  });

  describe("the names its header shares with the card it came from", () => {
    it.each(SLUGS)("puts the title's name for %s on the h1", (slug) => {
      // Arrange
      const expected = transitionName("title", slug);

      // Act
      show(slug);

      // Assert
      expect(heading().style.viewTransitionName).toBe(expected);
    });

    it.each(PROJECTS.filter((project) => project.plate).map((project) => project.slug))(
      "puts the chart's name for %s on the box that holds the chart",
      (slug) => {
        // Arrange
        const expected = transitionName("plate", slug);

        // Act
        show(slug);
        const chart = within(header()).getByRole("img");
        const named = elementsIn(header(), "div").filter((box) => box.style.viewTransitionName);

        // Assert
        expect(named).toHaveLength(1);
        expect(named[0].style.viewTransitionName).toBe(expected);
        expect(named[0]).toContainElement(chart);
      }
    );

    it("gives no two elements on the page the same name", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const names = transitionNamesIn(main());

      // Assert
      expect(names).toEqual(["vt-title-mcp-gateway", "vt-plate-mcp-gateway"]);
      expect(new Set(names).size).toBe(names.length);
    });

    it("keeps the h1 as wide as its words, so the card's title grows into a box of the same shape", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const drawn = styleOf(header(), " h1");

      // Assert
      expect(drawn).toMatchObject({ width: "fit-content", "max-width": "100%" });
    });
  });

  describe("the parts of the story", () => {
    it("draws the gateway's parts in the approved order, each under an h2", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const titles = partTitles();

      // Assert
      expect(titles).toEqual([
        "The problem",
        "Who uses it",
        "What I built",
        "The decision that mattered",
        "Architecture",
        "Outcome",
        "Stack",
        "Links",
        ...ONWARD,
      ]);
    });

    it.each(PROJECTS.map((project) => [project.slug, project]))(
      "draws for %s the parts it has a field for, and no other",
      (slug, project) => {
        // Arrange
        const expected = [...partsOf(project), ...ONWARD];

        // Act
        show(slug);

        // Assert
        expect(partTitles()).toEqual(expected);
        expect(heading()).toHaveTextContent(project.title);
        expect(document.title).toBe(pageTitle(project.title));
      }
    );

    it.each([
      ["problem", "The problem"],
      ["users", "Who uses it"],
      ["built", "What I built"],
      ["decision", "The decision that mattered"],
      ["outcome", "Outcome"],
    ])("sets the gateway's %s under %s, word for word", (field, title) => {
      // Arrange
      show("mcp-gateway");

      // Act
      const words = within(part(title)).getByText((content, element) => element.tagName === "P" && element.textContent === plain(GATEWAY[field]));

      // Assert
      expect(words).toBeInTheDocument();
    });

    it("sets the brief and what came next for the projects that have them", () => {
      // Arrange
      const okr = bySlugHere("rapid-okr");
      const sales = bySlugHere("ai-sales");

      // Act
      const view = show("rapid-okr");
      const brief = part("The brief").textContent;
      view.unmount();
      show("ai-sales");
      const next = part("What came next").textContent;

      // Assert
      expect(brief).toContain(plain(okr.brief));
      expect(next).toContain(plain(sales.next));
    });

    it("sets the strong span of the decision in the stronger weight, and writes no asterisks", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const strong = within(part("The decision that mattered")).getByText(
        "whatever you can see in the app is exactly what Claude sees"
      );

      // Assert
      expect(strong.tagName).toBe("STRONG");
      expect(main()).not.toHaveTextContent("**");
    });

    it("gives every part an icon beside its heading, hidden from screen readers", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const icons = partsOf(GATEWAY).map(partIcon);

      // Assert
      expect(icons.map((icon) => icon.getAttribute("data-icon"))).toEqual([
        "triangle-exclamation",
        "users",
        "cubes",
        "scale-balanced",
        "diagram-project",
        "chart-line",
        "layer-group",
        "link",
      ]);
      icons.forEach((icon) => expect(icon).toHaveAttribute("aria-hidden", "true"));
    });

    it("draws the icons of the two parts the gateway does not have", () => {
      // Arrange
      const view = show("rapid-okr");
      const brief = partIcon("The brief");
      view.unmount();

      // Act
      show("ai-sales");
      const next = partIcon("What came next");

      // Assert
      expect(brief).toHaveAttribute("data-icon", "bullseye");
      expect(next).toHaveAttribute("data-icon", "forward");
    });

    it("steps down one heading level at a time, from the title to the cards at the foot", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const levels = within(main())
        .getAllByRole("heading")
        .map((item) => Number(item.tagName.slice(1)));
      const jumps = levels.filter((level, index) => index > 0 && level > levels[index - 1] + 1);

      // Assert
      expect(levels[0]).toBe(1);
      expect(levels.filter((level) => level === 1)).toHaveLength(1);
      expect(jumps).toEqual([]);
    });
  });

  describe("Architecture", () => {
    it("points to the chart in the header and says what it shows", () => {
      // Arrange
      const label = PLATES[GATEWAY.plate].label;
      show("mcp-gateway");

      // Act
      const words = part("Architecture");

      // Assert
      expect(words).toHaveTextContent(`The chart at the top of this page. ${label}.`);
      expect(within(words).queryAllByRole("img")).toHaveLength(0);
    });

    it("gives the key to the chart's shapes", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const marks = within(within(part("Architecture")).getByRole("list", { name: "How to read a chart" })).getAllByRole(
        "listitem"
      );

      // Assert
      expect(marks.map((mark) => mark.textContent)).toEqual([
        "A service",
        "A store",
        "A model or agent",
        "A person",
        "An outside system",
        "The decision that mattered",
      ]);
    });
  });

  describe("An answer, with its evidence", () => {
    const RUNBOOK = bySlugHere("repo-to-runbook");
    const TITLE = "An answer, with its evidence";

    it("shows the question, then each claim with a link to every line it cites", () => {
      // Arrange
      const { question, note, answer } = RUNBOOK.example;

      // Act
      show("repo-to-runbook");
      const evidence = answer.map((claim, index) =>
        within(part(TITLE)).getByRole("list", { name: `Evidence for claim ${index + 1}` })
      );

      // Assert
      expect(within(part(TITLE)).getByText(question)).toBeInTheDocument();
      expect(within(part(TITLE)).getByText(note)).toBeInTheDocument();
      answer.forEach((claim, index) => {
        const links = within(evidence[index]).getAllByRole("link");
        expect(within(part(TITLE)).getByText(claim.text)).toBeInTheDocument();
        expect(links.map((link) => link.getAttribute("href"))).toEqual(claim.sources.map((source) => source.href));
        links.forEach((link) => expect(link).toHaveAttribute("rel", "noreferrer noopener"));
      });
    });

    it("draws the icons of its two parts", () => {
      // Arrange
      show("repo-to-runbook");

      // Act
      const icons = [TITLE, "What failed first"].map((title) => partIcon(title).getAttribute("data-icon"));

      // Assert
      expect(icons).toEqual(["magnifying-glass", "screwdriver-wrench"]);
    });
  });

  describe("Outcome", () => {
    it("shows the gateway's three figures, each with what it counts, and no other number", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const figures = within(within(part("Outcome")).getByRole("list", { name: "Figures" }))
        .getAllByRole("listitem")
        .map((item) => childrenOf(item).map((child) => child.textContent));

      // Assert
      expect(figures).toEqual([
        ["25", "tools live"],
        ["8", "more held behind the release allowlist"],
        ["30", "tools in an earlier product, ported at full parity"],
      ]);
      expect(figures).toEqual(GATEWAY.figures.map((figure) => [figure.value, figure.label]));
    });

    it.each(PROJECTS.filter((project) => (project.figures || []).length > 0).map((project) => [project.slug, project]))(
      "shows for %s the figures its data holds, and only those",
      (slug, project) => {
        // Arrange
        show(slug);

        // Act
        const values = within(within(part("Outcome")).getByRole("list", { name: "Figures" }))
          .getAllByRole("listitem")
          .map((item) => childrenOf(item)[0].textContent);

        // Assert
        expect(values).toEqual(project.figures.map((figure) => figure.value));
      }
    );

    it("shows the words alone for a project with an outcome and no figures", () => {
      // Arrange
      const sales = bySlugHere("ai-sales");
      show("ai-sales");

      // Act
      const outcome = part("Outcome");

      // Assert
      expect(within(outcome).queryByRole("list")).toBeNull();
      expect(outcome).toHaveTextContent(plain(sales.outcome));
    });

    it("shows the figures alone for a project with figures and no outcome", () => {
      // Arrange
      const bridge = bySlugHere("spec-bridge");
      show("spec-bridge");

      // Act
      const outcome = part("Outcome");

      // Assert
      expect(bridge.outcome).toBeUndefined();
      expect(within(outcome).getAllByRole("listitem")).toHaveLength(bridge.figures.length);
      expect(elementsIn(outcome, "p")).toEqual([]);
    });

    it("is left out for a project with neither", () => {
      // Arrange
      const fit = bySlugHere("cv-fit");

      // Act
      show("cv-fit");

      // Assert
      expect(fit.outcome).toBeUndefined();
      expect(fit.figures).toBeUndefined();
      expect(queryPart("Outcome")).toBeNull();
    });
  });

  describe("Stack", () => {
    it("lists the whole stack, where the header shows its first four", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const names = within(within(part("Stack")).getByRole("list", { name: "Stack" }))
        .getAllByRole("listitem")
        .map((item) => item.textContent);

      // Assert
      expect(names).toEqual(GATEWAY.stack);
      expect(names).toHaveLength(7);
    });
  });

  describe("Links", () => {
    it("says a system with no public repository has none, and offers an email and the CV", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const links = part("Links");
      const email = within(links).getByRole("link", { name: "Email me" });
      const cv = within(links).getByRole("link", { name: /^Read the CV/ });

      // Assert
      expect(links).toHaveTextContent("This system has no public repository. Email me and I will walk you through it.");
      expect(email).toHaveAttribute("href", `mailto:${EMAIL}`);
      expect(email).not.toHaveAttribute("target");
      expect(cv).toHaveAttribute("href", CV_URL);
      expect(within(links).getAllByRole("link")).toHaveLength(2);
    });

    it("links a public project's repository, with no email in its place", () => {
      // Arrange
      const maestro = bySlugHere("maestro");
      show("maestro");

      // Act
      const links = part("Links");
      const repository = within(links).getByRole("link", { name: /^View the repository on GitHub/ });

      // Assert
      expect(repository).toHaveAttribute("href", maestro.links[0].href);
      expect(repository).toHaveAttribute("href", "https://github.com/impravin22/my-claude-maestro");
      expect(within(links).queryByRole("link", { name: "Email me" })).toBeNull();
      expect(links).not.toHaveTextContent("no public repository");
      expect(within(links).getAllByRole("link")).toHaveLength(2);
    });

    it.each(["mcp-gateway", "maestro", "blend", "market-bot"])(
      "opens every link of %s to another site or file in a new tab, safely, and says so",
      (slug) => {
        // Arrange
        show(slug);

        // Act
        const outside = within(part("Links"))
          .getAllByRole("link")
          .filter((link) => !link.getAttribute("href").startsWith("mailto:"));

        // Assert
        expect(outside.length).toBeGreaterThan(0);
        outside.forEach((link) => {
          expect(link).toHaveAttribute("target", "_blank");
          expect(link.rel.split(" ").sort()).toEqual(["noopener", "noreferrer"]);
          expect(link).toHaveAccessibleName(NEW_TAB);
        });
      }
    );

    it.each(PROJECTS.filter((project) => (project.links || []).length > 0).map((project) => [project.slug, project]))(
      "links the repository of %s at the address the data gives, in a new tab that cannot reach back",
      (slug, project) => {
        // Arrange
        show(slug);

        // Act
        const repositories = within(part("Links"))
          .getAllByRole("link")
          .filter((link) => link.getAttribute("href") !== CV_URL);

        // Assert
        expect(repositories.map((link) => link.getAttribute("href"))).toEqual(project.links.map((link) => link.href));
        repositories.forEach((link) => {
          expect(link.getAttribute("href")).toMatch(/^https:\/\/github\.com\/impravin22\/[\w.-]+$/);
          expect(link).toHaveAttribute("target", "_blank");
          expect(link.rel.split(" ").sort()).toEqual(["noopener", "noreferrer"]);
        });
      }
    );

    it("links every open-source build and the venture to a repository, and pins two of the addresses", () => {
      // Arrange
      const linked = PROJECTS.filter((project) => (project.links || []).length > 0).map((project) => project.slug);
      const published = PROJECTS.filter((project) => ["open", "venture"].includes(project.category)).map((project) => project.slug);

      // Act
      const medbuddy = bySlugHere("medbuddy").links[0].href;
      const blend = bySlugHere("blend").links[0].href;

      // Assert
      expect(linked).toEqual(published);
      expect(medbuddy).toBe("https://github.com/impravin22/medbuddy");
      expect(blend).toBe("https://github.com/impravin22/blendnbubbles");
    });

    it.each(["maestro", "repo-to-runbook"])("marks every new-tab link on the page of %s, wherever it is", (slug) => {
      // Arrange
      show(slug);

      // Act
      const newTab = within(main())
        .getAllByRole("link")
        .filter((link) => link.target === "_blank");
      const unmarked = newTab.filter((link) => !NEW_TAB.test(link.textContent) || !link.rel.includes("noopener"));

      // Assert
      expect(newTab.length).toBeGreaterThan(0);
      expect(unmarked).toEqual([]);
    });
  });

  describe.each(Object.keys(THEMES))("in the %s theme", (name) => {
    const palette = THEMES[name];

    it("sets the story in that theme's colours", () => {
      // Arrange
      show("mcp-gateway", { theme: palette });

      // Act
      const problem = part("The problem");
      const outcome = within(part("Outcome")).getByRole("list", { name: "Figures" });

      // Assert
      expect(styleOf(problem, " > .text p").color).toBe(palette.stone);
      expect(styleOf(problem, " > .text strong").color).toBe(palette.ink);
      expect(styleOf(problem, " > h2 svg").color).toBe(palette.stone2);
      expect(styleOf(outcome, " .value").color).toBe(palette.ink);
      expect(styleOf(outcome, " .counts").color).toBe(palette.stone);
    });

    it("sets the header's facts and the way back in that theme's colours", () => {
      // Arrange
      show("mcp-gateway", { theme: palette });

      // Act
      const head = header();

      // Assert
      expect(styleOf(head, " .use").color).toBe(palette.stone);
      expect(styleOf(head, " .facts dt").color).toBe(palette.stone2);
      expect(styleOf(head, " .facts dd").color).toBe(palette.ink);
      expect(styleOf(backLink()).color).toBe(palette.stone);
      expect(styleOf(backLink(), ":hover").color).toBe(palette.ink);
    });

    it("draws the header's chart on that theme's well", () => {
      // Arrange
      show("mcp-gateway", { theme: palette });

      // Act
      const chart = within(header()).getByRole("img");

      // Assert
      expect(styleOf(chart, " .shape").fill).toBe(palette.surfaces.well.card);
      expect(styleOf(chart, " .lit .shape").stroke).toBe(palette.surfaces.well.litEdge);
    });
  });
});
