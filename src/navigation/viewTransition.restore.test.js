import React from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { RestoreOnReturn } from "./viewTransition";
import { CARD_ID, GATEWAY, Site, TOP, click, motionPreference, probe, setScrollY } from "./viewTransitionTestKit";

// Coming back: on a move through history the reader is put where they were,
// and on the control they used.

describe("RestoreOnReturn", () => {
  const realScrollTo = window.scrollTo;
  const realMatchMedia = window.matchMedia;
  const realScrollIntoView = Element.prototype.scrollIntoView;

  beforeEach(() => {
    window.scrollTo = jest.fn();
    window.matchMedia = motionPreference(false, jest.fn);
    setScrollY(0);
  });

  afterEach(() => {
    window.scrollTo = realScrollTo;
    window.matchMedia = realMatchMedia;
    Element.prototype.scrollIntoView = realScrollIntoView;
  });

  it("puts the reader back where they were, and on the control they used, when they come back", async () => {
    // Arrange
    const user = userEvent.setup();
    setScrollY(480);
    render(<Site />);
    await user.click(screen.getByRole("button", { name: "Open the gateway" }));
    const cardGoneWhileAway = screen.queryByRole("button", { name: "Open the gateway" }) === null;
    window.scrollTo.mockClear();

    // Act
    await user.click(screen.getByRole("button", { name: "Back to all work" }));

    // Assert
    expect(cardGoneWhileAway).toBe(true);
    expect(window.scrollTo).toHaveBeenCalledTimes(1);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 480, left: 0, behavior: "instant" });
    expect(screen.getByRole("button", { name: "Open the gateway" })).toHaveFocus();
  });

  it("focuses the control without letting the browser scroll to it, so the remembered position holds", () => {
    // Arrange
    setScrollY(480);
    render(<Site />);
    const focus = jest.spyOn(HTMLElement.prototype, "focus");
    click("Open the gateway");

    // Act
    click("Browser back");

    // Assert
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(focus.mock.instances[0]).toHaveAttribute("id", CARD_ID);
    focus.mockRestore();
  });

  it("scrolls to the remembered place first, then focuses the control, and scrolls nothing after: the place holds", () => {
    // Arrange
    const order = [];
    Element.prototype.scrollIntoView = jest.fn(() => order.push("scroll into view"));
    setScrollY(799);
    render(<Site />);
    click("Open the gateway");
    window.scrollTo = jest.fn((options) => order.push(["scroll", options.top, options.behavior]));
    const focus = jest.spyOn(HTMLElement.prototype, "focus").mockImplementation(function focusOf(options) {
      order.push(["focus", this.id, options]);
    });

    // Act
    click("Browser back");
    focus.mockRestore();

    // Assert: a focus that scrolled, or a scroll after it, would move the page off the place
    expect(order).toEqual([
      ["scroll", 799, "instant"],
      ["focus", CARD_ID, { preventScroll: true }],
    ]);
  });

  it("comes back to where the page was when it was left, for a page still moving when its card was pressed", () => {
    // Arrange: the browser runs the change a frame or more after the press, and the page moves on meanwhile
    let runChange = null;
    let finish = null;
    document.startViewTransition = jest.fn((change) => {
      runChange = change;
      return { finished: new Promise((resolve) => (finish = resolve)) };
    });
    setScrollY(799);
    render(<Site morph />);
    click("Open the gateway");
    setScrollY(833);
    act(() => runChange());
    window.scrollTo.mockClear();

    // Act
    click("Browser back");

    // Assert: the place the browser's own restoration goes to as well, so the two agree
    expect(window.scrollTo).toHaveBeenCalledTimes(1);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 833, left: 0, behavior: "instant" });
    expect(screen.getByRole("button", { name: "Open the gateway" })).toHaveFocus();
    delete document.startViewTransition;
    return act(async () => finish());
  });

  it("restores on the browser's own Forward as well as on Back", () => {
    // Arrange
    render(<Site />);
    click("Open the gateway");
    setScrollY(250);
    click("Next project");
    click("Browser back");
    click("Browser back");
    window.scrollTo.mockClear();

    // Act
    click("Browser forward");

    // Assert
    expect(probe().path).toBe(GATEWAY);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 250, left: 0, behavior: "instant" });
  });

  it("does nothing on arrival by a link: the new page starts at its top", () => {
    // Arrange
    setScrollY(480);
    render(<Site />);

    // Act
    click("Open the gateway");

    // Assert: the page left is held where it was, and the new one is shown
    // from its top; nothing goes back to a remembered place
    expect(window.scrollTo.mock.calls).toEqual([[{ top: 480, left: 0, behavior: "instant" }], [TOP]]);
  });

  it("does nothing when the reader presses a link to the place they are already at, even on an entry that remembers a position", () => {
    // Arrange: the press writes to the entry in hand and the page stays
    Element.prototype.scrollIntoView = jest.fn();
    const entry = { pathname: "/", hash: "#all-work", state: { scrollY: 300, focusId: CARD_ID } };
    render(<Site entries={[entry]} />);

    // Act
    click("Jump to all work");

    // Assert: the part is shown and focused; the remembered place is not gone back to
    expect(probe()).toEqual({ path: "/", hash: "#all-work", type: "REPLACE", state: { scrollY: 300, focusId: CARD_ID } });
    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Open the gateway" })).not.toHaveFocus();
    expect(screen.getByRole("region", { name: "All work" })).toHaveFocus();
  });

  it("does nothing while a change of page is still on its way: the page being left stays where it is", () => {
    // Arrange: a morph the browser has not run yet
    let finish = null;
    document.startViewTransition = jest.fn(() => ({ finished: new Promise((resolve) => (finish = resolve)) }));
    setScrollY(480);
    render(<Site morph />);

    // Act
    click("Open the gateway");

    // Assert: the page is held where it is, nothing is focused, and the entry is as it was
    expect(probe()).toEqual({ path: "/", hash: "", type: "POP", state: null });
    expect(window.scrollTo.mock.calls).toEqual([[{ top: 480, left: 0, behavior: "instant" }]]);
    expect(screen.getByRole("button", { name: "Open the gateway" }).matches(":focus")).toBe(false);
    delete document.startViewTransition;
    return act(async () => finish());
  });

  it("does nothing when the site first loads, even on an entry that remembers a position", () => {
    // Arrange
    const entry = { pathname: "/", state: { scrollY: 300, focusId: CARD_ID } };

    // Act
    render(<Site entries={[entry]} />);

    // Assert: the browser restores a reloaded page itself
    expect(probe().type).toBe("POP");
    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Open the gateway" })).not.toHaveFocus();
  });

  it("leaves the scroll to the browser on coming back to an entry that remembers nothing", () => {
    // Arrange
    render(<Site entries={["/", GATEWAY]} index={1} />);

    // Act
    click("Browser back");

    // Assert
    expect(probe()).toEqual({ path: "/", hash: "", type: "POP", state: null });
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it.each([
    ["a position that is not a number", { scrollY: "480", focusId: CARD_ID }, true],
    ["a position that is not finite", { scrollY: Number.NaN, focusId: CARD_ID }, true],
    ["a negative position", { scrollY: -40, focusId: CARD_ID }, true],
    ["a control id that is not text", { scrollY: 480, focusId: { id: CARD_ID } }, false],
    ["a control that is no longer on the page", { scrollY: 480, focusId: "card-that-has-gone" }, false],
    ["an entry that is not an object", "scrollY=480", false],
  ])("does not trust %s in an entry", (what, state, focusesCard) => {
    // Arrange
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    render(<Site entries={[{ pathname: "/", state }, GATEWAY]} index={1} />);

    // Act
    click("Browser back");

    // Assert: what can be used is used, the rest is passed over, nothing throws
    const positions = window.scrollTo.mock.calls.map(([options]) => options.top);
    expect(positions.every((top) => Number.isFinite(top) && top >= 0)).toBe(true);
    expect(positions).toEqual(state && state.scrollY === 480 ? [480] : []);
    expect(screen.getByRole("button", { name: "Open the gateway" }).matches(":focus")).toBe(focusesCard);
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("draws nothing itself", () => {
    // Arrange
    const draw = () =>
      render(
        <MemoryRouter>
          <RestoreOnReturn />
        </MemoryRouter>
      );

    // Act
    const { container } = draw();

    // Assert
    expect(container).toBeEmptyDOMElement();
  });
});
