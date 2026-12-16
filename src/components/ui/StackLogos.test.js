import React from "react";
import fs from "fs";
import path from "path";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import { THEMES } from "../Themes";
import StackLogos, { logoFor } from "./StackLogos";
import { STACK_LOGOS } from "./stackLogoPaths";
import { PROJECTS } from "../projects/projects";

// A project's stack as a list: each item is the logo beside its name. The
// logo is decoration; the name is the text a reader and a screen reader get.

const withTheme = (ui, mode = "dark") => render(<ThemeProvider theme={THEMES[mode]}>{ui}</ThemeProvider>);
const itemTexts = () => screen.getAllByRole("listitem").map((item) => item.textContent);
// A logo is decoration: it has no role and no name to ask for it by, so a
// test can only see it in the markup of its item.
const LOGO = /<svg\b[^>]*>/;
const logoMarkup = (item) => (LOGO.exec(item.innerHTML) || [""])[0];
// An SVG path's commands, numbers and separators, and nothing else.
const PATH_DATA = /^[Mm][MmZzLlHhVvCcSsQqTtAa0-9eE\s,.+-]*$/;
const VIEW_BOX = /^0 0 \d+ \d+$/;
const ALIASES = [
  ["Gemini Vision", "Gemini"],
  ["Claude Code", "Claude"],
  ["Claude on Bedrock", "Claude"],
  ["8-GPU K8s", "Kubernetes"],
  ["ONNX Runtime", "ONNX"],
  ["AWS CDK", "AWS"],
];
const HOSTILE_NAMES = ["constructor", "__proto__", "toString", "hasOwnProperty", "<img src=x onerror=alert(1)>", "valueOf"];

describe("StackLogos", () => {
  it("lists every name in the order given, as a list named Stack", () => {
    // Arrange
    const items = ["TypeScript", "Node.js", "Fastify", "MCP", "OAuth 2.1", "PostgreSQL", "AWS"];

    // Act
    withTheme(<StackLogos items={items} />);

    // Assert
    expect(screen.getByRole("list", { name: "Stack" })).toBeInTheDocument();
    expect(itemTexts()).toEqual(items);
  });

  it("draws a name's logo beside it, as decoration", () => {
    // Arrange
    const name = "FastAPI";

    // Act
    withTheme(<StackLogos items={[name]} />);
    const item = screen.getByRole("listitem");
    const logo = logoMarkup(item);

    // Assert: the logo is hidden from screen readers, so the name is the item's whole text
    expect(logo).toContain('aria-hidden="true"');
    expect(logo).toContain('focusable="false"');
    expect(logo).toContain(`viewBox="${STACK_LOGOS[name].box}"`);
    expect(item.innerHTML).toContain(`<path d="${STACK_LOGOS[name].d}"></path>`);
    expect(item.innerHTML).not.toContain("<title");
    expect(item).toHaveTextContent(name);
    expect(item.textContent).toBe(name);
    expect(within(item).queryByRole("img")).not.toBeInTheDocument();
  });

  it("shows a name with no logo as the name alone", () => {
    // Arrange
    const items = ["OAuth 2.1", "Bedrock", "Feature engineering"];

    // Act
    withTheme(<StackLogos items={items} />);

    // Assert
    expect(itemTexts()).toEqual(items);
    screen.getAllByRole("listitem").forEach((item) => expect(logoMarkup(item)).toBe(""));
  });

  it.each(ALIASES)("gives %s the logo of the product it is part of, %s", (name, product) => {
    // Arrange
    const expected = STACK_LOGOS[product];

    // Act
    withTheme(<StackLogos items={[name]} />);
    const item = screen.getByRole("listitem");

    // Assert
    expect(logoFor(name)).toBe(expected);
    expect(logoMarkup(item)).toContain(`viewBox="${expected.box}"`);
    expect(item.innerHTML).toContain(`<path d="${expected.d}"></path>`);
    expect(item.textContent).toBe(name);
  });

  it("cuts the list to the number asked for, and shows it whole when none is asked", () => {
    // Arrange
    const items = ["Python", "FastAPI", "LangGraph", "Gemini", "PostgreSQL", "Qdrant", "Redis", "AWS"];

    // Act
    const { unmount } = withTheme(<StackLogos items={items} max={4} />);
    const cut = itemTexts();
    unmount();
    withTheme(<StackLogos items={items} max={20} />);
    const roomy = itemTexts();

    // Assert
    expect(cut).toEqual(items.slice(0, 4));
    expect(roomy).toEqual(items);
  });

  it.each([["no number", undefined], ["null", null], ["zero", 0], ["a negative number", -2], ["a fraction", 2.5], ["a word", "four"]])(
    "shows the whole list when the cut is %s",
    (what, max) => {
      // Arrange
      const items = ["Python", "pytest", "Docker"];

      // Act
      withTheme(<StackLogos items={items} max={max} />);

      // Assert
      expect(itemTexts()).toEqual(items);
    }
  );

  it.each([["an empty list", []], ["no list", undefined], ["null", null], ["a list of blanks", ["", "  ", null]]])(
    "renders nothing for %s",
    (what, items) => {
      // Arrange
      const draw = () => withTheme(<StackLogos items={items} />);

      // Act
      const { container } = draw();

      // Assert
      expect(container).toBeEmptyDOMElement();
      expect(screen.queryByRole("list")).not.toBeInTheDocument();
    }
  );

  it("shows a hostile name as text, with no logo and no markup made from it", () => {
    // Arrange
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});

    // Act
    const { container } = withTheme(<StackLogos items={HOSTILE_NAMES} />);

    // Assert
    expect(itemTexts()).toEqual(HOSTILE_NAMES);
    expect(container.innerHTML).not.toMatch(/<(?:svg|img|script)\b/i);
    expect(HOSTILE_NAMES.map(logoFor)).toEqual(HOSTILE_NAMES.map(() => null));
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("keeps a name given twice, without a duplicate-key warning", () => {
    // Arrange
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});

    // Act
    withTheme(<StackLogos items={["Python", "Python"]} />);

    // Assert
    expect(itemTexts()).toEqual(["Python", "Python"]);
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("takes a class name, so a page can place the list", () => {
    // Arrange
    const className = "stack";

    // Act
    withTheme(<StackLogos items={["React"]} className={className} />);

    // Assert
    expect(screen.getByRole("list")).toHaveClass(className);
  });

  it.each(["dark", "light"])("draws every stack in the data in the %s theme", (mode) => {
    // Arrange
    const stacks = PROJECTS.map((project) => project.stack);

    // Act
    const drawn = stacks.map((items) => {
      const { unmount } = withTheme(<StackLogos items={items} />, mode);
      const texts = itemTexts();
      unmount();
      return texts;
    });

    // Assert
    expect(drawn).toEqual(stacks.map((items) => [...items]));
  });
});

