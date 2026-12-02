import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { ThemeProvider } from "styled-components";
import theme from "../Themes";
import Projects, { OpenSource, SelectedWork, Ventures } from "../Projects";
import { PROJECTS, SELECTED, bySlug, inCategory } from "./projects";
import { PLATES } from "../plates/specs";
import { layoutPlate } from "../plates/layout";
import { BASENAME, workPath } from "../../navigation/routes";
import { withId } from "../../domTestKit";

// The work on the home page: the four selected systems large, the whole
// index, the open-source builds and the ventures.

const FIRST_ON_A_PHONE = 4;
const ORIGINAL_MATCH_MEDIA = window.matchMedia;

// Answers every min-width question the way a screen of that kind would.
const screenIs = (kind) => {
  window.matchMedia = (query) => ({ ...ORIGINAL_MATCH_MEDIA(query), matches: kind === "wide" });
};

const Probe = () => <span data-testid="address" data-search={useLocation().search} />;

const drawAt = (entry, ui) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <ThemeProvider theme={theme}>
        {ui}
        <Probe />
      </ThemeProvider>
    </MemoryRouter>
  );

const search = () => screen.getByTestId("address").dataset.search;
const titlesIn = (region) => within(region).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
const titlesOf = (projects) => projects.map((project) => project.title);
const viewBoxAt = (project, density) => {
  const drawn = layoutPlate(PLATES[project.plate], density);
  return `0 0 ${drawn.width} ${drawn.height}`;
};

afterEach(() => {
  window.matchMedia = ORIGINAL_MATCH_MEDIA;
});

describe("Selected work", () => {
  const selected = SELECTED.map(bySlug);

  it("is a region with the id the site's Work links point at", () => {
    // Arrange
    const ui = <SelectedWork />;

    // Act
    drawAt("/", ui);
    const region = screen.getByRole("region", { name: "Selected work" });

    // Assert
    expect(region).toHaveAttribute("id", "work");
    expect(within(region).getByRole("heading", { level: 2, name: "Selected work" })).toBeInTheDocument();
  });

  it("shows the four selected systems, in the data's order, each as one link to its page", () => {
    // Arrange
    const ui = <SelectedWork />;

    // Act
    drawAt("/", ui);
    const links = within(screen.getByRole("region", { name: "Selected work" })).getAllByRole("link");

    // Assert
    expect(selected).toHaveLength(4);
    expect(links.map((link) => link.textContent)).toEqual(titlesOf(selected));
    expect(links.map((link) => link.getAttribute("href"))).toEqual(
      selected.map((project) => `${BASENAME}${workPath(project.slug)}`)
    );
    expect(links.map((link) => link.id)).toEqual(selected.map((project) => `card-selected-${project.slug}`));
  });

  it("leaves its list of cards unnamed: the region around it already says Selected work", () => {
    // Arrange
    const ui = <SelectedWork />;

    // Act
    drawAt("/", ui);
    const region = screen.getByRole("region", { name: "Selected work" });
    const lists = within(region)
      .getAllByRole("list")
      .filter((list) => list.getAttribute("aria-label") !== "Stack");

    // Assert
    expect(lists).toHaveLength(1);
    expect(lists[0]).not.toHaveAttribute("aria-labelledby");
    expect(lists[0]).not.toHaveAttribute("aria-label");
  });

  it("draws each chart in full on a screen wide enough for one, and compact below that", () => {
    // Arrange
    const [first] = selected;
    const chartOf = () => screen.getByRole("img", { name: PLATES[first.plate].label });

    // Act
    screenIs("phone");
    const view = drawAt("/", <SelectedWork />);
    const onPhone = chartOf().getAttribute("viewBox");
    view.unmount();
    screenIs("wide");
    drawAt("/", <SelectedWork />);
    const onWide = chartOf().getAttribute("viewBox");

    // Assert
    expect(onPhone).toBe(viewBoxAt(first, "compact"));
    expect(onWide).toBe(viewBoxAt(first, "full"));
    expect(onWide).not.toBe(onPhone);
  });

  it("draws nothing when it is given no systems", () => {
    // Arrange
    const ui = <SelectedWork projects={[]} />;

    // Act
    drawAt("/", ui);

    // Assert
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });
});

