import React from "react";
import fs from "fs";
import path from "path";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import theme, { THEMES } from "../Themes";
import { Plate } from "./Plate";
import Legend from "./Legend";
import { PLATES, plateFor } from "./specs";
import { layoutPlate, labelFits, KINDS, DENSITIES } from "./layout";
import { PROJECTS } from "../projects/projects";
import { elementsIn, enclosing, parentOf } from "../../domTestKit";

// The chart specs, the data that names them, the Plate that draws them in
// both themes, and a scan of the component sources for ways to write raw HTML
// or run strings.

const withTheme = (ui, palette = theme) => render(<ThemeProvider theme={palette}>{ui}</ThemeProvider>);

const THEME_NAMES = Object.keys(THEMES);

// The rules styled-components wrote for an element, read from the page's
// style sheets: every declaration under a selector made of one of the
// element's own classes and `suffix`. Later rules win, as they do on a page.
const RULE = /([^{}]+)\{([^{}]*)\}/g;
const COMMENT = /\/\*[^]*?\*\//g;

const declarationsOf = (body) =>
  Object.fromEntries(
    body
      .split(";")
      .map((line) => line.split(":"))
      .filter((parts) => parts.length >= 2)
      .map(([name, ...value]) => [name.trim(), value.join(":").trim()])
  );

const styleOf = (element, suffix = "") => {
  const sheet = elementsIn(document, "style")
    .map((tag) => tag.textContent)
    .join("\n")
    .replace(COMMENT, "");
  const selectors = [...element.classList].map((name) => `.${name}${suffix}`);
  return [...sheet.matchAll(RULE)]
    .filter(([, selector]) => selector.split(",").some((one) => selectors.includes(one.trim())))
    .reduce((found, [, , body]) => ({ ...found, ...declarationsOf(body) }), {});
};

// Every colour written in the rules of an element's own classes, whatever
// follows the class in the selector.
const HEX = /#[0-9a-f]{6}\b/gi;
const coloursOf = (element) => {
  const sheet = elementsIn(document, "style")
    .map((tag) => tag.textContent)
    .join("\n")
    .replace(COMMENT, "");
  const classes = [...element.classList].map((name) => `.${name}`);
  const own = (selector) => classes.some((name) => selector.trim() === name || selector.trim().startsWith(`${name} `));
  return [
    ...new Set(
      [...sheet.matchAll(RULE)]
        .filter(([, selector]) => selector.split(",").some(own))
        .flatMap(([, , body]) => body.match(HEX) || [])
    ),
  ];
};

const nodeOf = (spec, id) => spec.nodes.find((node) => node.id === id);
const edgesFrom = (spec, id) => spec.edges.filter((edge) => edge.from === id).map((edge) => edge.to);
const edgesTo = (spec, id) => spec.edges.filter((edge) => edge.to === id).map((edge) => edge.from);
const wordsOf = (spec) => JSON.stringify(spec);

const DENSITY_NAMES = Object.keys(DENSITIES);
const CHARTS = Object.values(PLATES);
const CHART_CASES = CHARTS.flatMap((spec) => DENSITY_NAMES.map((density) => [spec.id, density]));

