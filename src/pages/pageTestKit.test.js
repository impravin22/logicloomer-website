import React from "react";
import { render } from "@testing-library/react";
import { nameRulesFrom } from "../site/internalNames";
import { everythingSaidIn, internalNamesIn } from "./pageTestKit";

// The scan the page tests share, proved with made-up names: the real ones
// are kept out of git, and reach the scan through the same rules.

const MADE_UP_NAMES = nameRulesFrom([
  { name: "Acmeworks", pattern: "acmeworks", flags: "gi" },
  { name: "zephyr backend", pattern: "zephyrs?(?:\\s|[-_])*backend", flags: "gi" },
  { name: "key: acme", pattern: "acme", flags: "i" },
]);

describe("internalNamesIn", () => {
  it("finds a name in a page's words, and in what a screen reader is told", () => {
    // Arrange
    const { container } = render(
      <main>
        <h1>Built on Acmeworks</h1>
        <img alt="" aria-label="The zephyr-backend chart" />
        <a href="/work/acmeworks-console/">A console</a>
      </main>
    );

    // Act
    const found = internalNamesIn(container, MADE_UP_NAMES);

    // Assert
    expect(found).toEqual(["Acmeworks", "acmeworks", "zephyr-backend"]);
  });

  it("finds nothing on a page that holds none, and does not read a rule for keys against its words", () => {
    // Arrange
    const { container } = render(
      <main>
        <h1>The acme of the craft</h1>
        <p>A zephyr cooled the room where the backend runs.</p>
      </main>
    );

    // Act
    const found = internalNamesIn(container, MADE_UP_NAMES);

    // Assert
    expect(found).toEqual([]);
  });

  it("looks for the private list's names when it is handed no others", () => {
    // Arrange
    const { container } = render(
      <main>
        <h1>Marketing Operations</h1>
      </main>
    );

    // Act
    const found = internalNamesIn(container);

    // Assert
    expect(everythingSaidIn(container)).toEqual(["Marketing Operations"]);
    expect(found).toEqual([]);
  });
});
