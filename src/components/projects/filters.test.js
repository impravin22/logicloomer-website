import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter, MemoryRouter, useLocation, useNavigationType } from "react-router-dom";
import { ThemeProvider } from "styled-components";
import theme from "../Themes";
import WorkIndex from "./WorkIndex";
import { ALL, readWorkQuery, searchFor } from "./useWorkQuery";
import { CATEGORIES, PROJECTS, inCategory } from "./projects";
import { BASENAME } from "../../navigation/routes";
import { elementsIn, withId } from "../../domTestKit";

// All work: every project as a card, the chips that filter it by domain, and
// the button that shows the whole list. What the reader chose is kept in the
// address, so a return to the page finds it as it was left.

const FIRST_ON_A_PHONE = 4;
const FIRST_ON_A_WIDE_SCREEN = 6;
const ORIGINAL_MATCH_MEDIA = window.matchMedia;
const ORIGINAL_ADDRESS = window.location.href;

// Answers every min-width question the way a screen of that kind would.
const screenIs = (kind) => {
  window.matchMedia = (query) => ({ ...ORIGINAL_MATCH_MEDIA(query), matches: kind === "wide" });
};

// What the router holds, written where a test can read it. A plain span: an
// output element would be a second status line.
const Probe = () => {
  const location = useLocation();
  const type = useNavigationType();
  return (
    <span
      data-testid="address"
      data-path={location.pathname}
      data-search={location.search}
      data-hash={location.hash}
      data-type={type}
      data-state={JSON.stringify(location.state)}
    />
  );
};

const drawAt = (entry = "/", props = {}) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <ThemeProvider theme={theme}>
        <WorkIndex {...props} />
        <Probe />
      </ThemeProvider>
    </MemoryRouter>
  );

const address = () => screen.getByTestId("address").dataset;
const chips = () => within(screen.getByRole("group", { name: "Filter the work by domain" })).getAllByRole("button");
const chip = (name) => within(screen.getByRole("group", { name: "Filter the work by domain" })).getByRole("button", { name });
const pressed = () => chips().filter((button) => button.getAttribute("aria-pressed") === "true").map((button) => button.textContent);
// The titles of the cards drawn, in order.
const shownTitles = () => screen.queryAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
const titlesOf = (projects) => projects.map((project) => project.title);
const status = () => screen.getByRole("status");
// The list the cards are drawn in: the one the Show all button controls.
const cardList = () => withId("all-work-list");
const labelOf = (id) => CATEGORIES.find((category) => category.id === id).label;
// The work with one domain emptied, so its chip matches nothing.
const withNoneIn = (id) => PROJECTS.filter((project) => project.category !== id);

afterEach(() => {
  window.matchMedia = ORIGINAL_MATCH_MEDIA;
  window.history.replaceState(null, "", ORIGINAL_ADDRESS);
});

describe("The filter chips", () => {
  it("are a named group of toggle buttons: All, then every domain in the data's order", () => {
    // Arrange
    const expected = ["All", ...CATEGORIES.map((category) => category.label)];

    // Act
    drawAt();

    // Assert
    expect(chips().map((button) => button.textContent)).toEqual(expected);
    chips().forEach((button) => {
      expect(button).toHaveAttribute("type", "button");
      expect(["true", "false"]).toContain(button.getAttribute("aria-pressed"));
    });
  });

  it("start with All pressed and no other", () => {
    // Arrange
    const entry = "/";

    // Act
    drawAt(entry);

    // Assert
    expect(pressed()).toEqual(["All"]);
  });

  it("carry their icons as decoration, so each is named by its words alone", () => {
    // Arrange
    drawAt();

    // Act
    const icons = chips().map((button) => within(button).getByRole("img", { hidden: true }));

    // Assert
    icons.forEach((icon) => expect(icon).toHaveAttribute("aria-hidden", "true"));
    expect(icons.slice(1).map((icon) => icon.getAttribute("data-icon"))).toEqual(CATEGORIES.map((category) => category.icon));
    expect(chip("Agents and LLMs")).toBeInTheDocument();
  });

  it("press one chip at a time, and show that domain's projects and no others", async () => {
    // Arrange
    const user = userEvent.setup();
    screenIs("wide");
    drawAt();

    // Act
    await user.click(chip(labelOf("agents")));

    // Assert
    expect(pressed()).toEqual([labelOf("agents")]);
    expect(shownTitles()).toEqual(titlesOf(inCategory("agents")));
    expect(chip(labelOf("agents"))).toHaveFocus();
  });

  it("are worked from the keyboard, with Enter and with Space", async () => {
    // Arrange
    const user = userEvent.setup();
    drawAt();
    chip(labelOf("vision")).focus();

    // Act
    await user.keyboard("{Enter}");
    const afterEnter = pressed();
    chip("All").focus();
    await user.keyboard(" ");

    // Assert
    expect(afterEnter).toEqual([labelOf("vision")]);
    expect(pressed()).toEqual(["All"]);
  });

  it("tell a screen reader how many projects the filter left, in one status line", async () => {
    // Arrange
    const user = userEvent.setup();
    screenIs("wide");
    drawAt();
    const before = status().textContent;

    // Act
    await user.click(chip(labelOf("agents")));
    const many = status().textContent;
    await user.click(chip(labelOf("infra")));

    // Assert
    expect(before).toBe(`Showing ${FIRST_ON_A_WIDE_SCREEN} of ${PROJECTS.length} projects.`);
    expect(many).toBe(`${inCategory("agents").length} projects in ${labelOf("agents")}.`);
    expect(inCategory("infra")).toHaveLength(1);
    expect(status()).toHaveTextContent(`1 project in ${labelOf("infra")}.`);
    expect(status()).toHaveAttribute("aria-live", "polite");
  });
});

