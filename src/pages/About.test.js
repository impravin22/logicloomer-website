import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "styled-components";
import theme, { THEMES } from "../components/Themes";
import AreasOfWork, { DOMAINS, INTRO as SHARED_INTRO } from "../components/AreasOfWork";
import Roles, { ROLES } from "../components/Roles";
import { ICON_NAMES } from "../components/ui/Icon";
import { CV_URL, MAP_URL } from "../components/site";
import { ABOUT_PATH, SITE_TITLE, pageTitle } from "../navigation/routes";
import { elementsIn, enclosing, focused } from "../domTestKit";
import { dashesIn, internalNamesIn, mockScrolling, probe, renderSite, styleOf } from "./pageTestKit";

// The about page: who is speaking, the six areas of the work, the four roles,
// and the two ways on (the CV and the map).

const INTRO =
  "Now I lead a forward-deployed AI pod: we sit with a team, find where the work stalls, and ship the fix into their day. Before that I was sole architect of an enterprise AI platform 1,300+ people use every day.";
const MAP_NOTE = "Eight checkpoints from 2018 to 2026, on a map you can walk.";
// The words a screen reader adds sit in their own element, so the name may
// be computed with a space before the comma.
const CV_LINK = /^Read the CV\s?, opens in a new tab$/;
const MAP_LINK = "See the graphical route";
const WHAT_I_DO = "What I do";
const WHERE_I_HAVE_BEEN = /^Where I.ve been$/;

const AREA_ICONS = {
  "Forward deployment": "users-gear",
  "AI architecture": "sitemap",
  "LLM engineering": "brain",
  "Vision & ML": "eye",
  "Optimisation & infra": "gauge-high",
  "Security & safety": "shield-halved",
};

const heading = () => screen.getByRole("heading", { level: 1 });
const areas = () => screen.getByRole("region", { name: WHAT_I_DO });
const roles = () => screen.getByRole("region", { name: WHERE_I_HAVE_BEEN });
const entriesOf = (region) => within(within(region).getByRole("list")).getAllByRole("listitem");
const withTheme = (ui, palette = theme) => render(<ThemeProvider theme={palette}>{ui}</ThemeProvider>);