describe("Open source", () => {
  const open = inCategory("open");

  it("is a region of its own, with one line under its heading", () => {
    // Arrange
    const ui = <OpenSource />;

    // Act
    drawAt("/", ui);
    const region = screen.getByRole("region", { name: "Open source" });

    // Assert
    expect(region).toHaveAttribute("id", "open-source");
    expect(within(region).getByText("Builds anyone can read.")).toBeInTheDocument();
  });

  it("shows every build on a wide screen, with no button", () => {
    // Arrange
    screenIs("wide");

    // Act
    drawAt("/", <OpenSource />);
    const region = screen.getByRole("region", { name: "Open source" });

    // Assert
    expect(titlesIn(region)).toEqual(titlesOf(open));
    expect(within(region).getAllByRole("link").map((link) => link.id)).toEqual(open.map((project) => `card-open-${project.slug}`));
    expect(within(region).queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows four builds on a phone, then a button that says how many there are", () => {
    // Arrange
    screenIs("phone");

    // Act
    drawAt("/", <OpenSource />);
    const region = screen.getByRole("region", { name: "Open source" });
    const more = within(region).getByRole("button", { name: `Show all ${open.length} projects` });

    // Assert
    expect(open.length).toBeGreaterThan(FIRST_ON_A_PHONE);
    expect(titlesIn(region)).toEqual(titlesOf(open.slice(0, FIRST_ON_A_PHONE)));
    expect(more).not.toHaveAttribute("aria-expanded");
    expect(more).toHaveAttribute("aria-controls", "open-source-list");
    expect(region).toContainElement(withId("open-source-list"));
  });

  it("leaves its list of cards unnamed: the region around it already says Open source", () => {
    // Arrange
    screenIs("wide");

    // Act
    drawAt("/", <OpenSource />);
    const list = withId("open-source-list");

    // Assert
    expect(list).toHaveAttribute("role", "list");
    expect(list).not.toHaveAttribute("aria-labelledby");
    expect(list).not.toHaveAttribute("aria-label");
  });

  it("shows the rest when the button is pressed, and keeps that in the address", async () => {
    // Arrange
    const user = userEvent.setup();
    screenIs("phone");
    drawAt("/", <OpenSource />);
    const region = screen.getByRole("region", { name: "Open source" });

    // Act
    await user.click(within(region).getByRole("button", { name: `Show all ${open.length} projects` }));
    const fewer = within(region).getByRole("button", { name: "Show fewer projects" });

    // Assert
    expect(titlesIn(region)).toEqual(titlesOf(open));
    expect(search()).toBe("?open=1");
    expect(fewer).not.toHaveAttribute("aria-expanded");
    expect(fewer).toHaveAttribute("aria-controls", "open-source-list");
    expect(fewer).toHaveFocus();
  });

  it("reads the whole list from the address, and leaves All work's own list alone", () => {
    // Arrange
    screenIs("phone");

    // Act
    drawAt("/?open=1", <Projects />);
    const builds = screen.getByRole("region", { name: "Open source" });
    const all = screen.getByRole("region", { name: "All work" });

    // Assert
    expect(titlesIn(builds)).toEqual(titlesOf(open));
    expect(titlesIn(all)).toEqual(titlesOf(PROJECTS.slice(0, FIRST_ON_A_PHONE)));
  });

  it("spells judgement the British way in the builds' own words", () => {
    // Arrange
    screenIs("wide");

    // Act
    drawAt("/", <OpenSource />);
    const region = screen.getByRole("region", { name: "Open source" });

    // Assert
    expect(within(region).getByText(/Judgement in the model, shape held by a Pydantic schema\./)).toBeInTheDocument();
    expect(region).not.toHaveTextContent(/judgment/i);
  });

  it("draws nothing when it is given no builds", () => {
    // Arrange
    const ui = <OpenSource projects={[]} />;

    // Act
    drawAt("/", ui);

    // Assert
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});

describe("Ventures", () => {
  const ventures = inCategory("venture");

  it("is a region with its heading beside the venture's card", () => {
    // Arrange
    const ui = <Ventures />;

    // Act
    drawAt("/", ui);
    const region = screen.getByRole("region", { name: "Ventures" });

    // Assert
    expect(region).toHaveAttribute("id", "ventures");
    expect(within(region).getByRole("heading", { level: 2, name: "Ventures" })).toBeInTheDocument();
    expect(titlesIn(region)).toEqual(titlesOf(ventures));
  });

  it("makes each venture one link to its own page", () => {
    // Arrange
    const [venture] = ventures;

    // Act
    drawAt("/", <Ventures />);
    const links = within(screen.getByRole("region", { name: "Ventures" })).getAllByRole("link");

    // Assert
    expect(links).toHaveLength(ventures.length);
    expect(links[0]).toHaveAttribute("href", `${BASENAME}${workPath(venture.slug)}`);
    expect(links[0]).toHaveAttribute("id", `card-venture-${venture.slug}`);
  });

  it("draws nothing when it is given no ventures", () => {
    // Arrange
    const ui = <Ventures projects={[]} />;

    // Act
    drawAt("/", ui);

    // Assert
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});

describe("The work, together", () => {
  it("runs Selected work, All work, Open source, then Ventures", () => {
    // Arrange
    const ui = <Projects />;

    // Act
    drawAt("/", ui);
    const regions = screen.getAllByRole("region");

    // Assert
    expect(regions.map((region) => region.id)).toEqual(["work", "all-work", "open-source", "ventures"]);
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      "Selected work",
      "All work",
      "Open source",
      "Ventures",
    ]);
  });

  it("titles every project in a heading, once the lists are shown in full", () => {
    // Arrange
    screenIs("wide");

    // Act
    drawAt("/?all=1&open=1", <Projects />);
    const titled = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    const untitled = PROJECTS.filter((project) => !titled.includes(project.title)).map((project) => project.slug);

    // Assert
    expect(PROJECTS.length).toBeGreaterThan(SELECTED.length);
    expect(untitled).toEqual([]);
  });

  it("gives every card link an id of its own, though one project is drawn in more than one list", () => {
    // Arrange
    screenIs("wide");

    // Act
    drawAt("/?all=1", <Projects />);
    const ids = screen.getAllByRole("link").map((link) => link.id);
    const drawnTwice = SELECTED.filter((slug) => ids.filter((id) => id.endsWith(`-${slug}`)).length > 1);

    // Assert
    expect(drawnTwice).toEqual(SELECTED);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => /^card-(selected|all|open|venture)-[a-z0-9-]+$/.test(id))).toBe(true);
  });
});
