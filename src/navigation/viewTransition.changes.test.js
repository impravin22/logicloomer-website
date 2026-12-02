import React from "react";
import { render, screen } from "@testing-library/react";
import { PAGE_CHANGE_CLASS } from "./routes";
import { useSiteNavigation } from "./viewTransition";
import {
  CARD_ID,
  GATEWAY,
  Site,
  TOP,
  click,
  deferredTransition,
  endAnyChange,
  isChangingPage,
  mockBrowser,
  motionPreference,
  probe,
  search,
  setScrollY,
} from "./viewTransitionTestKit";

// One change of page at a time: a link to the place the reader is already
// at, a second press while a change is still on its way, the mark the
// document carries while one runs, and the place written on the entry that
// is left.

const allWork = () => screen.getByRole("region", { name: "All work" });
const changingPage = isChangingPage;
const heldTransition = () => deferredTransition(jest.fn);

describe("useSiteNavigation, one change at a time", () => {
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

  describe("open, to the place the reader is already at", () => {
    it("adds no entry however often the link is pressed: one step back still leaves the place", () => {
      // Arrange
      render(<Site />);

      // Act
      click("Jump to all work");
      const first = probe().type;
      click("Jump to all work");
      click("Jump to all work");
      const again = probe();
      click("Browser back");

      // Assert
      expect(first).toBe("PUSH");
      expect(again).toEqual({ path: "/", hash: "#all-work", type: "REPLACE", state: { fromHome: true } });
      expect(probe()).toMatchObject({ path: "/", hash: "", type: "POP" });
    });

    it("scrolls to the part again, and puts the focus back on it, each time", () => {
      // Arrange
      render(<Site />);
      click("Jump to all work");
      const opener = screen.getByRole("button", { name: "Jump to all work" });
      opener.focus();

      // Act
      click("Jump to all work");

      // Assert
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(2);
      expect(Element.prototype.scrollIntoView.mock.calls).toEqual([[], []]);
      expect(allWork()).toHaveFocus();
      expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it("keeps what the entry holds, so the way back to the home page still works", () => {
      // Arrange
      const Again = () => {
        const { open } = useSiteNavigation();
        return (
          <button type="button" onClick={() => open(GATEWAY, { morph: true, focusId: "again" })}>
            Open the gateway again
          </button>
        );
      };
      document.startViewTransition = jest.fn((change) => change());
      setScrollY(480);
      render(
        <Site>
          <Again />
        </Site>
      );
      click("Open the gateway");
      document.startViewTransition.mockClear();

      // Act
      click("Open the gateway again");
      const entry = probe();
      click("Back to all work");

      // Assert: no morph and no new entry for a page already shown, and the entry still knows where the reader came from
      expect(entry).toEqual({ path: GATEWAY, hash: "", type: "REPLACE", state: { fromHome: true } });
      expect(document.startViewTransition).not.toHaveBeenCalled();
      expect(probe()).toEqual({ path: "/", hash: "", type: "POP", state: { scrollY: 480, focusId: CARD_ID } });
    });

    it("takes a different query for a different place, and opens it", () => {
      // Arrange
      const Filtered = () => {
        const { open } = useSiteNavigation();
        return (
          <button type="button" onClick={() => open({ pathname: "/", search: "?filter=agents", hash: "#all-work" })}>
            Jump to the agents
          </button>
        );
      };
      render(
        <Site entries={["/#all-work"]}>
          <Filtered />
        </Site>
      );

      // Act
      click("Jump to the agents");
      const opened = { ...probe(), search: search() };
      click("Jump to the agents");

      // Assert
      expect(opened).toMatchObject({ path: "/", search: "?filter=agents", hash: "#all-work", type: "PUSH" });
      expect(probe().type).toBe("REPLACE");
    });
  });

  describe("open, while a change of page is still on its way", () => {
    // A second way to open a page, with a hook of its own, as the nav has beside a card.
    const Chrome = () => {
      const { open } = useSiteNavigation();
      return (
        <button type="button" onClick={() => open("/work/ai-sales/", { morph: true })}>
          Open another project
        </button>
      );
    };

    it("does not queue a second change, nor push the page twice, when the control is pressed again", () => {
      // Arrange
      const transition = heldTransition();
      document.startViewTransition = transition.start;
      setScrollY(480);
      render(<Site morph />);

      // Act
      click("Open the gateway");
      click("Open the gateway");
      transition.runChange();
      const opened = probe();
      click("Browser back");

      // Assert: one transition, one entry, and one step back is the home page
      expect(transition.start).toHaveBeenCalledTimes(1);
      expect(opened).toEqual({ path: GATEWAY, hash: "", type: "PUSH", state: { fromHome: true } });
      expect(probe()).toEqual({ path: "/", hash: "", type: "POP", state: { scrollY: 480, focusId: CARD_ID } });
      return transition.finish();
    });

    it("turns away a second way to another page as well: every link shares the one guard", () => {
      // Arrange
      const transition = heldTransition();
      document.startViewTransition = transition.start;
      render(
        <Site morph>
          <Chrome />
        </Site>
      );

      // Act
      click("Open the gateway");
      click("Open another project");
      click("Jump to all work");
      transition.runChange();

      // Assert
      expect(transition.start).toHaveBeenCalledTimes(1);
      expect(probe().path).toBe(GATEWAY);
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
      return transition.finish();
    });

    it("opens a page again once the change has run, before the transition is over", () => {
      // Arrange
      const transition = heldTransition();
      document.startViewTransition = transition.start;
      render(<Site morph />);
      click("Open the gateway");
      transition.runChange();

      // Act
      click("Next project");

      // Assert
      expect(probe()).toEqual({ path: "/work/ai-sales/", hash: "", type: "PUSH", state: { fromHome: false } });
      return transition.finish();
    });

    it.each([
      ["ends", (transition) => transition.finish()],
      ["is skipped", (transition) => transition.fail()],
    ])("opens a page again once a transition whose change never ran %s", async (what, end) => {
      // Arrange
      const transition = heldTransition();
      document.startViewTransition = transition.start;
      render(
        <Site morph>
          <Chrome />
        </Site>
      );
      click("Open the gateway");

      // Act
      await end(transition);
      click("Open another project");
      transition.runChange();

      // Assert
      expect(transition.start).toHaveBeenCalledTimes(2);
      expect(probe().path).toBe("/work/ai-sales/");
      await transition.finish();
    });

    it("does not stay shut when the browser cannot say when a transition is over", () => {
      // Arrange: a transition with nothing to wait on, whose change never runs
      document.startViewTransition = jest.fn(() => ({}));
      render(
        <Site morph>
          <Chrome />
        </Site>
      );
      click("Open the gateway");
      document.startViewTransition = jest.fn((change) => change());

      // Act
      click("Open another project");

      // Assert
      expect(probe().path).toBe("/work/ai-sales/");
    });

    it("does not stay shut when the browser refuses to start a transition", () => {
      // Arrange
      const refusal = new Error("The browser refused the transition in this test.");
      const Trying = () => {
        const { open } = useSiteNavigation();
        const [refused, setRefused] = React.useState("");
        const tryIt = () => {
          try {
            open(GATEWAY, { morph: true });
          } catch (error) {
            setRefused(error.message);
          }
        };
        return (
          <>
            <button type="button" onClick={tryIt}>
              Try the gateway
            </button>
            <output data-testid="refused">{refused}</output>
          </>
        );
      };
      document.startViewTransition = jest.fn(() => {
        throw refusal;
      });
      render(
        <Site>
          <Trying />
        </Site>
      );

      // Act
      click("Try the gateway");
      const heard = screen.getByTestId("refused").textContent;
      const whileRefused = changingPage();
      delete document.startViewTransition;
      click("Try the gateway");

      // Assert: the failure is heard, and the next press opens the page plainly
      expect(heard).toBe(refusal.message);
      expect(whileRefused).toBe(false);
      expect(probe().path).toBe(GATEWAY);
    });
  });

  describe("open, and how long a change of page takes", () => {
    it("marks the document for as long as a morph runs, so the style sheet can time a change of page apart from a theme switch", async () => {
      // Arrange
      const transition = heldTransition();
      document.startViewTransition = transition.start;
      render(<Site morph />);
      const before = changingPage();

      // Act
      click("Open the gateway");
      const waiting = changingPage();
      transition.runChange();
      const running = changingPage();
      await transition.finish();

      // Assert
      expect(PAGE_CHANGE_CLASS).toBe("changing-page");
      expect({ before, waiting, running, after: changingPage() }).toEqual({
        before: false,
        waiting: true,
        running: true,
        after: false,
      });
    });

    it("takes the mark off when the transition is skipped", async () => {
      // Arrange
      const transition = heldTransition();
      document.startViewTransition = transition.start;
      render(<Site morph />);
      click("Open the gateway");
      transition.runChange();

      // Act
      await transition.fail();

      // Assert
      expect(changingPage()).toBe(false);
    });

    it("leaves the document's other classes as they are", async () => {
      // Arrange
      const transition = heldTransition();
      document.startViewTransition = transition.start;
      document.documentElement.classList.add("kept");
      render(<Site morph />);

      // Act
      click("Open the gateway");
      const during = [...document.documentElement.classList];
      transition.runChange();
      await transition.finish();
      const after = [...document.documentElement.classList];
      document.documentElement.classList.remove("kept");

      // Assert
      expect(during).toEqual(["kept", PAGE_CHANGE_CLASS]);
      expect(after).toEqual(["kept"]);
    });

    it.each([
      ["a plain change of page", false, false],
      ["a reader who asked for less motion", true, true],
    ])("never marks the document for %s", (what, morph, reduce) => {
      // Arrange
      const marks = [];
      document.startViewTransition = jest.fn((change) => change());
      window.matchMedia = motionPreference(reduce, jest.fn);
      const watcher = new MutationObserver((records) => marks.push(...records));
      watcher.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      render(<Site morph={morph} />);

      // Act
      click(morph ? "Open the gateway" : "Open with no options");
      marks.push(...watcher.takeRecords());
      watcher.disconnect();

      // Assert
      expect(probe().path).toBe(GATEWAY);
      expect(document.startViewTransition).not.toHaveBeenCalled();
      expect(marks).toEqual([]);
    });
  });

  describe("open, and the place the reader leaves", () => {
    it("reads how far down the reader is when the page is left, not when the control was pressed", () => {
      // Arrange: a page still moving while the browser gets the change ready
      const transition = heldTransition();
      document.startViewTransition = transition.start;
      setScrollY(799);
      render(<Site morph />);
      click("Open the gateway");

      // Act
      setScrollY(833);
      transition.runChange();
      click("Browser back");

      // Assert: the entry holds the place the browser itself will restore
      expect(probe()).toEqual({ path: "/", hash: "", type: "POP", state: { scrollY: 833, focusId: CARD_ID } });
      return transition.finish();
    });

    it("stops a page that is still gliding as soon as the control is pressed, before the change is asked for", () => {
      // Arrange
      const order = [];
      const transition = heldTransition();
      document.startViewTransition = jest.fn((change) => {
        order.push("change asked for");
        return transition.start(change);
      });
      window.scrollTo = jest.fn((options) => order.push(options));
      setScrollY(713);
      render(<Site morph />);

      // Act
      click("Open the gateway");
      const beforeTheChange = [...order];
      transition.runChange();

      // Assert: a glide left running would carry on down the page just opened
      expect(beforeTheChange).toEqual([{ top: 713, left: 0, behavior: "instant" }, "change asked for"]);
      expect(order[order.length - 1]).toEqual(TOP);
      return transition.finish();
    });

    it("stops the page before a plain change as well, then shows the new page from its top", () => {
      // Arrange
      setScrollY(713);
      render(<Site />);

      // Act
      click("Open with no options");

      // Assert
      expect(window.scrollTo.mock.calls).toEqual([[{ top: 713, left: 0, behavior: "instant" }], [TOP]]);
    });

    it("does not stop the page for a link to the place the reader is already at: it glides to the part again", () => {
      // Arrange
      render(<Site entries={["/#all-work"]} />);
      setScrollY(713);

      // Act
      click("Jump to all work");

      // Assert
      expect(window.scrollTo).not.toHaveBeenCalled();
      expect(Element.prototype.scrollIntoView.mock.calls).toEqual([[]]);
    });

    it("writes nothing on the entry until the page is left", () => {
      // Arrange
      const transition = heldTransition();
      document.startViewTransition = transition.start;
      setScrollY(480);
      render(<Site morph />);

      // Act
      click("Open the gateway");
      const whileWaiting = probe();
      transition.runChange();

      // Assert
      expect(whileWaiting).toEqual({ path: "/", hash: "", type: "POP", state: null });
      return transition.finish();
    });
  });
});
