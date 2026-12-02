import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { THEMES } from "../components/Themes";
import { siteHref } from "../components/site";
import { SITE_TITLE, pageTitle } from "../navigation/routes";
import { elementsIn, focused, withId } from "../domTestKit";
import { OPENER_ID, dashesIn, internalNamesIn, leftToTheBrowser, mockScrolling, probe, renderSite } from "./pageTestKit";

// The page a reader gets at an address the site has nothing for: it says so,
// says what to do next, and gives the way to the list of every project.

const HEADING = "No project at this address.";
const NEXT_STEP = "The link may be old, or the project may have moved. Every project is listed under all work.";
const ALL_WORK = "See all work";
const UNKNOWN = "/nowhere/";

const heading = () => screen.getByRole("heading", { level: 1 });
const allWork = () => screen.getByRole("link", { name: ALL_WORK });

describe("The not-found page", () => {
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

  describe("what it says", () => {
    it("has one heading, which says there is no project at this address", () => {
      // Arrange
      renderSite({ entries: [UNKNOWN] });

      // Act
      const headings = screen.getAllByRole("heading", { level: 1 });

      // Assert
      expect(headings).toHaveLength(1);
      expect(headings[0]).toHaveTextContent(HEADING);
    });

    it("says why the reader may be here and where every project is", () => {
      // Arrange
      renderSite({ entries: [UNKNOWN] });

      // Act
      const words = screen.getByText(NEXT_STEP);

      // Assert
      expect(words.tagName).toBe("P");
    });

    it("draws one main landmark, with the id the skip link names", () => {
      // Arrange
      renderSite({ entries: [UNKNOWN] });

      // Act
      const mains = screen.getAllByRole("main");

      // Assert
      expect(mains).toHaveLength(1);
      expect(mains[0]).toHaveAttribute("id", "main");
      expect(mains[0]).toContainElement(heading());
    });

    it("names the page Not found in the tab", () => {
      // Arrange
      const expected = pageTitle("Not found");

      // Act
      renderSite({ entries: [UNKNOWN] });

      // Assert
      expect(expected).toBe("Not found | Pravy");
      expect(document.title).toBe(expected);
    });

    it("offers one action and no other link or button of its own", () => {
      // Arrange
      renderSite({ entries: [UNKNOWN] });

      // Act
      const main = screen.getByRole("main");

      // Assert
      expect(within(main).getAllByRole("link")).toHaveLength(1);
      expect(within(main).queryAllByRole("button")).toHaveLength(0);
    });
  });

  describe("the addresses it answers", () => {
    it.each([
      ["a page that does not exist", "/nowhere/"],
      ["a deeper path", "/work/mcp-gateway/extra/"],
      ["the work folder with no project", "/work/"],
      ["a path with markup in it", "/%3Cscript%3Ealert(1)%3C%2Fscript%3E/"],
      ["a path that climbs out of the site", "/..%2F..%2Fetc%2Fpasswd"],
    ])("is drawn for %s", (what, address) => {
      // Arrange
      const entries = [address];

      // Act
      renderSite({ entries });

      // Assert
      expect(heading()).toHaveTextContent(HEADING);
      expect(document.title).toBe(pageTitle("Not found"));
      expect(elementsIn(document, "script")).toEqual([]);
    });
  });

  describe("the way to all work", () => {
    it("is a link to the list of every project on the home page", () => {
      // Arrange
      renderSite({ entries: [UNKNOWN] });

      // Act
      const link = allWork();

      // Assert
      expect(link).toHaveAttribute("href", siteHref("/#all-work"));
      expect(link.getAttribute("href")).toMatch(/^\/logicloomer-website\/#all-work$/);
      expect(link).not.toHaveAttribute("target");
    });

    it("opens the home page at all work, without a page load", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ entries: [UNKNOWN] });

      // Act
      await user.click(allWork());

      // Assert
      expect(probe()).toMatchObject({ path: "/", hash: "#all-work", type: "PUSH" });
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Home page");
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
      expect(Element.prototype.scrollIntoView.mock.instances[0]).toHaveAttribute("id", "all-work");
    });

    it("can be reached and pressed from the keyboard", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ entries: [UNKNOWN] });

      // Act
      await user.tab();
      const reached = focused();
      await user.keyboard("{Enter}");

      // Assert
      expect(reached).toHaveAccessibleName(ALL_WORK);
      expect(probe()).toMatchObject({ path: "/", hash: "#all-work" });
    });

    it("puts the focus on all work once there: the link pressed is gone, and the focus must not fall to the page", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ entries: [UNKNOWN] });
      await user.tab();

      // Act
      await user.keyboard("{Enter}");
      const part = withId("all-work");

      // Assert
      expect(part).toHaveFocus();
      expect(part).toHaveAttribute("tabindex", "-1");
      expect(document.body).not.toHaveFocus();
    });

    it.each([
      ["the meta key", { metaKey: true }],
      ["the control key", { ctrlKey: true }],
      ["the shift key", { shiftKey: true }],
      ["the middle button", { button: 1 }],
    ])("leaves a click with %s to the browser, which opens a new tab or window", (what, init) => {
      // Arrange
      renderSite({ entries: [UNKNOWN] });

      // Act
      const left = leftToTheBrowser(allWork(), init);

      // Assert
      expect(left).toBe(true);
      expect(probe().path).toBe(UNKNOWN);
    });
  });

  describe("focus", () => {
    it("moves to the heading when the reader arrives by a link", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ opens: UNKNOWN });

      // Act
      await user.click(screen.getByRole("button", { name: "Open the page" }));

      // Assert
      expect(probe()).toMatchObject({ path: UNKNOWN, type: "PUSH" });
      expect(heading()).toHaveFocus();
      expect(heading()).toHaveAttribute("tabindex", "-1");
    });

    it("stays where it is when the site first loads at this address", () => {
      // Arrange
      const entries = [UNKNOWN];

      // Act
      renderSite({ entries });

      // Assert
      expect(probe().type).toBe("POP");
      expect(heading()).not.toHaveFocus();
      expect(document.body).toHaveFocus();
    });

    it("is not taken by the heading when the reader comes back to this page through history", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ opens: UNKNOWN });
      await user.click(screen.getByRole("button", { name: "Open the page" }));
      await user.click(allWork());

      // Act
      await user.click(screen.getByRole("button", { name: "Browser back" }));

      // Assert
      expect(probe()).toMatchObject({ path: UNKNOWN, type: "POP" });
      expect(heading()).not.toHaveFocus();
    });

    it("returns to the control the reader used when they go back to the page before", async () => {
      // Arrange
      const user = userEvent.setup();
      renderSite({ opens: UNKNOWN });
      await user.click(screen.getByRole("button", { name: "Open the page" }));

      // Act
      await user.click(screen.getByRole("button", { name: "Browser back" }));

      // Assert
      expect(probe()).toMatchObject({ path: "/", type: "POP" });
      expect(screen.getByRole("button", { name: "Open the page" })).toHaveFocus();
      expect(screen.getByRole("button", { name: "Open the page" })).toHaveAttribute("id", OPENER_ID);
    });
  });

  describe("what it never shows", () => {
    it("shows the address it was given nowhere on the page", () => {
      // Arrange
      const hostile = "/%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E/";

      // Act
      renderSite({ entries: [hostile] });
      const main = screen.getByRole("main");

      // Assert
      expect(main).not.toHaveTextContent("onerror");
      expect(elementsIn(main, "img")).toEqual([]);
    });

    it("holds no internal name and no dash the site does not write, in its words or its attributes", () => {
      // Arrange
      renderSite({ entries: [UNKNOWN] });

      // Act
      const main = screen.getByRole("main");

      // Assert
      expect(internalNamesIn(main)).toEqual([]);
      expect(dashesIn(main)).toEqual([]);
    });
  });

  describe("in both themes", () => {
    it.each(Object.keys(THEMES))("is drawn whole in the %s theme", (name) => {
      // Arrange
      const theme = THEMES[name];

      // Act
      renderSite({ entries: [UNKNOWN], theme });

      // Assert
      expect(heading()).toHaveTextContent(HEADING);
      expect(allWork()).toBeVisible();
    });
  });
});