describe("logoFor", () => {
  it("returns the logo of a name that has one, and null for any other value", () => {
    // Arrange
    const unknown = ["OAuth 2.1", "", undefined, null, 7, {}, "react", " React"];

    // Act
    const found = logoFor("React");
    const missing = unknown.map(logoFor);

    // Assert
    expect(found).toBe(STACK_LOGOS.React);
    expect(missing).toEqual(unknown.map(() => null));
  });

  it("finds a logo for most of the stack names in the data", () => {
    // Arrange
    const names = [...new Set(PROJECTS.flatMap((project) => project.stack))];

    // Act
    const withLogo = names.filter((name) => logoFor(name) !== null);

    // Assert
    expect(names.length).toBeGreaterThan(50);
    expect(withLogo.length).toBeGreaterThan(names.length / 2);
  });
});

describe("The logo data", () => {
  it.each(Object.entries(STACK_LOGOS))("holds %s as one path on a box, and nothing that is not path data", (name, logo) => {
    // Arrange
    const fields = Object.keys(logo);

    // Act
    const isPath = PATH_DATA.test(logo.d);

    // Assert
    expect(fields).toEqual(["box", "d"]);
    expect(logo.box).toMatch(VIEW_BOX);
    expect(isPath).toBe(true);
  });

  it("points every shared logo at a logo that exists", () => {
    // Arrange
    const products = ALIASES.map(([, product]) => product);

    // Act
    const missing = products.filter((product) => !Object.prototype.hasOwnProperty.call(STACK_LOGOS, product));

    // Assert
    expect(missing).toEqual([]);
  });

  it("cannot be changed by a page", () => {
    // Arrange
    const change = () => {
      STACK_LOGOS.React.d = "M0 0";
    };

    // Act and Assert
    expect(change).toThrow(TypeError);
    expect(Object.isFrozen(STACK_LOGOS)).toBe(true);
  });

  it("names where the paths come from and the licence they are under", () => {
    // Arrange
    const source = fs.readFileSync(path.join(__dirname, "stackLogoPaths.js"), "utf8");

    // Act
    const header = source.slice(0, source.indexOf("export const STACK_LOGOS"));

    // Assert
    expect(header).toMatch(/Simple Icons 16\.39\.0/);
    expect(header).toMatch(/CC0 1\.0/);
    expect(header).toMatch(/Font Awesome Free 6\.7\.2/);
    expect(header).toMatch(/CC BY 4\.0/);
  });
});