describe("The about page", () => {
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

  describe("its head", () => {
    it("has one h1, About, inside the one main landmark", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const headings = screen.getAllByRole("heading", { level: 1 });
      const mains = screen.getAllByRole("main");

      // Assert
      expect(headings).toHaveLength(1);
      expect(headings[0]).toHaveTextContent(/^About$/);
      expect(mains).toHaveLength(1);
      expect(mains[0]).toHaveAttribute("id", "main");
      expect(mains[0]).toContainElement(headings[0]);
    });

    it("names the page About in the tab", () => {
      // Arrange
      const expected = pageTitle("About");

      // Act
      renderSite({ entries: [ABOUT_PATH] });

      // Assert
      expect(expected).toBe("About | Pravy");
      expect(document.title).toBe(expected);
    });

    it("says who is speaking, in the approved words", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const intro = screen.getByText(INTRO);

      // Assert
      expect(intro.tagName).toBe("P");
      expect(enclosing(heading(), "header")).toContainElement(intro);
    });

    it("takes those words from the one place the site keeps them, which the home page reads too", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const [intro] = elementsIn(enclosing(heading(), "header"), "p");

      // Assert
      expect(SHARED_INTRO).toBe(INTRO);
      expect(intro).toHaveTextContent(SHARED_INTRO);
    });

    it("leads with the role held now, not the one before it", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const said = screen.getByRole("main").textContent;

      // Assert
      expect(SHARED_INTRO).toMatch(/^Now I lead a forward-deployed AI pod/);
      expect(said).not.toMatch(/most recently I was sole architect/i);
    });

    it("links the CV in a new tab, and says so", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const cv = screen.getByRole("link", { name: CV_LINK });

      // Assert
      expect(cv).toHaveAttribute("href", CV_URL);
      expect(cv).toHaveAttribute("target", "_blank");
      expect(cv.rel.split(" ").sort()).toEqual(["noopener", "noreferrer"]);
    });

    it("links the map in the same tab, with a line on what it is", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const map = screen.getByRole("link", { name: MAP_LINK });

      // Assert
      expect(map).toHaveAttribute("href", MAP_URL);
      expect(map).not.toHaveAttribute("target");
      expect(screen.getByText(MAP_NOTE)).toBeInTheDocument();
    });

    it("takes both addresses from the site's own list, so they move when it does", () => {
      // Arrange
      const addresses = [CV_URL, MAP_URL];

      // Act
      const usable = addresses.filter((address) => typeof address === "string" && address.length > 0);

      // Assert
      expect(usable).toHaveLength(2);
      expect(CV_URL).toMatch(/Pravy_CV\.pdf$/);
      expect(MAP_URL).toMatch(/map\/$/);
    });

    it("reaches the CV, then the map, by the Tab key, and nothing before them", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      await user.tab();
      const first = focused();
      await user.tab();
      const second = focused();

      // Assert
      expect(first).toHaveAccessibleName(CV_LINK);
      expect(second).toHaveAccessibleName(MAP_LINK);
    });
  });

  describe("What I do", () => {
    it("is a section under its own h2, with the line that goes with it", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const section = areas();

      // Assert
      expect(within(section).getByRole("heading", { level: 2 })).toHaveTextContent(WHAT_I_DO);
      expect(within(section).getByText("The layers I actually own.")).toBeInTheDocument();
    });

    it("lists the six areas in the site's order, each under an h3", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const names = within(areas())
        .getAllByRole("heading", { level: 3 })
        .map((item) => item.textContent);

      // Assert
      expect(names).toEqual(DOMAINS.map((area) => area.term));
      expect(names).toHaveLength(6);
    });

    it("starts the list with forward deployment, ahead of AI architecture", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const [first, second] = within(areas())
        .getAllByRole("heading", { level: 3 })
        .map((item) => item.textContent);

      // Assert
      expect(first).toBe("Forward deployment");
      expect(second).toBe("AI architecture");
      expect(DOMAINS.map((area) => area.term)).toEqual(Object.keys(AREA_ICONS));
    });

    it("counts the smart-manufacturing models among the vision and ML work", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const vision = entriesOf(areas()).find((entry) => within(entry).queryByRole("heading", { level: 3, name: "Vision & ML" }));

      // Assert
      expect(vision).toHaveTextContent(/smart-manufacturing models deployed in the plant/);
    });

    it.each(Object.entries(AREA_ICONS))("draws %s with its icon, hidden from screen readers", (term, icon) => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const name = within(areas()).getByRole("heading", { level: 3, name: term });
      const drawn = within(name).getByRole("img", { hidden: true });

      // Assert
      expect(drawn).toHaveAttribute("data-icon", icon);
      expect(drawn).toHaveAttribute("aria-hidden", "true");
      expect(name).toHaveAccessibleName(term);
    });

    it("names only icons the site has registered", () => {
      // Arrange
      const named = DOMAINS.map((area) => area.icon);

      // Act
      const unknown = named.filter((icon) => !ICON_NAMES.includes(icon));

      // Assert
      expect(named).toEqual(Object.values(AREA_ICONS));
      expect(unknown).toEqual([]);
    });

    it("sets each area's words under its name, with the strong spans the copy has", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const [deployment, , , , , security] = entriesOf(areas());

      // Assert
      expect(deployment).toHaveTextContent(/^Forward deploymentSit with the team, find the bottleneck in the data/);
      expect(within(deployment).getByText("Claude, Claude Code, MCP").tagName).toBe("B");
      expect(security).toHaveTextContent("I treat internal AI like an external product: full OWASP LLM Top 10, AST validation, ethics gating.");
    });

    it("parts the areas by space alone: no rule, no border on an entry", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const section = areas();
      const drawn = [within(section).getByRole("list"), ...entriesOf(section)];
      const bordered = drawn.filter((item) => Object.keys(styleOf(item)).some((property) => property.startsWith("border")));

      // Assert
      expect(within(section).queryAllByRole("separator")).toHaveLength(0);
      expect(elementsIn(section, "hr")).toEqual([]);
      expect(bordered).toEqual([]);
    });
  });

  describe("Where I have been", () => {
    it("is a section under its own h2", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const section = roles();

      // Assert
      expect(within(section).getByRole("heading", { level: 2 })).toHaveTextContent(WHERE_I_HAVE_BEEN);
    });

    it("lists the four roles newest first, each under an h3 with its place and dates", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const entries = entriesOf(roles());

      // Assert
      expect(entries).toHaveLength(4);
      ROLES.forEach((role, index) => {
        const entry = within(entries[index]);
        expect(entry.getByRole("heading", { level: 3 })).toHaveTextContent(role.title);
        expect(entry.getByText(role.org)).toBeInTheDocument();
        expect(entry.getByText(role.when)).toBeInTheDocument();
      });
    });

    it("carries the two sentences the owner approved for this page", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const words = roles().textContent.replace(/\s+/g, " ");

      // Assert
      expect(words).toContain("the workflow-health read on the Work page all come out of this pod.");
      expect(words).toContain("Sole architect of the enterprise AI platform (Rapid-OKR), plus the evaluation frameworks behind it");
      expect(words).not.toContain("Field notes");
      expect(words).not.toContain("platform above");
    });

    it("puts the pod lead role first, and closes the architect role the month before it starts", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const [lead, architect] = entriesOf(roles());

      // Assert
      expect(within(lead).getByRole("heading", { level: 3 })).toHaveTextContent("Forward Deployment Pod Lead");
      expect(within(lead).getByText("Jul 2026 to now")).toBeInTheDocument();
      expect(within(architect).getByRole("heading", { level: 3 })).toHaveTextContent("Senior AI Systems Architect");
      expect(within(architect).getByText("Mar 2022 to Jun 2026")).toBeInTheDocument();
      expect(within(roles()).queryByText("Mar 2022 to now")).toBeNull();
    });

    it("describes the Neurelli years as smart manufacturing, not only vision", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const neurelli = entriesOf(roles()).find((entry) => within(entry).queryByText("Neurelli"));

      // Assert
      expect(within(neurelli).getByText(/^Smart manufacturing, from factory data to the production line/)).toBeInTheDocument();
      expect(neurelli).toHaveTextContent(/Kubeflow/);
    });

    it("gives every role a range of dates", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const entries = entriesOf(roles());
      const dated = entries.filter((entry) => within(entry).queryByText(/\b(19|20)\d{2}\b.* to /));

      // Assert
      expect(dated).toHaveLength(entries.length);
    });

    it("marks one role as current, and no other", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const current = within(roles()).getAllByText(/ to now$/);

      // Assert
      expect(current).toHaveLength(1);
      expect(current[0]).toHaveTextContent("Jul 2026 to now");
    });
  });

  describe("its outline", () => {
    it("steps down one heading level at a time", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const levels = within(screen.getByRole("main"))
        .getAllByRole("heading")
        .map((item) => Number(item.tagName.slice(1)));
      const jumps = levels.filter((level, index) => index > 0 && level > levels[index - 1] + 1);

      // Assert
      expect(levels).toEqual([1, 2, 3, 3, 3, 3, 3, 3, 2, 3, 3, 3, 3]);
      expect(jumps).toEqual([]);
    });

    it("draws two sections and no more", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const sections = screen.getAllByRole("region");

      // Assert
      expect(sections).toHaveLength(2);
    });
  });

  describe("focus", () => {
    it("moves to the heading when the reader arrives by a link", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ opens: ABOUT_PATH });

      // Act
      await user.click(screen.getByRole("button", { name: "Open the page" }));

      // Assert
      expect(probe()).toMatchObject({ path: ABOUT_PATH, type: "PUSH" });
      expect(heading()).toHaveFocus();
      expect(heading()).toHaveAttribute("tabindex", "-1");
    });

    it("stays where it is when the site first loads on this page", () => {
      // Arrange
      const entries = [ABOUT_PATH];

      // Act
      renderSite({ entries });

      // Assert
      expect(probe().type).toBe("POP");
      expect(heading()).not.toHaveFocus();
    });

    it("stays on the control in hand when the page's own history entry is written to, as it is just before the reader leaves", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ opens: ABOUT_PATH });
      await user.click(screen.getByRole("button", { name: "Open the page" }));
      const control = screen.getByRole("button", { name: "Write on this entry" });

      // Act
      await user.click(control);

      // Assert
      expect(probe()).toMatchObject({ path: ABOUT_PATH, type: "REPLACE", state: { noted: true } });
      expect(control).toHaveFocus();
      expect(heading()).not.toHaveFocus();
    });

    it("is left alone when the link names a part of the page, which is scrolled to", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ opens: `${ABOUT_PATH}#been-h` });

      // Act
      await user.click(screen.getByRole("button", { name: "Open the page" }));

      // Assert
      expect(probe()).toMatchObject({ path: ABOUT_PATH, hash: "#been-h", type: "PUSH" });
      expect(heading()).not.toHaveFocus();
      expect(Element.prototype.scrollIntoView.mock.instances[0]).toHaveAttribute("id", "been-h");
    });

    it("is not taken by the heading when the reader comes back to this page through history", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ entries: [ABOUT_PATH, "/"], index: 1 });

      // Act
      await user.click(screen.getByRole("button", { name: "Browser back" }));

      // Assert
      expect(probe()).toMatchObject({ path: ABOUT_PATH, type: "POP" });
      expect(heading()).not.toHaveFocus();
    });
  });

  describe("what it never shows", () => {
    it("holds no internal name and no dash the site does not write, in its words or its attributes", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const main = screen.getByRole("main");

      // Assert
      expect(main.textContent.length).toBeGreaterThan(1500);
      expect(internalNamesIn(main)).toEqual([]);
      expect(dashesIn(main)).toEqual([]);
    });

    it("writes no address but the two it links", () => {
      // Arrange
      renderSite({ entries: [ABOUT_PATH] });

      // Act
      const links = within(screen.getByRole("main")).getAllByRole("link");

      // Assert
      expect(links.map((link) => link.getAttribute("href"))).toEqual([CV_URL, MAP_URL]);
    });
  });

  describe("in both themes", () => {
    it.each(Object.keys(THEMES))("draws every area and role in the %s theme, in that theme's colours", (name) => {
      // Arrange
      const palette = THEMES[name];

      // Act
      renderSite({ entries: [ABOUT_PATH], theme: palette });
      const [area] = entriesOf(areas());

      // Assert
      expect(entriesOf(areas())).toHaveLength(6);
      expect(entriesOf(roles())).toHaveLength(4);
      expect(styleOf(area, " .words").color).toBe(palette.stone);
      expect(styleOf(area, " .words b").color).toBe(palette.ink);
      expect(styleOf(area, " h3 svg").color).toBe(palette.stone2);
    });
  });
});