describe("Chart specs and the data that names them", () => {
  it("names a chart that exists for every project that names one", () => {
    // Arrange
    const named = PROJECTS.filter((project) => project.plate);

    // Act
    const unknown = named.filter((project) => !PLATES[project.plate]).map((project) => project.slug);

    // Assert
    expect(named.length).toBeGreaterThan(20);
    expect(unknown).toEqual([]);
  });

  it("leaves only Blend n Bubbles without a chart", () => {
    // Arrange
    const projects = PROJECTS;

    // Act
    const withoutChart = projects.filter((project) => !project.plate).map((project) => project.slug);

    // Assert
    expect(withoutChart).toEqual(["blend"]);
  });

  it("draws no chart that no project names, and none for two projects", () => {
    // Arrange
    const named = PROJECTS.map((project) => project.plate).filter(Boolean);

    // Act
    const unused = Object.keys(PLATES).filter((key) => !named.includes(key));
    const shared = named.filter((key, index) => named.indexOf(key) !== index);

    // Assert
    expect(unused).toEqual([]);
    expect(shared).toEqual([]);
  });

  it("keys every chart by its own id", () => {
    // Arrange
    const entries = Object.entries(PLATES);

    // Act
    const mismatched = entries.filter(([key, spec]) => spec.id !== key).map(([key]) => key);

    // Assert
    expect(entries).toHaveLength(26);
    expect(mismatched).toEqual([]);
  });

  it.each(CHARTS.map((spec) => [spec.id, spec]))(
    "gives %s exactly one accent node, at least two nodes and at least one edge",
    (id, spec) => {
      // Arrange
      const accents = spec.nodes.filter((node) => node.accent);

      // Act
      const counts = { accents: accents.length, nodes: spec.nodes.length, edges: spec.edges.length };

      // Assert
      expect(counts.accents).toBe(1);
      expect(counts.nodes).toBeGreaterThanOrEqual(2);
      expect(counts.edges).toBeGreaterThanOrEqual(1);
    }
  );

  it.each(CHARTS.map((spec) => [spec.id, spec]))("gives %s a label and draws only known kinds", (id, spec) => {
    // Arrange
    const kinds = spec.nodes.map((node) => node.kind).filter(Boolean);

    // Act
    const unknown = kinds.filter((kind) => !KINDS.includes(kind));

    // Assert
    expect(spec.label.trim().length).toBeGreaterThan(0);
    expect(unknown).toEqual([]);
  });

  it.each(CHART_CASES)("fits every label of %s inside its node at %s density", (id, density) => {
    // Arrange
    const drawn = layoutPlate(PLATES[id], density);

    // Act
    const tooWide = drawn.nodes.filter((node) => !labelFits(node, density)).map((node) => node.id);

    // Assert
    expect(tooWide).toEqual([]);
  });
});

describe("plateFor", () => {
  it.each(Object.keys(PLATES))("finds the chart keyed %s", (key) => {
    // Arrange
    const expected = PLATES[key];

    // Act
    const found = plateFor(key);

    // Assert
    expect(found).toBe(expected);
    expect(found.id).toBe(key);
  });

  it.each([
    ["a key no chart has", "nope"],
    ["the name every object answers to", "__proto__"],
    ["an object's own builder", "constructor"],
    ["an object's own method", "toString"],
    ["a method every object inherits", "hasOwnProperty"],
    ["an empty key", ""],
    ["a key with a path in it", "../mcp"],
    ["a key in capitals", "MCP"],
    ["no key", undefined],
    ["a null key", null],
    ["a number", 0],
    ["a list holding a real key", ["mcp"]],
    ["an object", { id: "mcp" }],
  ])("finds no chart for %s", (what, key) => {
    // Arrange
    const lookUp = () => plateFor(key);

    // Act
    const found = lookUp();

    // Assert
    expect(lookUp).not.toThrow();
    expect(found).toBeNull();
  });
});

