import React from "react";
import fs from "fs";
import path from "path";
import { render, screen } from "@testing-library/react";
import { config } from "@fortawesome/fontawesome-svg-core";
import Icon, { ICON_NAMES } from "./Icon";
import { ICONS } from "./fontawesome";
import { CATEGORIES } from "../projects/projects";

// The one way an icon reaches a page: by name, through Icon. It is decoration
// beside its words unless it is given a label, and a name it does not know
// draws nothing.

const SRC_DIR = path.join(__dirname, "..", "..");
const ICON_MODULES = ["components/ui/Icon.js", "components/ui/fontawesome.js"];
const SOURCE_FILE = /\.jsx?$/;
const TEST_FILE = /\.test\.jsx?$/;
const UNKNOWN_NAMES = ["no-such-icon", "", undefined, null, 42, {}, "constructor", "__proto__", "toString", "hasOwnProperty", "Robot", " robot"];

// A decorative icon is hidden from the accessibility tree, so it is asked for
// with `hidden`. The library gives every icon the image role.
const drawnIcon = () => screen.getByRole("img", { hidden: true });

const listSourceFiles = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(full);
    return SOURCE_FILE.test(entry.name) && !TEST_FILE.test(entry.name) ? [full] : [];
  });

describe("Icon", () => {
  let consoleError;

  beforeEach(() => {
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it("draws a decorative icon by default: hidden from screen readers, not focusable, with no title", () => {
    // Arrange
    const name = "robot";

    // Act
    render(<Icon name={name} />);
    const svg = drawnIcon();

    // Assert
    expect(svg).toHaveAttribute("data-icon", name);
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).not.toHaveAttribute("aria-label");
    expect(svg).not.toHaveAttribute("aria-labelledby");
    expect(svg.innerHTML).not.toContain("<title");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("draws an image named by its label when it is given one", () => {
    // Arrange
    const label = "Something went wrong";

    // Act
    render(<Icon name="triangle-exclamation" label={label} />);
    const image = screen.getByRole("img", { name: label });

    // Assert
    expect(image).toHaveAttribute("data-icon", "triangle-exclamation");
    expect(image).not.toHaveAttribute("aria-hidden", "true");
    expect(image).toHaveAttribute("focusable", "false");
    expect(image.innerHTML).not.toContain("<title");
  });

  it.each([["an empty label", ""], ["a label of spaces", "   "], ["no label", undefined], ["a null label", null]])(
    "stays decorative with %s",
    (what, label) => {
      // Arrange
      const name = "database";

      // Act
      render(<Icon name={name} label={label} />);

      // Assert
      expect(drawnIcon()).toHaveAttribute("aria-hidden", "true");
      expect(drawnIcon()).not.toHaveAttribute("aria-label");
      expect(screen.queryByRole("img")).not.toBeInTheDocument();
    }
  );

  it("passes a class name on, beside the library's own", () => {
    // Arrange
    const className = "lead";

    // Act
    render(<Icon name="eye" className={className} />);

    // Assert
    expect(drawnIcon()).toHaveClass("lead", "svg-inline--fa", "fa-fw");
  });

  it.each(UNKNOWN_NAMES.map((name) => [JSON.stringify(name) ?? String(name), name]))(
    "renders nothing, and does not throw, for the unknown name %s",
    (shown, name) => {
      // Arrange
      const draw = () => render(<Icon name={name} label="A label" />);

      // Act
      const { container } = draw();

      // Assert
      expect(container).toBeEmptyDOMElement();
      expect(consoleError).not.toHaveBeenCalled();
    }
  );

  it.each(ICON_NAMES)("draws %s as the icon of that name", (name) => {
    // Arrange
    const expected = ICONS[name];

    // Act
    render(<Icon name={name} />);
    const svg = drawnIcon();

    // Assert
    expect(expected.iconName).toBe(name);
    expect(svg).toHaveAttribute("data-icon", name);
    expect(svg.innerHTML).toContain(`d="${expected.icon[4]}"`);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("can draw the icon of every category in the data", () => {
    // Arrange
    const wanted = CATEGORIES.map((category) => category.icon);

    // Act
    const missing = wanted.filter((name) => !ICON_NAMES.includes(name));

    // Assert
    expect(wanted).toHaveLength(6);
    expect(missing).toEqual([]);
  });
});

describe("Font Awesome set-up", () => {
  it("loads the library's stylesheet with the app's own, so none is injected at run time", () => {
    // Arrange
    const before = document.head.innerHTML;

    // Act
    render(<Icon name="server" />);
    const after = document.head.innerHTML;

    // Assert
    expect(config.autoAddCss).toBe(false);
    expect(after).not.toContain("svg-inline--fa");
    expect(after).toBe(before);
  });

  it("lists its icons by name, sorted, with no name twice and no change allowed", () => {
    // Arrange
    const names = Object.keys(ICONS);

    // Act
    const sorted = [...names].sort();

    // Assert
    expect(names.length).toBeGreaterThanOrEqual(24);
    expect(names).toEqual(sorted);
    expect(ICON_NAMES).toEqual(names);
    expect(Object.isFrozen(ICONS)).toBe(true);
    expect(Object.isFrozen(ICON_NAMES)).toBe(true);
  });

  it("imports each icon by name and never a whole pack", () => {
    // Arrange
    const sources = ICON_MODULES.map((file) => fs.readFileSync(path.join(SRC_DIR, file), "utf8"));

    // Act
    const wholePack = sources.filter((source) => /import\s+\*|\b(?:fas|far|fab)\b|require\(/.test(source));

    // Assert
    expect(sources).toHaveLength(2);
    expect(wholePack).toEqual([]);
  });

  it("is the only place in the app that imports Font Awesome", () => {
    // Arrange
    const files = listSourceFiles(SRC_DIR);

    // Act
    const importers = files
      .filter((file) => fs.readFileSync(file, "utf8").includes("@fortawesome/"))
      .map((file) => path.relative(SRC_DIR, file).split(path.sep).join("/"));

    // Assert
    expect(files.length).toBeGreaterThan(20);
    expect(importers.sort()).toEqual([...ICON_MODULES].sort());
  });
});
