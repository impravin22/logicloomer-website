import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { inApp } from "./viewTransition";

// The click handling of an in-app link: a plain click is handled in place,
// and every click meant for the browser is left to it.

describe("inApp", () => {
  const press = (init = {}) => {
    const handler = jest.fn();
    const onClick = inApp(handler);
    const followed = jest.fn((event) => event.preventDefault());
    render(
      // The outer handler stands in for the browser following the link.
      <div onClick={(event) => (event.defaultPrevented ? null : followed(event))}>
        <a href="/work/mcp-gateway/" onClick={onClick}>
          One-Login MCP Gateway
        </a>
      </div>
    );
    fireEvent.click(screen.getByRole("link"), init);
    return { handler, followed };
  };

  it("handles a plain click in the app, in place of a page load", () => {
    // Arrange and Act
    const { handler, followed } = press();

    // Assert
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].type).toBe("click");
    expect(followed).not.toHaveBeenCalled();
  });

  it.each([
    ["with the command key", { metaKey: true }],
    ["with the control key", { ctrlKey: true }],
    ["with the shift key", { shiftKey: true }],
    ["with the option key", { altKey: true }],
    ["of the middle button", { button: 1 }],
  ])("leaves a click %s to the browser, which opens a new tab or window", (what, init) => {
    // Arrange and Act
    const { handler, followed } = press(init);

    // Assert
    expect(handler).not.toHaveBeenCalled();
    expect(followed).toHaveBeenCalledTimes(1);
  });

  it("leaves a click alone when something has already handled it", () => {
    // Arrange
    const handler = jest.fn();
    render(
      <a
        href="/about/"
        onClick={(event) => {
          event.preventDefault();
          inApp(handler)(event);
        }}
      >
        About
      </a>
    );

    // Act
    fireEvent.click(screen.getByRole("link"));

    // Assert
    expect(handler).not.toHaveBeenCalled();
  });

  it("leaves a link that opens a new tab, or saves a file, to the browser", () => {
    // Arrange
    const handled = [];
    const handler = jest.fn((event) => handled.push(event.currentTarget.textContent));
    const followed = jest.fn((event) => event.preventDefault());
    render(
      // The outer handler stands in for the browser following the link.
      <div onClick={followed}>
        <a href="/Pravy_CV.pdf" target="_blank" rel="noreferrer" onClick={inApp(handler)}>
          CV
        </a>
        <a href="/Pravy_CV.pdf" download onClick={inApp(handler)}>
          Save the CV
        </a>
        <a href="/about/" target="_self" onClick={inApp(handler)}>
          About
        </a>
      </div>
    );

    // Act
    screen.getAllByRole("link").forEach((link) => fireEvent.click(link));

    // Assert: only the link that stays in this tab is handled in the app
    expect(followed).toHaveBeenCalledTimes(3);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handled).toEqual(["About"]);
  });
});