describe("The charts redrawn from the content brief", () => {
  it("draws the sales assistant's router sending a question to a hardware, software or eco-certification specialist", () => {
    // Arrange
    const spec = PLATES.sales;

    // Act
    const specialists = edgesFrom(spec, "router");
    const names = specialists.map((id) => nodeOf(spec, id).label);

    // Assert
    expect(names).toEqual(["Hardware", "Software", "Eco"]);
    expect(nodeOf(spec, "eco").tech).toBe("certification");
    expect(specialists.map((id) => nodeOf(spec, id).kind)).toEqual(["model", "model", "model"]);
    expect(spec.edges).toHaveLength(3);
    expect(spec.label).toMatch(/hardware, software or eco-certification specialist/);
    expect(spec.label).toMatch(/in parallel/);
  });

  it("lights the sales assistant's router, the node that decides where a question goes", () => {
    // Arrange
    const spec = PLATES.sales;

    // Act
    const lit = spec.nodes.filter((node) => node.accent).map((node) => node.id);

    // Assert
    expect(lit).toEqual(["router"]);
    expect(edgesTo(spec, "router")).toEqual([]);
  });

  it("drops the sales assistant's old specialists, which the copy no longer names", () => {
    // Arrange
    const words = wordsOf(PLATES.sales);

    // Act
    const stale = ["Product", "Competitor", "General", "picks one", "fan-out"].filter((word) => words.includes(word));

    // Assert
    expect(stale).toEqual([]);
  });

  it("writes the eco-certification specialist in full where the chart has room, and as its first word where it has none", () => {
    // Arrange
    const spec = PLATES.sales;

    // Act
    withTheme(<Plate spec={spec} density="full" />);
    const full = screen.getByRole("img").textContent;
    withTheme(<Plate spec={spec} density="compact" />);
    const compact = screen.getAllByRole("img")[1].textContent;

    // Assert
    expect(full).toContain("Eco");
    expect(full).toContain("certification");
    expect(compact).toContain("Eco");
    expect(compact).not.toContain("certification");
  });

  it("starts the market bot's jobs from a Cloudflare Worker cron, as its copy says", () => {
    // Arrange
    const spec = PLATES.marketbot;
    const project = PROJECTS.find((entry) => entry.plate === "marketbot");

    // Act
    const cron = nodeOf(spec, "cron");

    // Assert
    expect(project.decision).toMatch(/^A Cloudflare Worker cron starts the jobs/);
    expect(cron.label).toBe("Cloudflare\ncron");
    expect(edgesTo(spec, "cron")).toEqual([]);
    expect(edgesFrom(spec, "cron")).toEqual(["data"]);
    expect(spec.label).toMatch(/^A Cloudflare Worker cron starts the job/);
  });

  it("promises only the market bot's digests that something starts: weekday mornings and two at the weekend", () => {
    // Arrange
    const project = PROJECTS.find((entry) => entry.plate === "marketbot");

    // Act
    const telegram = nodeOf(PLATES.marketbot, "telegram");

    // Assert
    expect(project.useCase).toContain("posts to Telegram every weekday morning and twice at the weekend");
    expect(project.useCase).not.toMatch(/evening/i);
    expect(telegram.tech).toBe("3 digests");
  });

  it("names GitHub's cron nowhere in the market bot's chart", () => {
    // Arrange
    const words = wordsOf(PLATES.marketbot);

    // Act
    const stale = ["GitHub", "Actions"].filter((word) => words.includes(word));

    // Assert
    expect(stale).toEqual([]);
  });

  it("keeps the market bot's chain: data, the screen, the digest, the post", () => {
    // Arrange
    const spec = PLATES.marketbot;

    // Act
    const chain = spec.edges.map((edge) => `${edge.from} to ${edge.to}`);

    // Assert
    expect(chain).toEqual(["cron to data", "data to screen", "screen to gemini", "gemini to telegram"]);
    expect(spec.nodes.filter((node) => node.accent).map((node) => node.id)).toEqual(["screen"]);
  });

  it("leaves the gateway's second product as it is: Skills over library", () => {
    // Arrange
    const spec = PLATES.mcp;

    // Act
    const library = nodeOf(spec, "library");

    // Assert
    expect(library.label).toBe("Skills");
    expect(library.tech).toBe("library");
  });
});

