import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "styled-components";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import theme from "../components/Themes";
import { PROJECTS, SLUGS, neighbours } from "../components/projects/projects";
import { CV_URL, siteHref } from "../components/site";
import { SITE_TITLE, pageTitle, transitionName, workPath } from "../navigation/routes";
import CaseStudy, { projectAt } from "./CaseStudy";
import { elementsIn, enclosing, parentOf, transitionNamesIn, withId } from "../domTestKit";
import {
  OPENER_ID,
  dashesIn,
  internalNamesIn,
  leftToTheBrowser,
  mockScrolling,
  probe,
  renderSite,
} from "./pageTestKit";

// The ways in and out of a project's page (the way back, the projects either
// side, where focus goes), and what the page does with an address or a
// project it should not trust. The page's own content is in CaseStudy.test.js.

// Projects that exist only in these tests: one with the fewest fields a
// project can have, two whose example answer has nothing to show, and one
// whose every field is hostile. The work's own
// module finds them by slug beside the real ones. Prefixed "mock" so jest's
// hoist guard allows it.
const mockFixtures = {
  bare: {
    slug: "bare",
    title: "Bare Project",
    category: "infra",
    useCase: "A project with nothing but its name and what it is for.",
    stack: [],
  },
  unanswered: {
    slug: "unanswered",
    title: "Unanswered Project",
    category: "infra",
    useCase: "An example with a question and no answer.",
    example: { question: "Where does auth happen?", answer: [] },
    stack: [],
  },
  unasked: {
    slug: "unasked",
    title: "Unasked Project",
    category: "infra",
    useCase: "An example with an answer and no question.",
    example: {
      answer: [{ text: "In the worker.", sources: [{ label: "a.js, line 1", href: "https://github.com/x" }] }],
    },
    stack: [],
  },
  hostile: {
    slug: "hostile",
    title: "<img src=x onerror=alert(1)>",
    category: "__proto__",
    year: "<script>alert(2)</script>",
    status: "<svg onload=alert(3)>",
    role: "{{constructor.constructor('alert(4)')()}}",
    useCase: "<script>alert(5)</script>",
    // eslint-disable-next-line no-script-url -- hostile input under test
    users: "<iframe src=javascript:alert(6)></iframe>",
    problem: "'; DROP TABLE projects; --",
    // eslint-disable-next-line no-script-url -- hostile input under test
    built: "<a href=javascript:alert(7)>press</a>",
    // eslint-disable-next-line no-template-curly-in-string -- the text of a template is the fixture
    decision: "**<b onmouseover=alert(8)>bold</b>** then ${7*7} and a lone ** pair",
    outcome: "<object data=x></object>",
    next: "<style>*{display:none}</style>",
    brief: "<math><mtext></mtext></math>",
    failure: "<embed src=x onerror=alert(15)>",
    example: {
      question: "<img src=x onerror=alert(16)>",
      note: "<script>alert(17)</script>",
      answer: [
        null,
        { text: "A claim with no sources" },
        // eslint-disable-next-line no-script-url -- hostile input under test
        { text: "A claim with no safe source", sources: [{ label: "Script source", href: "javascript:alert(18)" }] },
        {
          text: "<script>alert(19)</script>",
          sources: [
            { label: "Insecure source", href: "http://github.com/x" },
            { label: "Side door source", href: "//evil.example/y" },
            { label: "A real file", href: "https://github.com/impravin22/cv-fit" },
            { label: "The same file again", href: "https://github.com/impravin22/cv-fit" },
          ],
        },
        { text: "<script>alert(19)</script>", sources: [{ label: "Twin", href: "https://github.com/impravin22" }] },
      ],
    },
    // eslint-disable-next-line no-script-url -- hostile input under test
    figures: [{ value: "<svg onload=alert(9)>", label: "javascript:alert(10)" }],
    stack: ["<b>Bold</b>", "Python"],
    links: [
      // eslint-disable-next-line no-script-url -- hostile input under test
      { label: "Script address", href: "javascript:alert(11)" },
      { label: "Data address", href: "data:text/html,<script>alert(12)</script>" },
      { label: "Insecure address", href: "http://github.com/impravin22" },
      { label: "Other site by two slashes", href: "//evil.example/x" },
      // eslint-disable-next-line no-script-url -- hostile input under test
      { label: "Capitals in the scheme", href: "JAVASCRIPT:alert(13)" },
      // eslint-disable-next-line no-script-url -- hostile input under test
      { label: "Space before the scheme", href: " javascript:alert(14)" },
      { label: "No address at all" },
      { label: "A real repository", href: "https://github.com/impravin22/cv-fit" },
    ],
    plate: "__proto__",
  },
};
// Every value the page asks the work's module to look up, in order.
const mockLookups = [];
jest.mock("../components/projects/projects", () => {
  const actual = jest.requireActual("../components/projects/projects");
  const fixture = (slug) =>
    typeof slug === "string" && Object.prototype.hasOwnProperty.call(mockFixtures, slug) ? mockFixtures[slug] : null;
  const bySlug = (slug) => {
    mockLookups.push(slug);
    return fixture(slug) || actual.bySlug(slug);
  };
  return { __esModule: true, ...actual, bySlug };
});

