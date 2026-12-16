import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { ThemeProvider } from "styled-components";
import theme from "../components/Themes";
import { INTRO } from "../components/AreasOfWork";
import { MotionProvider } from "../components/motion";
import { CATEGORIES, PROJECTS, SELECTED, inCategory } from "../components/projects/projects";
import { ABOUT_PATH, BASENAME, HOME_PATH, SITE_TITLE } from "../navigation/routes";
import { childrenOf, elementsIn, focused } from "../domTestKit";
import Home from "./Home";

// The home page: the hero, the work, a word about who is speaking, and the
// way to get in touch. It draws its own <main> and nothing around it.

const SECTION_IDS = ["work", "all-work", "open-source", "ventures", "about", "contact"];
const SECTION_NAMES = ["Selected work", "All work", "Open source", "Ventures", "About", "Contact"];
const ELSEWHERE = "/elsewhere/";
const ORIGINAL_MATCH_MEDIA = window.matchMedia;
const ORIGINAL_TITLE = document.title;

// Answers every min-width question the way a screen of that kind would.
const screenIs = (kind) => {
  window.matchMedia = (query) => ({ ...ORIGINAL_MATCH_MEDIA(query), matches: kind === "wide" });
};

// What the router holds, written where a test can read it.
const Probe = () => {
  const location = useLocation();
  return <span data-testid="address" data-path={location.pathname} data-search={location.search} />;
};

// Another page of the site, with a link back to the home page.
const Elsewhere = () => {
  const navigate = useNavigate();
  return (
    <main>
      <h1>Another page</h1>
      <button type="button" onClick={() => navigate(HOME_PATH)}>
        Go home
      </button>
    </main>
  );
};

const drawAt = (entry = HOME_PATH) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <ThemeProvider theme={theme}>
        <MotionProvider>
          <div data-testid="page">
            <Routes>
              <Route path={HOME_PATH} element={<Home />} />
              <Route path="*" element={<Elsewhere />} />
            </Routes>
          </div>
          <Probe />
        </MotionProvider>
      </ThemeProvider>
    </MemoryRouter>
  );

const address = () => screen.getByTestId("address").dataset;
const chip = (name) => within(screen.getByRole("group", { name: "Filter the work by domain" })).getByRole("button", { name });
const labelOf = (id) => CATEGORIES.find((category) => category.id === id).label;
const titlesIn = (region) => within(region).queryAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
const titlesOf = (projects) => projects.map((project) => project.title);

let scrollTo;

beforeEach(() => {
  scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(() => {});
});

afterEach(() => {
  scrollTo.mockRestore();
  window.matchMedia = ORIGINAL_MATCH_MEDIA;
  document.title = ORIGINAL_TITLE;
});