describe("The filter and the address", () => {
  it("writes the pressed domain into the address, in place of the entry it is on", async () => {
    // Arrange
    const user = userEvent.setup();
    drawAt("/");

    // Act
    await user.click(chip(labelOf("agents")));

    // Assert
    expect(address().search).toBe("?filter=agents");
    expect(address().path).toBe("/");
    expect(address().type).toBe("REPLACE");
  });

  it("takes the filter out of the address when All is pressed", async () => {
    // Arrange
    const user = userEvent.setup();
    drawAt("/?filter=agents");

    // Act
    await user.click(chip("All"));

    // Assert
    expect(address().search).toBe("");
    expect(pressed()).toEqual(["All"]);
  });

  it.each(CATEGORIES.map((category) => [category.id, category.label]))(
    "reads ?filter=%s from the address and presses %s",
    (id, label) => {
      // Arrange
      const entry = `/?filter=${id}`;

      // Act
      drawAt(entry);

      // Assert
      expect(pressed()).toEqual([label]);
      expect(shownTitles()).toEqual(titlesOf(inCategory(id)));
    }
  );

  it("keeps what the entry already holds: its state, its fragment and any other query", async () => {
    // Arrange
    const user = userEvent.setup();
    const state = { scrollY: 480, focusId: "card-all-mcp-gateway" };
    drawAt({ pathname: "/", search: "?ref=cv", hash: "#all-work", state });

    // Act
    await user.click(chip(labelOf("data")));

    // Assert
    expect(address().search).toBe("?ref=cv&filter=data");
    expect(address().hash).toBe("#all-work");
    expect(JSON.parse(address().state)).toEqual(state);
  });

  it("keeps the closing slash of the site's folder when it writes the address", async () => {
    // Arrange: the site as it is served, under its folder
    const user = userEvent.setup();
    window.history.replaceState(null, "", `${BASENAME}/`);
    render(
      <BrowserRouter basename={BASENAME}>
        <ThemeProvider theme={theme}>
          <WorkIndex />
        </ThemeProvider>
      </BrowserRouter>
    );

    // Act
    await user.click(chip(labelOf("agents")));

    // Assert: a relative link on the page still resolves inside the folder
    expect(window.location.pathname).toBe(`${BASENAME}/`);
    expect(window.location.search).toBe("?filter=agents");
    expect(new URL("./map/", window.location.href).pathname).toBe(`${BASENAME}/map/`);
  });
});