const GATEWAY = PROJECTS.find((project) => project.slug === "mcp-gateway");
const ALL_WORK = "All work";
const NOT_FOUND = "No project at this address.";
const ONWARD = ["Previous project", "Next project"];

const show = (slug, options = {}) => renderSite({ entries: [workPath(slug)], ...options });
const main = () => screen.getByRole("main");
const heading = () => screen.getByRole("heading", { level: 1 });
const header = () => enclosing(heading(), "header");
const partTitles = () =>
  within(main())
    .getAllByRole("heading", { level: 2 })
    .map((item) => item.textContent);
const part = (title) => parentOf(within(main()).getByRole("heading", { level: 2, name: title }));
const queryPart = (title) => within(main()).queryByRole("heading", { level: 2, name: title });
const onward = () => screen.getByRole("region", { name: "More work" });
const backLink = () => screen.getByRole("link", { name: ALL_WORK });
// Each fact's name and its value: the terms and their definitions, in order.
const facts = () => {
  const values = within(header()).getAllByRole("definition");
  return Object.fromEntries(
    within(header())
      .getAllByRole("term")
      .map((term, index) => [term.textContent, values[index].textContent])
  );
};

describe("The case page, its ways in and out", () => {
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

  describe("the way back", () => {
    it("is a link to all work, the first thing the Tab key reaches", async () => {
      // Arrange
      const user = userEvent.setup();
      show("mcp-gateway");

      // Act
      await user.tab();

      // Assert
      expect(backLink()).toHaveFocus();
      expect(backLink()).toHaveAttribute("href", siteHref("/#all-work"));
      expect(within(backLink()).getByRole("img", { hidden: true })).toHaveAttribute("data-icon", "arrow-left");
      expect(within(backLink()).getByRole("img", { hidden: true })).toHaveAttribute("aria-hidden", "true");
    });

    it("goes back one step when the reader came from the home page, and returns them to the card they opened", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ opens: workPath("mcp-gateway") });
      await user.click(screen.getByRole("button", { name: "Open the page" }));
      expect(probe()).toMatchObject({ path: "/work/mcp-gateway/", state: { fromHome: true } });

      // Act
      await user.click(backLink());

      // Assert
      expect(probe()).toMatchObject({ path: "/", hash: "", type: "POP" });
      expect(screen.getByRole("button", { name: "Open the page" })).toHaveFocus();
      expect(screen.getByRole("button", { name: "Open the page" })).toHaveAttribute("id", OPENER_ID);
    });

    it("opens the home page at all work when the reader landed here from outside", async () => {
      // Arrange
      const user = userEvent.setup();
      show("mcp-gateway");

      // Act
      await user.click(backLink());

      // Assert
      expect(probe()).toMatchObject({ path: "/", hash: "#all-work", type: "PUSH" });
      expect(Element.prototype.scrollIntoView.mock.instances[0]).toHaveAttribute("id", "all-work");
    });

    it("puts the focus on all work there, and shows it at once, when the way back is pressed from the keyboard on a shared link", async () => {
      // Arrange
      const user = userEvent.setup();
      show("mcp-gateway");
      backLink().focus();

      // Act
      await user.keyboard("{Enter}");
      const part = withId("all-work");

      // Assert: the link pressed is gone with its page, and the focus does not fall to the body
      expect(part).toHaveFocus();
      expect(document.body).not.toHaveFocus();
      expect(Element.prototype.scrollIntoView.mock.calls).toEqual([[{ behavior: "instant" }]]);
    });

    it("opens all work, not the project before, when the reader came from another project", async () => {
      // Arrange
      const user = userEvent.setup();
      show("mcp-gateway");
      const { next } = neighbours("mcp-gateway");
      await user.click(within(onward()).getByRole("link", { name: next.title }));
      expect(probe().path).toBe(workPath(next.slug));

      // Act
      await user.click(backLink());

      // Assert
      expect(probe()).toMatchObject({ path: "/", hash: "#all-work", type: "PUSH" });
    });

    it.each([
      ["the meta key", { metaKey: true }],
      ["the control key", { ctrlKey: true }],
      ["the middle button", { button: 1 }],
    ])("leaves a click with %s to the browser", (what, init) => {
      // Arrange
      show("mcp-gateway");

      // Act
      const left = leftToTheBrowser(backLink(), init);

      // Assert
      expect(left).toBe(true);
      expect(probe().path).toBe("/work/mcp-gateway/");
    });
  });

  describe("the projects either side", () => {
    it("names the project before and the one after, each under its own heading", () => {
      // Arrange
      const { previous, next } = neighbours("mcp-gateway");
      show("mcp-gateway");

      // Act
      const titles = within(onward())
        .getAllByRole("heading", { level: 2 })
        .map((item) => item.textContent);
      const links = within(onward()).getAllByRole("link");

      // Assert
      expect(titles).toEqual(ONWARD);
      expect(links.map((link) => link.textContent)).toEqual([previous.title, next.title]);
      expect(links.map((link) => link.getAttribute("href"))).toEqual([
        siteHref(workPath(previous.slug)),
        siteHref(workPath(next.slug)),
      ]);
    });

    it("is a part of the page with a name, and adds no landmark for links: the site has two navs, and this is not a third", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const block = onward();
      const navs = screen.queryAllByRole("navigation").map((nav) => nav.getAttribute("aria-label"));

      // Assert
      expect(block.tagName).toBe("SECTION");
      expect(within(main()).queryByRole("navigation")).toBeNull();
      expect(navs).not.toContain("More work");
    });

    it("wraps at both ends of the list, so every project has two neighbours", () => {
      // Arrange
      const first = PROJECTS[0];
      const last = PROJECTS[PROJECTS.length - 1];

      // Act
      const view = show(first.slug);
      const beforeFirst = within(onward()).getAllByRole("link")[0].textContent;
      view.unmount();
      show(last.slug);
      const afterLast = within(onward()).getAllByRole("link")[1].textContent;

      // Assert
      expect(beforeFirst).toBe(last.title);
      expect(afterLast).toBe(first.title);
    });

    it("opens the next project's page, names it in the tab and moves focus to its title", async () => {
      // Arrange
      const user = userEvent.setup();
      const { next } = neighbours("mcp-gateway");
      show("mcp-gateway");

      // Act
      await user.click(within(onward()).getByRole("link", { name: next.title }));

      // Assert
      expect(probe()).toMatchObject({ path: workPath(next.slug), type: "PUSH" });
      expect(heading()).toHaveTextContent(next.title);
      expect(heading()).toHaveFocus();
      expect(heading().style.viewTransitionName).toBe(transitionName("title", next.slug));
      expect(document.title).toBe(pageTitle(next.title));
      expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
    });

    it.each([
      ["the previous project", "previous"],
      ["the next project", "next"],
    ])("opens %s plainly: no view transition, though the browser can run one", (what, side) => {
      // Arrange
      const project = neighbours("mcp-gateway")[side];
      const startViewTransition = jest.fn((change) => change());
      document.startViewTransition = startViewTransition;
      show("mcp-gateway");
      const card = within(onward())
        .getAllByRole("article")
        .find((one) => within(one).queryByRole("link", { name: project.title }));

      // Act: a card that grows into its page keeps its parts named until the
      // browser has pictured the change, which is after this click returns
      fireEvent.click(within(card).getByRole("link"));
      const namedWhileOpening = transitionNamesIn(card);
      delete document.startViewTransition;

      // Assert
      expect(startViewTransition).not.toHaveBeenCalled();
      expect(namedWhileOpening).toEqual([]);
      expect(probe()).toMatchObject({ path: workPath(project.slug), type: "PUSH" });
      expect(heading()).toHaveTextContent(project.title);
    });

    it("opens the previous project's page from the keyboard", async () => {
      // Arrange
      const user = userEvent.setup();
      const { previous } = neighbours("mcp-gateway");
      show("mcp-gateway");
      const link = within(onward()).getByRole("link", { name: previous.title });

      // Act
      link.focus();
      await user.keyboard("{Enter}");

      // Assert
      expect(probe().path).toBe(workPath(previous.slug));
      expect(heading()).toHaveTextContent(previous.title);
    });

    it("returns the reader to the card they pressed when they go back", async () => {
      // Arrange
      const user = userEvent.setup();
      const { next } = neighbours("mcp-gateway");
      show("mcp-gateway");
      await user.click(within(onward()).getByRole("link", { name: next.title }));

      // Act
      await user.click(screen.getByRole("button", { name: "Browser back" }));

      // Assert
      expect(probe()).toMatchObject({ path: "/work/mcp-gateway/", type: "POP" });
      expect(heading()).toHaveTextContent(GATEWAY.title);
      expect(heading()).not.toHaveFocus();
      expect(within(onward()).getByRole("link", { name: next.title })).toHaveFocus();
    });

    it("draws no way onward for a project the list does not hold", () => {
      // Arrange
      const fixture = mockFixtures.bare;

      // Act
      show(fixture.slug);

      // Assert
      expect(heading()).toHaveTextContent(fixture.title);
      expect(screen.queryByRole("region", { name: "More work" })).toBeNull();
    });
  });

  describe("focus", () => {
    it("moves to the title when the reader arrives by a card", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ opens: workPath("mcp-gateway") });

      // Act
      await user.click(screen.getByRole("button", { name: "Open the page" }));

      // Assert
      expect(heading()).toHaveFocus();
      expect(heading()).toHaveAttribute("tabindex", "-1");
    });

    it("stays where it is when the site first loads on a project's page", () => {
      // Arrange
      const slug = "mcp-gateway";

      // Act
      show(slug);

      // Assert
      expect(probe().type).toBe("POP");
      expect(heading()).not.toHaveFocus();
      expect(document.body).toHaveFocus();
    });

    it("is not taken by the title when the reader comes back to the page through history", async () => {
      // Arrange
      const user = userEvent.setup();
      show("mcp-gateway");
      await user.click(backLink());

      // Act
      await user.click(screen.getByRole("button", { name: "Browser back" }));

      // Assert
      expect(probe()).toMatchObject({ path: "/work/mcp-gateway/", type: "POP" });
      expect(heading()).not.toHaveFocus();
    });
  });

  describe("an address with no project behind it", () => {
    it.each([
      ["a slug no project has", "/work/not-a-project/"],
      ["a slug that climbs out of the folder", "/work/..%2Fx/"],
      ["a slug that is a script tag", "/work/%3Cscript%3Ealert(1)%3C%2Fscript%3E/"],
      ["a slug that is an image tag", "/work/%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E/"],
      ["a real slug in capitals", "/work/MCP-GATEWAY/"],
      ["a real slug with a space after it", "/work/mcp-gateway%20/"],
      ["a real slug with a null byte after it", "/work/mcp-gateway%00/"],
      ["a real slug with a query written into it", "/work/mcp-gateway%3Fx%3D1/"],
      ["the name every object answers to", "/work/__proto__/"],
      ["an object's own builder", "/work/constructor/"],
      ["an object's own method", "/work/toString/"],
      ["a chart's key, which is not a slug", "/work/mcp/"],
      ["a slug of ten thousand letters", `/work/${"a".repeat(10000)}/`],
    ])("draws the not-found page for %s, and names it so in the tab", (what, address) => {
      // Arrange
      const entries = [address];

      // Act
      renderSite({ entries });

      // Assert
      expect(heading()).toHaveTextContent(NOT_FOUND);
      expect(document.title).toBe(pageTitle("Not found"));
      expect(screen.queryByRole("link", { name: ALL_WORK })).toBeNull();
      expect(screen.getByRole("link", { name: "See all work" })).toBeInTheDocument();
      expect(elementsIn(main(), "script, img")).toEqual([]);
      expect(transitionNamesIn(main())).toEqual([]);
    });

    it("draws the not-found page when the route gives it no slug at all", () => {
      // Arrange
      const routes = (
        <ThemeProvider theme={theme}>
          <MemoryRouter initialEntries={["/bare-route"]}>
            <Routes>
              <Route path="/bare-route" element={<CaseStudy />} />
            </Routes>
          </MemoryRouter>
        </ThemeProvider>
      );

      // Act
      render(routes);

      // Assert
      expect(heading()).toHaveTextContent(NOT_FOUND);
      expect(document.title).toBe(pageTitle("Not found"));
    });

    it("shows nothing of the address it was given", () => {
      // Arrange
      const entries = ["/work/%3Cb%3Eseen-in-page%3C%2Fb%3E/"];

      // Act
      renderSite({ entries });

      // Assert
      expect(main()).not.toHaveTextContent("seen-in-page");
      expect(document.title).not.toContain("seen-in-page");
    });

    it("moves focus to the not-found heading when the reader arrives there by a link", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ opens: "/work/not-a-project/" });

      // Act
      await user.click(screen.getByRole("button", { name: "Open the page" }));

      // Assert
      expect(heading()).toHaveTextContent(NOT_FOUND);
      expect(heading()).toHaveFocus();
    });
  });

  describe("a project with the fewest fields it can have", () => {
    it("draws its header and its links, and no part it has no field for", () => {
      // Arrange
      const fixture = mockFixtures.bare;

      // Act
      show(fixture.slug);

      // Assert
      expect(heading()).toHaveTextContent(fixture.title);
      expect(document.title).toBe(pageTitle(fixture.title));
      expect(within(header()).getByText(fixture.useCase)).toBeInTheDocument();
      expect(facts()).toEqual({ Domain: "Infrastructure" });
      expect(partTitles()).toEqual(["Links"]);
      expect(within(main()).queryAllByRole("list", { name: "Stack" })).toHaveLength(0);
      expect(within(main()).queryAllByRole("img")).toHaveLength(0);
    });
  });

  describe("a project whose example answer has nothing to show", () => {
    it.each(["unanswered", "unasked"])("leaves the whole part out of the page of %s", (slug) => {
      // Arrange and act
      show(slug);

      // Assert
      expect(heading()).toHaveTextContent(mockFixtures[slug].title);
      expect(partTitles()).toEqual(["Links"]);
    });
  });

  describe("a project whose every field is hostile", () => {
    const fixture = mockFixtures.hostile;

    it("writes every field as the characters it is", () => {
      // Arrange
      show(fixture.slug);

      // Act
      const words = main().textContent;

      // Assert
      expect(heading().textContent).toBe(fixture.title);
      [fixture.useCase, fixture.users, fixture.problem, fixture.built, fixture.outcome, fixture.next, fixture.brief].forEach(
        (copy) => expect(words).toContain(copy)
      );
      [fixture.failure, fixture.example.question, fixture.example.note, fixture.example.answer[3].text].forEach((copy) =>
        expect(words).toContain(copy)
      );
      expect(words).toContain("<b onmouseover=alert(8)>bold</b>");
      expect(words).toContain("<svg onload=alert(9)>");
      expect(words).toContain(fixture.figures[0].label);
      expect(document.title).toBe(pageTitle(fixture.title));
    });

    it("makes no element out of any of them", () => {
      // Arrange
      const alert = jest.spyOn(window, "alert").mockImplementation(() => {});

      // Act
      show(fixture.slug);

      // Assert
      expect(elementsIn(main(), "img, script, iframe, object, embed, style, math, b")).toEqual([]);
      expect(elementsIn(main(), "[onerror], [onload], [onmouseover]")).toEqual([]);
      expect(alert).not.toHaveBeenCalled();
      alert.mockRestore();
    });

    it("links only a secure address, and none that could run a script or leave by a side door", () => {
      // Arrange
      show(fixture.slug);

      // Act
      const links = within(part("Links")).getAllByRole("link");
      const addresses = links.map((link) => link.getAttribute("href"));

      // Assert
      expect(addresses).toEqual(["https://github.com/impravin22/cv-fit", CV_URL]);
      expect(links[0]).toHaveAccessibleName(/^A real repository/);
      expect(part("Links")).not.toHaveTextContent("Script address");
      expect(part("Links")).not.toHaveTextContent("no public repository");
    });

    it("shows only the claims that have a secure address to check, and links no other", () => {
      // Arrange
      show(fixture.slug);

      // Act
      const answer = part("An answer, with its evidence");
      const links = within(answer).getAllByRole("link");

      // Assert
      expect(links.map((link) => link.getAttribute("href"))).toEqual([
        "https://github.com/impravin22/cv-fit",
        "https://github.com/impravin22/cv-fit",
        "https://github.com/impravin22",
      ]);
      expect(within(answer).getAllByRole("list", { name: /^Evidence for claim/ })).toHaveLength(2);
      expect(answer).not.toHaveTextContent("A claim with no sources");
      expect(answer).not.toHaveTextContent("A claim with no safe source");
    });

    it("draws no chart and no domain for names that are not its own", () => {
      // Arrange
      show(fixture.slug);

      // Act
      const listed = facts();

      // Assert
      expect(listed).not.toHaveProperty("Domain");
      expect(Object.keys(listed)).toEqual(["Role", "Year", "Status"]);
      expect(queryPart("Architecture")).toBeNull();
      expect(within(main()).queryAllByRole("img")).toHaveLength(0);
    });

    it("keeps the lone pair of asterisks as written, and sets only the closed span in the stronger weight", () => {
      // Arrange
      show(fixture.slug);

      // Act
      const decision = part("The decision that mattered");
      const strong = elementsIn(decision, "strong");

      // Assert
      expect(strong).toHaveLength(1);
      expect(strong[0].textContent).toBe("<b onmouseover=alert(8)>bold</b>");
      expect(decision).toHaveTextContent("and a lone ** pair");
    });
  });

  describe("what it never shows", () => {
    it.each(SLUGS)("holds no internal name and no dash the site does not write on the page of %s", (slug) => {
      // Arrange
      show(slug);

      // Act
      const page = main();

      // Assert
      expect(internalNamesIn(page)).toEqual([]);
      expect(dashesIn(page)).toEqual([]);
    });

    it("writes no dot between facts and no arrow in a link's words", () => {
      // Arrange
      show("mcp-gateway");

      // Act
      const words = main().textContent;
      const linkWords = within(main())
        .getAllByRole("link")
        .map((link) => link.textContent)
        .join(" ");

      // Assert
      expect(words).not.toMatch(/·|•/);
      expect(linkWords).not.toMatch(/[←-⇿➜-➿]|->|<-/);
    });
  });
});

