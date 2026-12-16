import React from "react";
import { render, screen } from "@testing-library/react";
import { focusPlace, targetOf } from "./place";

// The place an address names on the page drawn, and moving the focus to it:
// what a browser does itself for a link within a page.

const Page = ({ heading = true }) => (
  <main id="main">
    {heading ? <h1 tabIndex={-1}>The page</h1> : <p>No heading here.</p>}
    <section id="all-work" aria-label="All work">
      All work
    </section>
    <section id="kept" aria-label="Kept" tabIndex={0}>
      A part that is already a tab stop
    </section>
    <a id="about-link" href="/about/">
      About
    </a>
    <button id="more" type="button">
      More
    </button>
    <section id="caf&#233;" aria-label="Cafe">
      A part named with an accent
    </section>
  </main>
);

describe("targetOf", () => {
  it("is the element a fragment names", () => {
    // Arrange
    render(<Page />);

    // Act
    const target = targetOf("#all-work");

    // Assert
    expect(target).toBe(screen.getByRole("region", { name: "All work" }));
  });

  it("reads a fragment as the address bar writes it, percent-encoded", () => {
    // Arrange
    render(<Page />);

    // Act
    const target = targetOf("#caf%C3%A9");

    // Assert
    expect(target).toBe(screen.getByRole("region", { name: "Cafe" }));
  });

  it.each([
    ["no fragment", ""],
    ["a bare hash", "#"],
    ["a fragment no element has", "#nowhere"],
    ["a fragment that is not valid percent-encoding", "#%E0%A4%A"],
    ["a fragment that reads as a selector", "#main h1"],
  ])("is nothing for %s, and throws nothing", (what, hash) => {
    // Arrange
    render(<Page />);

    // Act
    const read = () => targetOf(hash);

    // Assert
    expect(read).not.toThrow();
    expect(read()).toBeNull();
  });
});

describe("focusPlace", () => {
  it("moves the focus to the part a fragment names, and lets it take the focus if it could not", () => {
    // Arrange
    render(<Page />);
    const part = screen.getByRole("region", { name: "All work" });
    const before = part.getAttribute("tabindex");

    // Act
    const focused = focusPlace("#all-work");

    // Assert: out of the tab order, as a part of a page is
    expect(before).toBeNull();
    expect(part).toHaveAttribute("tabindex", "-1");
    expect(part).toHaveFocus();
    expect(focused).toBe(part);
  });

  it("asks the browser not to scroll: where the page is shown from is decided elsewhere", () => {
    // Arrange
    render(<Page />);
    const focus = jest.spyOn(HTMLElement.prototype, "focus");

    // Act
    focusPlace("#all-work");
    const calls = focus.mock.calls.map(([options]) => options);
    focus.mockRestore();

    // Assert
    expect(calls).toEqual([{ preventScroll: true }]);
  });

  it("leaves a part's own tabindex as it is", () => {
    // Arrange
    render(<Page />);
    const part = screen.getByRole("region", { name: "Kept" });

    // Act
    focusPlace("#kept");

    // Assert
    expect(part).toHaveAttribute("tabindex", "0");
    expect(part).toHaveFocus();
  });

  it.each([
    ["a link", "#about-link", "link"],
    ["a button", "#more", "button"],
  ])("does not take %s out of the tab order: a control can take the focus as it is", (what, hash, role) => {
    // Arrange
    render(<Page />);
    const control = screen.getByRole(role);

    // Act
    focusPlace(hash);

    // Assert
    expect(control).not.toHaveAttribute("tabindex");
    expect(control).toHaveFocus();
  });

  it.each([
    ["names no part of the page", "#nowhere"],
    ["names nothing", ""],
  ])("moves the focus to the page's heading when the address %s", (what, hash) => {
    // Arrange
    render(<Page />);

    // Act
    const focused = focusPlace(hash);

    // Assert
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    expect(focused).toBe(screen.getByRole("heading", { level: 1 }));
  });

  it("does not focus again a part that already has the focus", () => {
    // Arrange
    render(<Page />);
    focusPlace("#all-work");
    const focus = jest.spyOn(HTMLElement.prototype, "focus");

    // Act
    focusPlace("#all-work");
    const calls = focus.mock.calls.length;
    focus.mockRestore();

    // Assert
    expect(calls).toBe(0);
    expect(screen.getByRole("region", { name: "All work" })).toHaveFocus();
  });

  it("does nothing, and throws nothing, on a page with neither the part nor a heading", () => {
    // Arrange
    render(<Page heading={false} />);

    // Act
    const move = () => focusPlace("#nowhere");

    // Assert
    expect(move).not.toThrow();
    expect(move()).toBeNull();
    expect(document.body).toHaveFocus();
  });
});