describe("A filter value the page does not know", () => {
  let alertSpy;

  beforeEach(() => {
    alertSpy = jest.spyOn(window, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  it.each([
    ["markup", "?filter=%3Cscript%3Ealert(1)%3C%2Fscript%3E"],
    ["an image tag", "?filter=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E"],
    ["a script address", "?filter=javascript:alert(1)"],
    ["a key every object has", "?filter=__proto__"],
    ["another key every object has", "?filter=constructor"],
    ["a domain in the wrong case", "?filter=AGENTS"],
    ["a domain with a space after it", "?filter=agents%20"],
    ["nothing", "?filter="],
    ["a list", "?filter[]=agents"],
    ["a very long value", `?filter=${"a".repeat(5000)}`],
    ["text that is not valid percent-encoding", "?filter=%E0%A4%A"],
  ])("is ignored when it is %s: All stays pressed and the whole list is drawn", (what, search) => {
    // Arrange
    screenIs("wide");

    // Act
    const view = drawAt(`/${search}`);

    // Assert
    expect(pressed()).toEqual(["All"]);
    expect(shownTitles()).toEqual(titlesOf(PROJECTS.slice(0, FIRST_ON_A_WIDE_SCREEN)));
    expect(elementsIn(view.container, "script, img, [onerror]")).toEqual([]);
    expect(view.container.textContent).not.toMatch(/alert\(1\)/);
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("takes the first value when the address gives the filter twice", () => {
    // Arrange
    const entry = "/?filter=vision&filter=agents";

    // Act
    drawAt(entry);

    // Assert
    expect(pressed()).toEqual([labelOf("vision")]);
  });

  it("drops a hostile filter from the address the first time the reader presses a chip", async () => {
    // Arrange
    const user = userEvent.setup();
    drawAt("/?filter=%3Cscript%3Ealert(1)%3C%2Fscript%3E");

    // Act
    await user.click(chip(labelOf("vision")));

    // Assert
    expect(address().search).toBe("?filter=vision");
  });

  it.each([
    ["true", "?all=true"],
    ["yes", "?all=yes"],
    ["nothing", "?all="],
    ["markup", "?all=%3Cb%3E1%3C%2Fb%3E"],
    ["two", "?all=2"],
  ])("shows the short list when the address asks for the whole one with %s", (what, search) => {
    // Arrange
    screenIs("phone");

    // Act
    drawAt(`/${search}`);

    // Assert
    expect(shownTitles()).toHaveLength(FIRST_ON_A_PHONE);
    expect(screen.getByRole("button", { name: `Show all ${PROJECTS.length} projects` })).toBeInTheDocument();
  });
});

describe("A filter that matches nothing", () => {
  const drawEmpty = () => drawAt("/?filter=infra", { projects: withNoneIn("infra") });

  it("says in words what is missing, under a heading, with no card", () => {
    // Arrange
    const projects = withNoneIn("infra");

    // Act
    drawAt("/?filter=infra", { projects });

    // Assert
    expect(projects.length).toBeLessThan(PROJECTS.length);
    expect(screen.getByRole("heading", { level: 3, name: "No projects under Infrastructure yet." })).toBeInTheDocument();
    expect(screen.getByText("Every other domain has work to show.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(pressed()).toEqual([labelOf("infra")]);
    expect(status()).toHaveTextContent("No projects under Infrastructure.");
  });

  it("offers the way back to everything, which presses All and clears the address", async () => {
    // Arrange
    const user = userEvent.setup();
    drawEmpty();

    // Act
    await user.click(screen.getByRole("button", { name: "Show all work" }));

    // Assert
    expect(pressed()).toEqual(["All"]);
    expect(address().search).toBe("");
    expect(screen.queryByRole("heading", { name: /^No projects under/ })).not.toBeInTheDocument();
    expect(shownTitles().length).toBeGreaterThan(0);
  });

  it("moves focus to the All chip when the way back is taken, since its own button goes", async () => {
    // Arrange
    const user = userEvent.setup();
    drawEmpty();

    // Act
    await user.click(screen.getByRole("button", { name: "Show all work" }));

    // Assert
    expect(screen.queryByRole("button", { name: "Show all work" })).not.toBeInTheDocument();
    expect(chip("All")).toHaveFocus();
  });

  it("shows no empty message while every domain has work, as the page's own data does", () => {
    // Arrange
    const empty = CATEGORIES.filter((category) => inCategory(category.id).length === 0);

    // Act
    drawAt();

    // Assert
    expect(empty).toEqual([]);
    expect(screen.queryByRole("button", { name: "Show all work" })).not.toBeInTheDocument();
  });

  it("says there is no work at all when it is given none, and offers no filter that would find some", () => {
    // Arrange
    const projects = [];

    // Act
    drawAt("/", { projects });

    // Assert
    expect(screen.getByRole("heading", { level: 2, name: "All work" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "No projects yet." })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show all work" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("Show all", () => {
  it("draws four cards on a phone, then a button that says how many there are", () => {
    // Arrange
    screenIs("phone");

    // Act
    drawAt();
    const more = screen.getByRole("button", { name: `Show all ${PROJECTS.length} projects` });

    // Assert
    expect(shownTitles()).toEqual(titlesOf(PROJECTS.slice(0, FIRST_ON_A_PHONE)));
    expect(more).toHaveAttribute("aria-controls", cardList().id);
  });

  it("says what the button does in its own words, which change, and not in a state as well", async () => {
    // Arrange
    const user = userEvent.setup();
    screenIs("phone");
    drawAt();
    const more = screen.getByRole("button", { name: `Show all ${PROJECTS.length} projects` });

    // Act
    const before = more.hasAttribute("aria-expanded");
    await user.click(more);
    const fewer = screen.getByRole("button", { name: "Show fewer projects" });

    // Assert: a name that changes and a state that changes would say it twice
    expect(before).toBe(false);
    expect(fewer).not.toHaveAttribute("aria-expanded");
    expect(fewer).toHaveAttribute("aria-controls", cardList().id);
  });

  it("leaves the list of cards unnamed: the region around it already says All work", () => {
    // Arrange
    screenIs("wide");

    // Act
    drawAt();
    const region = screen.getByRole("region", { name: "All work" });

    // Assert
    expect(region).toContainElement(cardList());
    expect(cardList()).toHaveAttribute("role", "list");
    expect(cardList()).not.toHaveAttribute("aria-labelledby");
    expect(cardList()).not.toHaveAttribute("aria-label");
  });

  it("draws six cards on a wide screen before the button", () => {
    // Arrange
    screenIs("wide");

    // Act
    drawAt();

    // Assert
    expect(shownTitles()).toEqual(titlesOf(PROJECTS.slice(0, FIRST_ON_A_WIDE_SCREEN)));
    expect(screen.getByRole("button", { name: `Show all ${PROJECTS.length} projects` })).toBeInTheDocument();
  });

  it("draws every project when pressed, writes that into the address, and keeps focus", async () => {
    // Arrange
    const user = userEvent.setup();
    screenIs("phone");
    drawAt();

    // Act
    await user.click(screen.getByRole("button", { name: `Show all ${PROJECTS.length} projects` }));
    const fewer = screen.getByRole("button", { name: "Show fewer projects" });

    // Assert
    expect(shownTitles()).toEqual(titlesOf(PROJECTS));
    expect(address().search).toBe("?all=1");
    expect(address().type).toBe("REPLACE");
    expect(fewer).toHaveFocus();
    expect(status()).toHaveTextContent(`Showing all ${PROJECTS.length} projects.`);
  });

  it("goes back to the short list when pressed again, and takes it out of the address", async () => {
    // Arrange
    const user = userEvent.setup();
    screenIs("phone");
    drawAt("/?all=1");

    // Act
    await user.click(screen.getByRole("button", { name: "Show fewer projects" }));

    // Assert
    expect(shownTitles()).toHaveLength(FIRST_ON_A_PHONE);
    expect(address().search).toBe("");
  });

  it("is read from the address, so a reader who comes back finds the whole list and their card in it", () => {
    // Arrange
    screenIs("phone");
    const last = PROJECTS[PROJECTS.length - 1];

    // Act
    drawAt("/?all=1");

    // Assert
    expect(shownTitles()).toEqual(titlesOf(PROJECTS));
    expect(screen.getByRole("link", { name: last.title })).toHaveAttribute("id", `card-all-${last.slug}`);
  });

  it("lists the whole of the work newest first, as the data orders it, with the undated builds last", () => {
    // Arrange
    screenIs("wide");
    const startOf = (title) => Number.parseInt(PROJECTS.find((project) => project.title === title).year || "0", 10);

    // Act
    drawAt("/?all=1");
    const years = shownTitles().map(startOf);

    // Assert
    expect(shownTitles()).toEqual(titlesOf(PROJECTS));
    expect(years).toEqual([...years].sort((a, b) => b - a));
    expect(years[0]).toBeGreaterThan(years[years.length - 1]);
  });

  it("holds beside a filter: the address carries both, and All comes back whole", async () => {
    // Arrange
    const user = userEvent.setup();
    screenIs("phone");
    drawAt("/?filter=agents&all=1");
    const filtered = shownTitles();

    // Act
    await user.click(chip("All"));

    // Assert
    expect(filtered).toEqual(titlesOf(inCategory("agents")));
    expect(address().search).toBe("?all=1");
    expect(shownTitles()).toEqual(titlesOf(PROJECTS));
  });

  it("is left out under a domain's filter, which draws all of that domain", () => {
    // Arrange
    screenIs("phone");
    const data = inCategory("data");

    // Act
    drawAt("/?filter=data");

    // Assert
    expect(data.length).toBeGreaterThan(FIRST_ON_A_PHONE);
    expect(shownTitles()).toEqual(titlesOf(data));
    expect(screen.queryByRole("button", { name: /^Show (all|fewer)/ })).not.toBeInTheDocument();
  });

  it("is left out when the list is no longer than the short one", () => {
    // Arrange
    screenIs("phone");
    const projects = PROJECTS.slice(0, FIRST_ON_A_PHONE);

    // Act
    drawAt("/", { projects });

    // Assert
    expect(shownTitles()).toEqual(titlesOf(projects));
    expect(screen.queryByRole("button", { name: /^Show (all|fewer)/ })).not.toBeInTheDocument();
    expect(status()).toHaveTextContent(`Showing all ${FIRST_ON_A_PHONE} projects.`);
  });
});

describe("The section", () => {
  it("is a region named All work, with the id the site's links point at", () => {
    // Arrange
    const ui = "/";

    // Act
    drawAt(ui);
    const region = screen.getByRole("region", { name: "All work" });

    // Assert
    expect(region).toHaveAttribute("id", "all-work");
    expect(within(region).getByRole("heading", { level: 2, name: "All work" })).toBeInTheDocument();
    expect(within(region).getByText("Every project, newest first.")).toBeInTheDocument();
  });

  it("gives each card a link id of its own place, so it never repeats one from another section", () => {
    // Arrange
    screenIs("wide");

    // Act
    drawAt("/?all=1");
    const ids = screen.getAllByRole("link").map((link) => link.id);

    // Assert
    expect(ids).toEqual(PROJECTS.map((project) => `card-all-${project.slug}`));
  });

  it("opens a card's page when its link is followed", () => {
    // Arrange
    const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(() => {});
    drawAt("/?filter=agents");
    const [first] = inCategory("agents");

    // Act
    fireEvent.click(screen.getByRole("link", { name: first.title }));

    // Assert
    expect(address().path).toBe(`/work/${first.slug}/`);
    scrollTo.mockRestore();
  });
});

describe("readWorkQuery", () => {
  it("reads nothing asked for as All and both lists short", () => {
    // Arrange
    const search = "";

    // Act
    const read = readWorkQuery(search);

    // Assert
    expect(read).toEqual({ filter: ALL, full: { all: false, open: false } });
  });

  it("reads a known domain and the two lists shown in full", () => {
    // Arrange
    const search = "?filter=vision&all=1&open=1";

    // Act
    const read = readWorkQuery(search);

    // Assert
    expect(read).toEqual({ filter: "vision", full: { all: true, open: true } });
  });

  it.each([null, undefined, 42, {}, "?filter", "filter=agents&&&", "?%%%"])("does not throw on %p", (search) => {
    // Arrange
    const read = () => readWorkQuery(search);

    // Act
    const result = read();

    // Assert
    expect(read).not.toThrow();
    expect(CATEGORIES.map((category) => category.id).concat(ALL)).toContain(result.filter);
  });

  it("checks the filter against the domains it is given", () => {
    // Arrange
    const categories = [{ id: "only", label: "Only", icon: "cubes" }];

    // Act
    const known = readWorkQuery("?filter=only", categories);
    const unknown = readWorkQuery("?filter=agents", categories);

    // Assert
    expect(known.filter).toBe("only");
    expect(unknown.filter).toBe(ALL);
  });
});

describe("searchFor", () => {
  it("writes nothing for All and both lists short", () => {
    // Arrange
    const state = { filter: ALL, full: { all: false, open: false } };

    // Act
    const search = searchFor("", state);

    // Assert
    expect(search).toBe("");
  });

  it("writes what is chosen, and reads back to the same choice", () => {
    // Arrange
    const state = { filter: "data", full: { all: true, open: true } };

    // Act
    const search = searchFor("", state);

    // Assert
    expect(search).toBe("?filter=data&all=1&open=1");
    expect(readWorkQuery(search)).toEqual(state);
  });

  it("replaces its own keys and leaves the others as they are", () => {
    // Arrange
    const before = "?filter=%3Cscript%3E&ref=cv&all=yes&open=1";

    // Act
    const search = searchFor(before, { filter: "agents", full: { all: false, open: false } });

    // Assert
    expect(search).toBe("?ref=cv&filter=agents");
  });
});