describe("The charts in both themes", () => {
  it("has a dark theme and a light one to draw in", () => {
    // Arrange
    const names = THEME_NAMES;

    // Act
    const modes = names.map((name) => THEMES[name].mode);

    // Assert
    expect(modes).toEqual(["dark", "light"]);
  });

  it.each(THEME_NAMES)("draws a chart's ground, lines, nodes and words from the %s theme's well", (name) => {
    // Arrange
    const palette = THEMES[name];
    const well = palette.surfaces.well;

    // Act
    withTheme(<Plate spec={PLATES.mcp} density="full" />, palette);
    const drawing = screen.getByRole("img");

    // Assert
    expect(styleOf(parentOf(enclosing(drawing, "div"))).background).toBe(well.paper);
    expect(styleOf(drawing, " .edge").stroke).toBe(well.hair);
    expect(styleOf(drawing, " .shape")).toMatchObject({ fill: well.card, stroke: well.hair });
    expect(styleOf(drawing, " .external .shape").fill).toBe(well.paper);
    expect(styleOf(drawing, " .name").fill).toBe(well.ink);
    expect(styleOf(drawing, " .tech").fill).toBe(well.stone);
    expect(styleOf(drawing, " .note")).toMatchObject({ fill: well.stone, stroke: well.paper });
  });

  it.each(THEME_NAMES)("fills the deciding node with the %s theme's accent and outlines it with that theme's lit edge", (name) => {
    // Arrange
    const palette = THEMES[name];
    const well = palette.surfaces.well;

    // Act
    withTheme(<Plate spec={PLATES.mcp} />, palette);
    const drawing = screen.getByRole("img");

    // Assert
    expect(styleOf(drawing, " .lit .shape")).toMatchObject({ fill: well.pine, stroke: well.litEdge });
    expect(styleOf(drawing, " .lit .name").fill).toBe(well.onPine);
  });

  it.each(THEME_NAMES.flatMap((name) => CHART_CASES.map(([id, density]) => [id, density, name])))(
    "draws %s at %s density in the %s theme with no colour from outside that theme's well",
    (id, density, name) => {
      // Arrange
      const palette = THEMES[name];
      const well = Object.values(palette.surfaces.well);

      // Act
      withTheme(<Plate spec={PLATES[id]} density={density} />, palette);
      const drawing = screen.getByRole("img", { name: PLATES[id].label });
      const used = coloursOf(drawing);

      // Assert
      expect(used.length).toBeGreaterThanOrEqual(5);
      expect(used.filter((colour) => !well.includes(colour))).toEqual([]);
    }
  );

  it("shares no chart ground, node fill or type colour between the two themes, so a dark value left in a chart would show", () => {
    // Arrange
    const [darkWell, lightWell] = THEME_NAMES.map((name) => THEMES[name].surfaces.well);

    // Act
    const same = ["paper", "card", "ink", "stone", "hair"].filter((key) => darkWell[key] === lightWell[key]);

    // Assert
    expect(same).toEqual([]);
  });

  it.each(THEME_NAMES)("draws the chart key in the %s theme with no colour from outside that theme's well", (name) => {
    // Arrange
    const palette = THEMES[name];
    const well = Object.values(palette.surfaces.well);

    // Act
    withTheme(<Legend />, palette);
    const key = screen.getByRole("list", { name: "How to read a chart" });
    const used = [...coloursOf(key), ...coloursOf(parentOf(key))];

    // Assert
    expect(used.length).toBeGreaterThanOrEqual(4);
    expect(used.filter((colour) => !well.includes(colour))).toEqual([]);
  });

  it("outlines the deciding node in the darker green on the light theme's pale ground, not in the chart's grey", () => {
    // Arrange
    const well = THEMES.light.surfaces.well;

    // Act
    withTheme(<Plate spec={PLATES.mcp} />, THEMES.light);
    const outline = styleOf(screen.getByRole("img"), " .lit .shape").stroke;

    // Assert
    expect(outline).toBe(THEMES.light.accentEdge);
    expect(outline).not.toBe(well.hair);
  });

  it.each(THEME_NAMES)("draws the chart key's marks from the %s theme's well, the deciding mark with its lit edge", (name) => {
    // Arrange
    const palette = THEMES[name];
    const well = palette.surfaces.well;

    // Act
    withTheme(<Legend />, palette);
    const key = screen.getByRole("list", { name: "How to read a chart" });

    // Assert
    expect(styleOf(parentOf(key)).background).toBe(well.paper);
    expect(styleOf(key).color).toBe(well.stone);
    expect(styleOf(key, " .mark")).toMatchObject({ fill: well.card, stroke: well.hair });
    expect(styleOf(key, " .mark.lit")).toMatchObject({ fill: well.pine, stroke: well.litEdge });
  });

  it("names one mark for each kind of node, and one for the deciding node", () => {
    // Arrange
    withTheme(<Legend />);

    // Act
    const marks = screen.getAllByRole("listitem").map((item) => item.textContent);

    // Assert
    expect(marks).toEqual([
      "A service",
      "A store",
      "A model or agent",
      "A person",
      "An outside system",
      "The decision that mattered",
    ]);
  });
});

