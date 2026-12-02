import React from "react";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useSiteNavigation } from "./viewTransition";
import {
  CARD_ID,
  GATEWAY,
  Probe,
  REDUCE,
  Site,
  TOP,
  click,
  endAnyChange,
  mockBrowser,
  motionPreference,
  probe,
  setScrollY,
} from "./viewTransitionTestKit";

// Moving between pages: a plain change of page everywhere, a morph where the
// browser can do one and the reader has not asked for less motion, and the
// way back to the home page. One change at a time, the place the reader is
// already at and the place they leave are in viewTransition.changes.test.js;
// coming back to where the reader was is in viewTransition.restore.test.js;
// real addresses under the published folder are in
// viewTransition.address.test.js; the click handling of an in-app link is in
// viewTransition.inApp.test.js.

const AT_ONCE = { behavior: "instant" };
const allWork = () => screen.getByRole("region", { name: "All work" });

describe("useSiteNavigation", () => {
  let restoreBrowser;
  let consoleError;

  beforeEach(() => {
    restoreBrowser = mockBrowser(jest.fn);
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    restoreBrowser();
    // No test leaves a change of page under way for the next one.
    expect(endAnyChange()).toBe(false);
  });

  describe("open", () => {
    it("pushes the new page, scrolls to its top, and notes that the reader came from the home page", () => {
      // Arrange
      render(<Site />);

      // Act
      click("Open the gateway");

      // Assert
      expect(screen.getByRole("heading", { name: "Case page" })).toBeInTheDocument();
      expect(probe()).toEqual({ path: GATEWAY, hash: "", type: "PUSH", state: { fromHome: true } });
      expect(window.scrollTo).toHaveBeenLastCalledWith(TOP);
    });

    it("runs the change inside a view transition when a morph is asked for and the browser can do one", () => {
      // Arrange
      const seen = {};
      document.startViewTransition = jest.fn((change) => {
        seen.before = screen.getByRole("heading").textContent;
        seen.scrolledBefore = window.scrollTo.mock.calls.length;
        change();
        seen.after = screen.getByRole("heading").textContent;
        seen.scrolledAfter = window.scrollTo.mock.calls.length;
        return {};
      });
      render(<Site morph />);

      // Act
      click("Open the gateway");

      // Assert: the old page is still drawn, and held where it is, when the
      // transition starts; the new one is drawn, at its top, before the change returns
      expect(document.startViewTransition).toHaveBeenCalledTimes(1);
      expect(seen).toEqual({ before: "Home page", scrolledBefore: 1, after: "Case page", scrolledAfter: 2 });
      expect(window.scrollTo).toHaveBeenLastCalledWith(TOP);
      expect(probe()).toEqual({ path: GATEWAY, hash: "", type: "PUSH", state: { fromHome: true } });
    });

    it("leaves the page as it is until the browser runs the change", () => {
      // Arrange
      let change = null;
      document.startViewTransition = jest.fn((callback) => {
        change = callback;
        return {};
      });
      render(<Site morph />);

      // Act
      click("Open the gateway");
      const whileWaiting = screen.getByRole("heading").textContent;
      act(() => change());

      // Assert
      expect(whileWaiting).toBe("Home page");
      expect(screen.getByRole("heading")).toHaveTextContent("Case page");
    });

    it("changes page plainly when the reader has asked for less motion, even where a morph is asked for", () => {
      // Arrange
      document.startViewTransition = jest.fn((change) => change());
      window.matchMedia = motionPreference(true, jest.fn);
      render(<Site morph />);

      // Act
      click("Open the gateway");

      // Assert
      expect(window.matchMedia).toHaveBeenCalledWith(REDUCE);
      expect(document.startViewTransition).not.toHaveBeenCalled();
      expect(probe()).toEqual({ path: GATEWAY, hash: "", type: "PUSH", state: { fromHome: true } });
      expect(window.scrollTo).toHaveBeenCalledWith(TOP);
    });

    it("changes page plainly in a browser with no view transitions", () => {
      // Arrange
      render(<Site morph />);

      // Act
      click("Open the gateway");

      // Assert
      expect(document.startViewTransition).toBeUndefined();
      expect(screen.getByRole("heading", { name: "Case page" })).toBeInTheDocument();
      expect(probe().type).toBe("PUSH");
    });

    it("changes page plainly where the browser cannot say what motion the reader wants", () => {
      // Arrange
      document.startViewTransition = jest.fn((change) => change());
      window.matchMedia = undefined;
      render(<Site morph />);

      // Act
      click("Open the gateway");

      // Assert: with no answer, the calmer way is taken
      expect(document.startViewTransition).not.toHaveBeenCalled();
      expect(probe().path).toBe(GATEWAY);
    });

    it("does not morph unless it is asked to", () => {
      // Arrange
      document.startViewTransition = jest.fn((change) => change());
      render(<Site />);

      // Act
      click("Open with no options");

      // Assert
      expect(document.startViewTransition).not.toHaveBeenCalled();
      expect(probe()).toEqual({ path: GATEWAY, hash: "", type: "PUSH", state: { fromHome: true } });
    });

    it("remembers on the page being left how far down the reader was and which control they used", () => {
      // Arrange
      setScrollY(480);
      render(<Site />);

      // Act
      click("Open the gateway");
      click("Browser back");

      // Assert
      expect(probe()).toEqual({ path: "/", hash: "", type: "POP", state: { scrollY: 480, focusId: CARD_ID } });
    });

    it("remembers no control when none is named", () => {
      // Arrange
      setScrollY(120);
      render(<Site />);

      // Act
      click("Open with no options");
      click("Browser back");

      // Assert
      expect(probe().state).toEqual({ scrollY: 120, focusId: null });
    });

    it("keeps what an entry already knew when it is left again", () => {
      // Arrange
      render(<Site />);
      click("Open the gateway");
      setScrollY(300);

      // Act
      click("Next project");
      click("Browser back");

      // Assert: the case page still knows the reader came from the home page
      expect(probe()).toEqual({ path: GATEWAY, hash: "", type: "POP", state: { fromHome: true, scrollY: 300, focusId: null } });
    });

    it("does not say the reader came from the home page when they came from another page", () => {
      // Arrange
      render(<Site entries={[GATEWAY]} />);

      // Act
      click("Next project");

      // Assert
      expect(probe()).toEqual({ path: "/work/ai-sales/", hash: "", type: "PUSH", state: { fromHome: false } });
    });

    it("scrolls to the part of the page an address names, in place of the top", () => {
      // Arrange
      render(<Site />);
      const section = allWork();

      // Act
      click("Jump to all work");

      // Assert
      expect(probe()).toEqual({ path: "/", hash: "#all-work", type: "PUSH", state: { fromHome: true } });
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
      expect(Element.prototype.scrollIntoView.mock.instances[0]).toBe(section);
      expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it("glides to a part of the page the reader is already on: the style sheet sets how, and stops it for less motion", () => {
      // Arrange
      render(<Site />);

      // Act
      click("Jump to all work");

      // Assert: no behaviour is passed, so the page's own scroll-behavior decides
      expect(Element.prototype.scrollIntoView.mock.calls).toEqual([[]]);
    });

    it("goes at once to a part of another page: a glide down a page just drawn would be caught mid-way by the change", () => {
      // Arrange
      render(<Site entries={[GATEWAY]} />);

      // Act
      click("Back to all work");

      // Assert
      expect(probe().path).toBe("/");
      expect(Element.prototype.scrollIntoView.mock.instances[0]).toBe(allWork());
      expect(Element.prototype.scrollIntoView.mock.calls).toEqual([[AT_ONCE]]);
    });

    it("moves the focus to the part named on the page the reader is already on, as a link within a page does", () => {
      // Arrange
      render(<Site />);
      const opener = screen.getByRole("button", { name: "Jump to all work" });
      opener.focus();

      // Act
      click("Jump to all work");

      // Assert: the next Tab carries on from the part, not from the link pressed
      expect(allWork()).toHaveFocus();
      expect(allWork()).toHaveAttribute("tabindex", "-1");
    });

    it("moves the focus to the part named on the page it opens", () => {
      // Arrange
      render(<Site entries={[GATEWAY]} />);

      // Act
      click("Back to all work");

      // Assert: not left on the body when the link pressed is gone
      expect(allWork()).toHaveFocus();
    });

    it("focuses the part without letting the browser scroll to it: the one scroll is the one it asked for", () => {
      // Arrange
      render(<Site />);
      const focus = jest.spyOn(HTMLElement.prototype, "focus");

      // Act
      click("Jump to all work");
      const calls = focus.mock.calls.map(([options]) => options);
      focus.mockRestore();

      // Assert
      expect(calls).toEqual([{ preventScroll: true }]);
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
    });

    it("moves the focus to the page's heading, and shows the page from its top, when the address names a part it lacks", () => {
      // Arrange
      const Astray = () => {
        const { open } = useSiteNavigation();
        return (
          <button type="button" onClick={() => open("/#nowhere")}>
            Jump nowhere
          </button>
        );
      };
      render(
        <Site entries={[GATEWAY]}>
          <Astray />
        </Site>
      );

      // Act
      click("Jump nowhere");

      // Assert
      expect(probe()).toEqual({ path: "/", hash: "#nowhere", type: "PUSH", state: { fromHome: false } });
      expect(screen.getByRole("heading", { name: "Home page" })).toHaveFocus();
      expect(window.scrollTo).toHaveBeenCalledWith(TOP);
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    });

    it("leaves the focus to the page's own arrival when the address names no part", () => {
      // Arrange
      render(<Site />);
      const focus = jest.spyOn(HTMLElement.prototype, "focus");

      // Act
      click("Open the gateway");
      const calls = focus.mock.calls.length;
      focus.mockRestore();

      // Assert
      expect(probe().path).toBe(GATEWAY);
      expect(calls).toBe(0);
    });

    it.each([
      ["another site", "https://evil.example/"],
      ["another site without a scheme", "//evil.example/x"],
      // eslint-disable-next-line no-script-url -- hostile input under test
      ["a script address", "javascript:alert(1)"],
      ["a relative path", "work/mcp-gateway/"],
      ["a path that climbs", "../x"],
      ["an empty address", ""],
      ["no address", undefined],
      ["a number", -1],
      ["an object with no path", { hash: "#x" }],
      ["an object whose path is another site", { pathname: "//evil.example" }],
      ["a path with a backslash", "/\\evil.example"],
    ])("refuses %s and stays on the page", (what, to) => {
      // Arrange
      const Stray = () => {
        const { open } = useSiteNavigation();
        const [refused, setRefused] = React.useState("");
        const tryIt = () => {
          try {
            open(to);
          } catch (error) {
            setRefused(error.constructor.name);
          }
        };
        return (
          <>
            <button type="button" onClick={tryIt}>
              Stray
            </button>
            <output data-testid="refused">{refused}</output>
          </>
        );
      };
      render(
        <MemoryRouter initialEntries={["/"]}>
          <Stray />
          <Probe />
        </MemoryRouter>
      );

      // Act
      click("Stray");

      // Assert
      expect(screen.getByTestId("refused")).toHaveTextContent("TypeError");
      expect(probe()).toEqual({ path: "/", hash: "", type: "POP", state: null });
      expect(window.scrollTo).not.toHaveBeenCalled();
    });
  });

  describe("back", () => {
    it("goes back one entry when the reader came from the home page, so they land on the card they opened", () => {
      // Arrange
      setScrollY(480);
      render(<Site />);
      click("Open the gateway");
      window.scrollTo.mockClear();

      // Act
      click("Back to all work");

      // Assert: the browser's own back, not a new visit
      expect(probe()).toEqual({ path: "/", hash: "", type: "POP", state: { scrollY: 480, focusId: CARD_ID } });
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    });

    it("leaves the way forward in place after going back", () => {
      // Arrange
      render(<Site />);
      click("Open the gateway");
      click("Back to all work");

      // Act
      click("Browser forward");

      // Assert
      expect(probe().path).toBe(GATEWAY);
      expect(probe().type).toBe("POP");
    });

    it("opens the place given when the reader did not come from the home page", () => {
      // Arrange
      render(<Site entries={[GATEWAY]} />);

      // Act
      click("Back to all work");

      // Assert: a fresh visit, at the part of the page the address names
      expect(screen.getByRole("heading", { name: "Home page" })).toBeInTheDocument();
      expect(probe()).toEqual({ path: "/", hash: "#all-work", type: "PUSH", state: { fromHome: false } });
      expect(Element.prototype.scrollIntoView.mock.instances[0]).toBe(screen.getByText("All work"));
    });

    it("opens the place given from a page reached from another case page", () => {
      // Arrange
      render(<Site />);
      click("Open the gateway");
      click("Next project");

      // Act
      click("Back to all work");

      // Assert
      expect(probe()).toEqual({ path: "/", hash: "#all-work", type: "PUSH", state: { fromHome: false } });
    });

    it.each([["the word true", "true"], ["a number", 1], ["an object", {}]])(
      "does not take %s in an entry for a sign that the reader came from the home page",
      (what, fromHome) => {
        // Arrange
        render(<Site entries={["/", { pathname: GATEWAY, state: { fromHome } }]} index={1} />);

        // Act
        click("Back to all work");

        // Assert
        expect(probe().type).toBe("PUSH");
        expect(probe().hash).toBe("#all-work");
      }
    );
  });
});