describe("The home page", () => {
  it("draws one main, with the id the skip link points at, and nothing around it", () => {
    // Arrange
    const entry = HOME_PATH;

    // Act
    drawAt(entry);
    const page = screen.getByTestId("page");

    // Assert
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
    expect(childrenOf(page)).toEqual([screen.getByRole("main")]);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
  });

  it("has exactly one h1", () => {
    // Arrange
    const entry = HOME_PATH;

    // Act
    drawAt(entry);

    // Assert
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName("I build production AI end to end.");
  });

  it("names itself in the tab with the site's title", () => {
    // Arrange
    document.title = "Another page's title";

    // Act
    drawAt();

    // Assert
    expect(document.title).toBe(SITE_TITLE);
  });

  it("opens with the hero, then runs its six sections in order, each with its id", () => {
    // Arrange
    drawAt();

    // Act
    const main = screen.getByRole("main");
    const regions = within(main).getAllByRole("region");
    const [hero, ...sections] = childrenOf(main);

    // Assert
    expect(hero.tagName).toBe("HEADER");
    expect(hero).toHaveAttribute("id", "top");
    expect(regions.map((region) => region.id)).toEqual(SECTION_IDS);
    regions.forEach((region, index) => expect(region).toHaveAccessibleName(SECTION_NAMES[index]));
    expect(sections).toEqual(regions);
  });

  it("heads each section with a level-two heading", () => {
    // Arrange
    drawAt();

    // Act
    const regions = within(screen.getByRole("main")).getAllByRole("region");

    // Assert
    regions.forEach((region, index) =>
      expect(within(region).getByRole("heading", { level: 2, name: SECTION_NAMES[index] })).toBeInTheDocument()
    );
  });

  it("no longer holds the sandbox, the list of what I do or the list of where I have been", () => {
    // Arrange
    const gone = [/orchestrator/i, /^What I do$/, /^Where I.ve been$/, /^Field notes$/, /^In the open$/];

    // Act
    drawAt();
    const headings = screen.getAllByRole("heading").map((heading) => heading.textContent);

    // Assert
    gone.forEach((name) => expect(headings.filter((text) => name.test(text))).toEqual([]));
    expect(screen.queryByRole("group", { name: /orchestrator/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByText("Forward deployment")).not.toBeInTheDocument();
    expect(screen.queryByRole("term")).not.toBeInTheDocument();
  });
});

describe("The work on the home page", () => {
  it("shows the four selected systems, then the index, the open-source builds and the venture", () => {
    // Arrange
    screenIs("wide");

    // Act
    drawAt("/?all=1");

    // Assert
    expect(within(screen.getByRole("region", { name: "Selected work" })).getAllByRole("link")).toHaveLength(SELECTED.length);
    expect(titlesIn(screen.getByRole("region", { name: "All work" }))).toEqual(titlesOf(PROJECTS));
    expect(titlesIn(screen.getByRole("region", { name: "Open source" }))).toEqual(titlesOf(inCategory("open")));
    expect(titlesIn(screen.getByRole("region", { name: "Ventures" }))).toEqual(titlesOf(inCategory("venture")));
  });

  it("puts the newest system's card in the hero, ahead of every section", () => {
    // Arrange
    drawAt();

    // Act
    const [hero] = childrenOf(screen.getByRole("main"));

    // Assert
    expect(within(hero).getByRole("figure", { name: "The newest system" })).toBeInTheDocument();
    expect(within(hero).getAllByRole("link").map((link) => link.textContent)).toEqual([
      "See the work",
      "Email me",
      within(hero).getByRole("heading", { level: 2 }).textContent,
    ]);
  });
});

describe("The home page and its address", () => {
  it("writes a pressed filter into the address and leaves focus on the chip", async () => {
    // Arrange
    const user = userEvent.setup();
    drawAt();

    // Act
    await user.click(chip(labelOf("agents")));

    // Assert
    expect(address().search).toBe("?filter=agents");
    expect(address().path).toBe(HOME_PATH);
    expect(chip(labelOf("agents"))).toHaveAttribute("aria-pressed", "true");
    expect(chip(labelOf("agents"))).toHaveFocus();
  });

  it("is drawn as the address says: the filter pressed and both lists whole", () => {
    // Arrange
    screenIs("phone");

    // Act
    drawAt("/?filter=vision&all=1&open=1");

    // Assert
    expect(chip(labelOf("vision"))).toHaveAttribute("aria-pressed", "true");
    expect(titlesIn(screen.getByRole("region", { name: "All work" }))).toEqual(titlesOf(inCategory("vision")));
    expect(titlesIn(screen.getByRole("region", { name: "Open source" }))).toEqual(titlesOf(inCategory("open")));
  });

  it("ignores a filter it does not know, and draws nothing from it", () => {
    // Arrange
    const alertSpy = jest.spyOn(window, "alert").mockImplementation(() => {});
    const entry = "/?filter=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E&all=%3Cscript%3Ealert(2)%3C%2Fscript%3E";

    // Act
    const view = drawAt(entry);

    // Assert
    expect(chip("All")).toHaveAttribute("aria-pressed", "true");
    expect(document.images).toHaveLength(0);
    expect(elementsIn(view.container, "script, [onerror]")).toEqual([]);
    expect(view.container.textContent).not.toMatch(/alert\(/);
    expect(alertSpy).not.toHaveBeenCalled();
    alertSpy.mockRestore();
  });

  it("opens a card's page from the index", () => {
    // Arrange
    drawAt("/?filter=agents");
    const [first] = inCategory("agents");
    const index = screen.getByRole("region", { name: "All work" });

    // Act
    fireEvent.click(within(index).getByRole("link", { name: first.title }));

    // Assert
    expect(address().path).toBe(`/work/${first.slug}/`);
  });
});

describe("The About section", () => {
  it("says who is speaking, in the site's own words", () => {
    // Arrange
    drawAt();

    // Act
    const about = screen.getByRole("region", { name: "About" });

    // Assert
    expect(about).toHaveTextContent(/^About/);
    expect(within(about).getByText(/Now I lead a forward-deployed AI pod/)).toBeInTheDocument();
    expect(within(about).getByText(/1,300\+ people use every day\.$/)).toBeInTheDocument();
  });

  it("says it in the about page's own words, read from the one place the site keeps them", () => {
    // Arrange
    drawAt();

    // Act
    const words = within(screen.getByRole("region", { name: "About" })).getByText(INTRO);

    // Assert
    expect(INTRO).toMatch(/^Now I lead a forward-deployed AI pod: .+ 1,300\+ people use every day\.$/);
    expect(words.tagName).toBe("P");
  });

  it("links to the about page with a real address, in the same tab", () => {
    // Arrange
    drawAt();

    // Act
    const links = within(screen.getByRole("region", { name: "About" })).getAllByRole("link");

    // Assert
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", `${BASENAME}${ABOUT_PATH}`);
    expect(links[0]).toHaveAttribute("href", "/logicloomer-website/about/");
    expect(links[0]).not.toHaveAttribute("target");
    expect(links[0].textContent.trim().length).toBeGreaterThan(0);
  });

  it("goes to the about page in place on a plain click", () => {
    // Arrange
    drawAt();
    const link = within(screen.getByRole("region", { name: "About" })).getByRole("link");

    // Act
    fireEvent.click(link);

    // Assert
    expect(address().path).toBe(ABOUT_PATH);
    expect(screen.getByRole("heading", { level: 1, name: "Another page" })).toBeInTheDocument();
  });

  it("leaves a click meant for a new tab to the browser", () => {
    // Arrange
    drawAt();
    const link = within(screen.getByRole("region", { name: "About" })).getByRole("link");
    const seen = [];
    const watch = (event) => {
      seen.push(event.defaultPrevented);
      event.preventDefault();
    };
    document.addEventListener("click", watch);

    // Act
    fireEvent.click(link, { ctrlKey: true });
    document.removeEventListener("click", watch);

    // Assert
    expect(seen).toEqual([false]);
    expect(address().path).toBe(HOME_PATH);
  });
});

describe("Arriving on the home page", () => {
  it("leaves focus where it is when the site first loads", () => {
    // Arrange
    const entry = HOME_PATH;

    // Act
    drawAt(entry);

    // Assert
    expect(document.body).toHaveFocus();
  });

  it("takes no focus for itself when the reader comes from another page: the layout decides that", async () => {
    // Arrange
    const user = userEvent.setup();
    drawAt(ELSEWHERE);
    const link = screen.getByRole("button", { name: "Go home" });

    // Act
    await user.click(link);

    // Assert: the page is drawn, and has moved the focus nowhere
    expect(address().path).toBe(HOME_PATH);
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveFocus();
    expect(screen.getByRole("main")).not.toContainElement(focused());
  });

  it("keeps a heading the layout can send focus to: the skip link and an arrival both look for it", () => {
    // Arrange
    drawAt();

    // Act
    const [heading] = elementsIn(document, "#main h1[tabindex]");
    heading.focus();

    // Assert
    expect(heading).toBe(screen.getByRole("heading", { level: 1 }));
    expect(heading).toHaveAttribute("tabindex", "-1");
    expect(heading).toHaveFocus();
  });
});