describe("Plate", () => {
  let consoleError;

  beforeEach(() => {
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it("draws one image named by the chart's label", () => {
    // Arrange
    const spec = PLATES.autofix;

    // Act
    withTheme(<Plate spec={spec} />);

    // Assert
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByRole("img")).toHaveAccessibleName(spec.label);
  });

  it("draws each node's name inside the image", () => {
    // Arrange
    const spec = PLATES.lpr;

    // Act
    withTheme(<Plate spec={spec} />);

    // Assert
    spec.nodes.forEach((node) => expect(screen.getByText(node.label)).toBeInTheDocument());
  });

  it("shows no caption unless one is asked for", () => {
    // Arrange
    const spec = PLATES.mcp;

    // Act
    withTheme(<Plate spec={spec} />);

    // Assert
    expect(screen.queryByText(spec.label)).not.toBeInTheDocument();
  });

  it("shows the chart's label as a caption when asked", () => {
    // Arrange
    const spec = PLATES.mcp;

    // Act
    withTheme(<Plate spec={spec} caption />);

    // Assert
    expect(screen.getByText(spec.label)).toBeInTheDocument();
    expect(screen.getByRole("figure")).toContainElement(screen.getByText(spec.label));
  });

  it("keeps a shown caption out of the accessibility tree, since the image already says the same words", () => {
    // Arrange
    const spec = PLATES.mcp;

    // Act
    withTheme(<Plate spec={spec} caption />);

    // Assert: one reading for a screen reader, the caption still on screen
    expect(screen.getByRole("img")).toHaveAccessibleName(spec.label);
    expect(screen.getByText(spec.label)).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText(spec.label)).toBeVisible();
  });

  it("leaves out technology lines, edge labels and tiers at compact density", () => {
    // Arrange
    const spec = PLATES.mcp;

    // Act
    withTheme(<Plate spec={spec} density="compact" />);

    // Assert
    expect(screen.queryByText("Azure AD")).not.toBeInTheDocument();
    expect(screen.queryByText("OAuth")).not.toBeInTheDocument();
    expect(screen.queryByText("Gateway")).not.toBeInTheDocument();
  });

  it("adds technology lines, edge labels and tiers at full density", () => {
    // Arrange
    const spec = PLATES.mcp;

    // Act
    withTheme(<Plate spec={spec} density="full" />);

    // Assert
    expect(screen.getByText("Azure AD")).toBeInTheDocument();
    expect(screen.getByText("OAuth")).toBeInTheDocument();
    expect(screen.getByText("Gateway")).toBeInTheDocument();
  });

  it.each([
    ["no spec", undefined],
    ["a null spec", null],
  ])("renders nothing for %s", (what, spec) => {
    // Arrange
    const ui = <Plate spec={spec} />;

    // Act
    const view = withTheme(ui);

    // Assert
    expect(view.container).toBeEmptyDOMElement();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("renders nothing for a spec that cannot be laid out, and logs why without throwing", () => {
    // Arrange
    const broken = { ...PLATES.lpr, edges: [{ from: "frame", to: "ghost" }] };

    // Act
    const draw = () => withTheme(<Plate spec={broken} />);

    // Assert
    expect(draw).not.toThrow();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.queryByRole("figure")).not.toBeInTheDocument();
    expect(consoleError).toHaveBeenCalledWith("Chart could not be drawn", expect.any(Error));
  });

  it("renders nothing for a chart with no nodes, rather than an empty image that still announces its label", () => {
    // Arrange
    const empty = { ...PLATES.lpr, nodes: [], edges: [] };

    // Act
    withTheme(<Plate spec={empty} />);

    // Assert
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.queryByRole("figure")).not.toBeInTheDocument();
    expect(consoleError).toHaveBeenCalledWith("Chart could not be drawn", expect.any(Error));
  });

  it("draws at compact density for a density named like an inherited object key", () => {
    // Arrange
    const spec = PLATES.mcp;

    // Act
    withTheme(<Plate spec={spec} density="toString" />);
    const image = screen.getByRole("img");

    // Assert
    expect(image).toHaveAttribute("viewBox", `0 0 ${DENSITIES.compact.width} ${DENSITIES.compact.height}`);
    expect(screen.queryByText("Azure AD")).not.toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("gives each drawing of one chart an arrowhead id of its own", () => {
    // Arrange
    const spec = PLATES.autofix;
    const headOf = (markup) => (/<marker id="([^"]+)"/.exec(markup) || [])[1];
    const headsUsedIn = (markup) => [...markup.matchAll(/marker-end="url\(#([^)]+)\)"/g)].map((match) => match[1]);

    // Act
    withTheme(
      <>
        <Plate spec={spec} />
        <Plate spec={spec} />
      </>
    );
    const drawings = screen.getAllByRole("img").map((image) => image.innerHTML);
    const heads = drawings.map(headOf);

    // Assert: two ids, different, and each drawing's edges end in its own
    expect(heads).toHaveLength(2);
    heads.forEach((id) => expect(id).toMatch(/^plate-head-[\w-]+$/));
    expect(new Set(heads).size).toBe(2);
    drawings.forEach((markup, index) => {
      expect(headsUsedIn(markup)).toHaveLength(spec.edges.length);
      expect(new Set(headsUsedIn(markup))).toEqual(new Set([heads[index]]));
    });
  });
});

describe("No raw HTML or string evaluation in the components", () => {
  const COMPONENTS_DIR = path.join(__dirname, "..");
  const SOURCE_FILE = /\.jsx?$/;
  const TEST_FILE = /\.test\.jsx?$/;
  const UNSAFE = [
    { name: "dangerouslySetInnerHTML", pattern: /dangerouslySetInnerHTML/ },
    { name: "innerHTML", pattern: /\binnerHTML\b/ },
    { name: "eval(", pattern: /\beval\s*\(/ },
    { name: "new Function", pattern: /\bnew\s+Function\b/ },
  ];

  const listSourceFiles = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === "vendor" ? [] : listSourceFiles(full);
      return SOURCE_FILE.test(entry.name) && !TEST_FILE.test(entry.name) ? [full] : [];
    });

  const findUnsafe = (source) =>
    source.split("\n").flatMap((text, index) =>
      UNSAFE.filter(({ pattern }) => pattern.test(text)).map(({ name }) => `line ${index + 1}: ${name}`)
    );

  it("recognises each unsafe call it scans for", () => {
    // Arrange: inert sample lines for the scanner; nothing here is ever run
    const samples = [
      "<div dangerouslySetInnerHTML={{ __html: text }} />",
      "node.innerHTML = text;",
      "eval (text);",
      "const run = new Function('return 1');",
    ];

    // Act
    const found = samples.map(findUnsafe);

    // Assert
    found.forEach((hits) => expect(hits).toHaveLength(1));
    expect(findUnsafe("const evaluation = medieval(text);")).toEqual([]);
  });

  it("finds none of them in any component outside the vendor folder", () => {
    // Arrange
    const files = listSourceFiles(COMPONENTS_DIR);

    // Act
    const offenders = files.flatMap((file) =>
      findUnsafe(fs.readFileSync(file, "utf8")).map((where) => `${path.relative(COMPONENTS_DIR, file)} ${where}`)
    );

    // Assert
    expect(files.map((file) => path.basename(file))).toEqual(
      expect.arrayContaining(["Orchestrator.js", "Sandbox.js", "Plate.js", "Legend.js", "specs.js", "projects.js"])
    );
    expect(files.some((file) => file.includes(`${path.sep}vendor${path.sep}`))).toBe(false);
    expect(offenders).toEqual([]);
  });
});