describe("The two lists the about page is made of", () => {
  it("draws the areas of work on their own, with no router around them", () => {
    // Arrange
    withTheme(<AreasOfWork />);

    // Act
    const section = screen.getByRole("region", { name: WHAT_I_DO });

    // Assert
    expect(within(section).getAllByRole("heading", { level: 3 })).toHaveLength(DOMAINS.length);
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  it("draws the roles on their own, with no router around them", () => {
    // Arrange
    withTheme(<Roles />);

    // Act
    const section = screen.getByRole("region", { name: WHERE_I_HAVE_BEEN });

    // Assert
    expect(within(section).getAllByRole("heading", { level: 3 }).map((item) => item.textContent)).toEqual(
      ROLES.map((role) => role.title)
    );
  });

  it("keeps every area a term, an icon and a body, and every role a title, a place, dates and a body", () => {
    // Arrange
    const areaFields = ["term", "icon", "body"];
    const roleFields = ["title", "org", "when", "body"];

    // Act
    const thinAreas = DOMAINS.filter((area) => areaFields.some((field) => !area[field]));
    const thinRoles = ROLES.filter((role) => roleFields.some((field) => !role[field]));

    // Assert
    expect(thinAreas).toEqual([]);
    expect(thinRoles).toEqual([]);
  });
});