describe("projectAt", () => {
  beforeEach(() => {
    mockLookups.length = 0;
  });

  it.each([
    ["a slug that climbs out of the folder", "../x"],
    ["a script tag", "<script>"],
    ["an empty slug", ""],
    ["the name every object answers to", "__proto__"],
    ["a real slug in capitals", "MCP-GATEWAY"],
    ["no slug", undefined],
    ["an object", { slug: "mcp-gateway" }],
  ])("refuses %s before anything is looked up", (what, slug) => {
    // Arrange
    const lookUp = () => projectAt(slug);

    // Act
    const found = lookUp();

    // Assert
    expect(found).toBeNull();
    expect(mockLookups).toEqual([]);
  });

  it("looks up a value that is a slug, once", () => {
    // Arrange
    const slug = "mcp-gateway";

    // Act
    const found = projectAt(slug);

    // Assert
    expect(found.title).toBe("One-Login MCP Gateway");
    expect(mockLookups).toEqual([slug]);
  });

  it.each(SLUGS)("finds the project whose slug is %s", (slug) => {
    // Arrange
    const expected = PROJECTS.find((project) => project.slug === slug);

    // Act
    const found = projectAt(slug);

    // Assert
    expect(found).toBe(expected);
  });

  it.each([
    ["a slug no project has", "not-a-project"],
    ["a slug that climbs out of the folder", "../x"],
    ["a script tag", "<script>"],
    ["an empty slug", ""],
    ["a slug of spaces", "   "],
    ["a real slug in capitals", "MCP-GATEWAY"],
    ["a real slug with a space after it", "mcp-gateway "],
    ["a real slug with a line break after it", "mcp-gateway\n"],
    ["the name every object answers to", "__proto__"],
    ["an object's own builder", "constructor"],
    ["an object's own method", "toString"],
    ["no slug", undefined],
    ["a null slug", null],
    ["a number", 0],
    ["an object", { slug: "mcp-gateway" }],
    ["a list holding a real slug", ["mcp-gateway"]],
  ])("finds no project for %s", (what, slug) => {
    // Arrange
    const lookUp = () => projectAt(slug);

    // Act
    const found = lookUp();

    // Assert
    expect(lookUp).not.toThrow();
    expect(found).toBeNull();
  });
});
