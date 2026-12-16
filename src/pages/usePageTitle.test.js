import React from "react";
import { render, screen } from "@testing-library/react";
import { elementsIn } from "../domTestKit";
import { SITE_TITLE, pageTitle } from "../navigation/routes";
import { usePageTitle } from "./usePageTitle";

// What a page does for itself when it is drawn: it names itself in the tab.
// Where the reader's focus goes on arrival is decided in one place for every
// page (navigation/Arrival.js), and is tested on its own, with the app's
// routes (App.test.js) and with each page (the page tests).

const STARTING_TITLE = "A title from the page before";

// A page of one heading that can take focus, as every page of the site has.
const Named = ({ name }) => {
  usePageTitle(name);
  return (
    <main id="main">
      <h1 tabIndex={-1}>A page</h1>
      <button type="button">A control</button>
    </main>
  );
};

beforeEach(() => {
  document.title = STARTING_TITLE;
});

describe("usePageTitle", () => {
  it("names the page in the tab: its own name, then the owner's", () => {
    // Arrange
    const name = "About";

    // Act
    render(<Named name={name} />);

    // Assert
    expect(document.title).toBe("About | Pravy");
    expect(document.title).toBe(pageTitle(name));
  });

  it("names the page again when the page it is drawn for changes", () => {
    // Arrange
    const view = render(<Named name="One-Login MCP Gateway" />);

    // Act
    view.rerender(<Named name="AI Sales Assistant" />);

    // Assert
    expect(document.title).toBe(pageTitle("AI Sales Assistant"));
  });

  it.each([
    ["no name", undefined],
    ["an empty name", ""],
    ["a name of spaces", "   "],
    ["a value that is not text", { title: "About" }],
  ])("gives the site's own title for %s, as the home page asks", (what, name) => {
    // Arrange
    const page = <Named name={name} />;

    // Act
    render(page);

    // Assert
    expect(document.title).toBe(SITE_TITLE);
  });

  it("writes a hostile name into the tab as the characters it is", () => {
    // Arrange
    const name = "<img src=x onerror=alert(1)>";

    // Act
    render(<Named name={name} />);

    // Assert
    expect(document.title).toBe(`${name} | Pravy`);
    expect(elementsIn(document, "img")).toEqual([]);
  });

  it("moves no focus: that is the arrival's to decide", () => {
    // Arrange
    const page = <Named name="Lab" />;

    // Act
    render(page);

    // Assert
    expect(document.body).toHaveFocus();
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveFocus();
  });

  it("leaves the focus on the control in hand when the page's name changes", () => {
    // Arrange
    const view = render(<Named name="Lab" />);
    const control = screen.getByRole("button", { name: "A control" });
    control.focus();

    // Act
    view.rerender(<Named name="About" />);

    // Assert
    expect(control).toHaveFocus();
  });

  it("gives the page nothing back: the heading needs no ref from it", () => {
    // Arrange
    const returned = [];
    const Reads = () => {
      returned.push(usePageTitle("Lab"));
      return null;
    };

    // Act
    render(<Reads />);

    // Assert
    expect(returned).toEqual([undefined]);
  });

  it("needs no router around it", () => {
    // Arrange
    const page = <Named name="Not found" />;

    // Act
    render(page);

    // Assert
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("A page");
    expect(document.title).toBe(pageTitle("Not found"));
  });
});
