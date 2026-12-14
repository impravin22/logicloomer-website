import fs from "fs";
import path from "path";
import data from "./projects.data.json";
import {
  CATEGORIES,
  SELECTED,
  NEWEST,
  PROJECTS,
  SLUGS,
  bySlug,
  categoryOf,
  inCategory,
  neighbours,
} from "./projects";
import { PLATES } from "../plates/specs";

// The work as data: the JSON file the app and the build script both read,
// and the selectors the pages use to find their way through it.

const DATA_FILE = path.join(__dirname, "projects.data.json");
const SLUG = /^[a-z0-9-]+$/;
// The content brief's set, compared without regard to capitals.
const STATUSES = ["production", "pilot", "prototype", "open source", "venture", "in progress"];
const REQUIRED_TEXT = ["slug", "title", "category", "useCase"];
const OPTIONAL_TEXT = ["year", "status", "role", "users", "problem", "built", "decision", "figure", "outcome", "next", "brief", "plate", "failure"];
const KNOWN_FIELDS = [...REQUIRED_TEXT, ...OPTIONAL_TEXT, "stack", "figures", "links", "example"];
// The order the approved preview shows the work in: newest first, the four
// selected systems after the rest of their year, entries with no year last.
const PREVIEW_ORDER = [
  "auto-fix",
  "transformation-manager",
  "workflow-intel",
  "work-intel-capstone",
  "spec-bridge",
  "vlm",
  "bid-cost",
  "repo-to-runbook",
  "maestro",
  "cv-fit",
  "market-bot",
  "mcp-gateway",
  "marketing-operations",
  "gpu-cluster",
  "blend",
  "ai-sales",
  "rapid-okr",
  "object-detection",
  "distillation",
  "sensai",
  "human-vision",
  "lpr",
  "defect",
  "smart-manufacturing",
  "medbuddy",
  "outfit",
  "medextract",
];
const HOSTILE = ["../x", "<script>", "", undefined, null, "__proto__", "constructor", "toString", 0, {}, ["mcp-gateway"]];

// The map at /map/ is a page of plain scripts with its own data file. It
// dates the same work, so the two are read side by side below.
const journey = require("../../../home/journey-data.js");
// Each project the map also shows, and the words its entry there opens with.
const ON_THE_MAP = [
  ["smart-manufacturing", "Smart manufacturing"],
  ["defect", "LCD defect detection"],
  ["lpr", "Licence-plate recognition"],
  ["human-vision", "Human-centric vision"],
  ["sensai", "SensAI sketch recognition"],
  ["object-detection", "Half a million images"],
  ["distillation", "Model distillation"],
  ["ai-sales", "AI sales assistant"],
  ["blend", "Blend n Bubbles"],
  ["rapid-okr", "Rapid-OKR"],
  ["market-bot", "MedBuddy, Pravy's Market Bot, Outfit Recommender"],
  ["mcp-gateway", "One-login MCP gateway"],
  ["vlm", "VLM document pipeline"],
  ["workflow-intel", "Workflow intelligence"],
  ["auto-fix", "Auto issue solver"],
];
const YEAR = /\b(?:19|20)\d{2}\b/;
const mapEntries = journey.stops.flatMap((stop) => stop.projects || []);
const onTheMap = (opening) => mapEntries.filter((entry) => entry.h.startsWith(opening));
// Every piece of copy a project carries, as one text.
const copyOf = (project) =>
  [
    ...KNOWN_FIELDS.map((field) => project[field]).filter((value) => typeof value === "string"),
    ...(project.stack || []),
    ...(project.figures || []).flatMap((figure) => [figure.value, figure.label]),
    ...(project.links || []).map((link) => link.label),
  ].join("\n");

const isText = (value) => typeof value === "string" && value.trim().length > 0;
const slugsOf = (projects) => projects.map((project) => project.slug);

describe("The project data file", () => {
  it("is strict JSON, so the build script can require it, with the four parts the app reads", () => {
    // Arrange
    const text = fs.readFileSync(DATA_FILE, "utf8");

    // Act
    const parsed = JSON.parse(text);

    // Assert
    expect(Object.keys(parsed)).toEqual(["categories", "selected", "newest", "projects"]);
    expect(parsed).toEqual(data);
  });

  it("holds every project of the approved preview, once each", () => {
    // Arrange
    const slugs = slugsOf(data.projects);

    // Act
    const unique = new Set(slugs);

    // Assert
    expect(slugs).toHaveLength(PREVIEW_ORDER.length);
    expect(unique.size).toBe(slugs.length);
    expect([...slugs].sort()).toEqual([...PREVIEW_ORDER].sort());
  });

  it.each(data.projects.map((project) => [project.slug, project]))(
    "gives %s a slug, a title, a category, a use case and a stack",
    (slug, project) => {
      // Arrange
      const stack = project.stack;

      // Act
      const missing = REQUIRED_TEXT.filter((field) => !isText(project[field]));

      // Assert
      expect(missing).toEqual([]);
      expect(Array.isArray(stack)).toBe(true);
      expect(stack.length).toBeGreaterThan(0);
      expect(stack.every(isText)).toBe(true);
    }
  );

  it.each(data.projects.map((project) => [project.slug, project]))(
    "leaves a field %s has no fact for out, never blank, and names no field the pages do not know",
    (slug, project) => {
      // Arrange
      const fields = Object.keys(project);

      // Act
      const unknown = fields.filter((field) => !KNOWN_FIELDS.includes(field));
      const blank = OPTIONAL_TEXT.filter((field) => field in project && !isText(project[field]));

      // Assert
      expect(unknown).toEqual([]);
      expect(blank).toEqual([]);
    }
  );

  it("writes every figure as a value and a label, and every link as a label and an https address", () => {
    // Arrange
    const figures = data.projects.flatMap((project) => project.figures || []);
    const links = data.projects.flatMap((project) => project.links || []);

    // Act
    const badFigures = figures.filter((figure) => !isText(figure.value) || !isText(figure.label));
    const badLinks = links.filter((link) => !isText(link.label) || !/^https:\/\//.test(link.href));

    // Assert
    expect(figures.length).toBeGreaterThan(0);
    expect(links.length).toBeGreaterThan(0);
    expect(badFigures).toEqual([]);
    expect(badLinks).toEqual([]);
  });

  it("backs every claim of an example answer with lines pinned to one commit", () => {
    // Arrange
    const PINNED_LINES =
      /^https:\/\/github\.com\/impravin22\/[\w-]+\/blob\/[0-9a-f]{12}\/([\w./-]+)#L(\d+)(?:-L(\d+))?$/;
    // The words a link must carry for the lines it opens.
    const labelFor = (href) => {
      const [, path, first, last] = PINNED_LINES.exec(href) || [];
      return last ? `${path}, lines ${first} to ${last}` : `${path}, line ${first}`;
    };
    const examples = data.projects.filter((project) => "example" in project).map((project) => project.example);

    // Act
    const claims = examples.flatMap((example) => example.answer);
    const sources = claims.flatMap((claim) => claim.sources);

    // Assert
    expect(examples.length).toBeGreaterThan(0);
    expect(examples.every((example) => isText(example.question))).toBe(true);
    expect(claims.every((claim) => isText(claim.text) && claim.sources.length > 0)).toBe(true);
    expect(sources.filter((source) => !PINNED_LINES.test(source.href))).toEqual([]);
    expect(sources.map((source) => source.label)).toEqual(sources.map((source) => labelFor(source.href)));
  });

  it("files every project under a category that exists", () => {
    // Arrange
    const ids = data.categories.map((category) => category.id);

    // Act
    const misfiled = data.projects.filter((project) => !ids.includes(project.category)).map((project) => project.slug);

    // Assert
    expect(ids).toEqual(["agents", "data", "vision", "infra", "open", "venture"]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(data.categories.every((category) => isText(category.label) && isText(category.icon))).toBe(true);
    expect(misfiled).toEqual([]);
  });

  it("gives a status only from the brief's set", () => {
    // Arrange
    const stated = data.projects.filter((project) => "status" in project);

    // Act
    const outside = stated.filter((project) => !STATUSES.includes(project.status.toLowerCase())).map((project) => project.slug);

    // Assert
    expect(stated.length).toBeGreaterThan(0);
    expect(outside).toEqual([]);
  });

  it("writes every slug in lower-case letters, digits and hyphens only", () => {
    // Arrange
    const slugs = slugsOf(data.projects);

    // Act
    const malformed = slugs.filter((slug) => !SLUG.test(slug));

    // Assert
    expect(malformed).toEqual([]);
  });

  it("names a chart that exists for every project that names one, and only Blend n Bubbles names none", () => {
    // Arrange
    const charted = data.projects.filter((project) => "plate" in project);

    // Act
    const unknown = charted.filter((project) => !PLATES[project.plate]).map((project) => `${project.slug}: ${project.plate}`);
    const uncharted = data.projects.filter((project) => !("plate" in project)).map((project) => project.slug);

    // Assert
    expect(unknown).toEqual([]);
    expect(uncharted).toEqual(["blend"]);
  });

  it("selects four projects that exist, and names a newest one that exists", () => {
    // Arrange
    const slugs = slugsOf(data.projects);

    // Act
    const missing = [...data.selected, data.newest].filter((slug) => !slugs.includes(slug));

    // Assert
    expect(data.selected).toEqual(["mcp-gateway", "marketing-operations", "ai-sales", "rapid-okr"]);
    expect(data.newest).toBe("auto-fix");
    expect(missing).toEqual([]);
  });
});

describe("The copy in the data file", () => {
  it("spells judgement the British way wherever a project uses the word", () => {
    // Arrange
    const copy = data.projects.map(copyOf).join("\n");

    // Act
    const american = copy.match(/judgment/gi);
    const british = copy.match(/judgement/gi);

    // Assert
    expect(american).toBeNull();
    expect(british).not.toBeNull();
    expect(bySlug("medextract").useCase).toContain("Judgement in the model, shape held by a Pydantic schema.");
    expect(bySlug("rapid-okr").decision).toContain("prompts for judgement, code for determinism");
  });
});

describe("The work and the map", () => {
  it("finds each project the map also shows, once, by the words its entry opens with", () => {
    // Arrange
    const openings = ON_THE_MAP.map(([, opening]) => opening);

    // Act
    const found = openings.map((opening) => onTheMap(opening).length);
    const unknown = ON_THE_MAP.filter(([slug]) => bySlug(slug) === null);

    // Assert
    expect(found).toEqual(openings.map(() => 1));
    expect(unknown).toEqual([]);
  });

  it.each(ON_THE_MAP)("gives %s the year its work starts on the map", (slug, opening) => {
    // Arrange
    const [entry] = onTheMap(opening);

    // Act
    const [startsOnTheMap] = entry.k.match(YEAR);
    const [startsHere] = bySlug(slug).year.match(YEAR);

    // Assert
    expect(startsHere).toBe(startsOnTheMap);
  });

  it("pins the years the two have agreed on since the map was drawn", () => {
    // Arrange
    const agreed = {
      "rapid-okr": "2025",
      "ai-sales": "2025",
      vlm: "2026",
      "object-detection": "2024",
      distillation: "2024",
      sensai: "2022",
      "human-vision": "2022",
      "smart-manufacturing": "2020",
    };

    // Act
    const years = Object.fromEntries(Object.keys(agreed).map((slug) => [slug, bySlug(slug).year]));

    // Assert
    expect(years).toEqual(agreed);
    expect(bySlug("blend").year).toMatch(/^2025\b/);
  });
});

describe("Selectors", () => {
  it("hands on the categories, the selected four and the newest project as the file states them", () => {
    // Arrange
    const { categories, selected, newest } = data;

    // Act
    const exported = { categories: CATEGORIES, selected: SELECTED, newest: NEWEST };

    // Assert
    expect(exported).toEqual({ categories, selected, newest });
  });

  it("lists the projects in the preview's order: newest first, the selected four after the rest of their year", () => {
    // Arrange
    const expected = PREVIEW_ORDER;

    // Act
    const order = slugsOf(PROJECTS);

    // Assert
    expect(order).toEqual(expected);
    expect(SLUGS).toEqual(expected);
  });

  it("never puts an older project ahead of a newer one, and keeps the ones with no year last", () => {
    // Arrange
    const startOf = (project) => Number.parseInt(project.year || "0", 10);

    // Act
    const years = PROJECTS.map(startOf);
    const dated = years.filter((year) => year > 0);

    // Assert
    expect(years).toEqual([...years].sort((a, b) => b - a));
    expect(years.slice(0, dated.length)).toEqual(dated);
    expect(Math.min(...dated)).toBeGreaterThanOrEqual(2020);
  });

  it("sorts a copy, so the file's own order is left as written", () => {
    // Arrange
    const written = slugsOf(data.projects);

    // Act
    const sorted = slugsOf(PROJECTS);

    // Assert
    expect(written[0]).toBe("mcp-gateway");
    expect(sorted[0]).toBe("auto-fix");
    expect(PROJECTS).not.toBe(data.projects);
  });

  it("refuses a change to the shared lists or to a project in them", () => {
    // Arrange
    const project = bySlug("mcp-gateway");

    // Act
    const changes = [
      () => PROJECTS.push({}),
      () => PROJECTS.sort(),
      () => SLUGS.pop(),
      () => CATEGORIES.reverse(),
      () => SELECTED.push("x"),
      () => {
        project.title = "x";
      },
      () => project.stack.push("x"),
      () => {
        project.figures[0].value = "x";
      },
    ];

    // Assert
    changes.forEach((change) => expect(change).toThrow(TypeError));
    expect(project.title).toBe("One-Login MCP Gateway");
  });

  it("finds a project by its slug", () => {
    // Arrange
    const slugs = slugsOf(data.projects);

    // Act
    const found = slugs.map((slug) => bySlug(slug));

    // Assert
    expect(found.map((project) => project.slug)).toEqual(slugs);
    expect(bySlug("marketing-operations").title).toBe("Marketing Operations");
  });

  it.each(HOSTILE.map((value) => [JSON.stringify(value) ?? String(value), value]))(
    "returns null from bySlug for %s",
    (name, value) => {
      // Arrange
      const lookup = () => bySlug(value);

      // Act
      const result = lookup();

      // Assert
      expect(lookup).not.toThrow();
      expect(result).toBeNull();
    }
  );

  it("returns null from bySlug for a slug that differs only by case, space or a trailing slash", () => {
    // Arrange
    const near = ["MCP-GATEWAY", " mcp-gateway", "mcp-gateway ", "mcp-gateway/", "mcp_gateway"];

    // Act
    const found = near.map((value) => bySlug(value));

    // Assert
    expect(found).toEqual(near.map(() => null));
  });

  it("finds a category by its id, and returns null for one that does not exist", () => {
    // Arrange
    const ids = data.categories.map((category) => category.id);

    // Act
    const found = ids.map((id) => categoryOf(id));
    const missing = HOSTILE.map((value) => categoryOf(value));

    // Assert
    expect(found.map((category) => category.id)).toEqual(ids);
    expect(categoryOf("agents")).toEqual({ id: "agents", label: "Agents and LLMs", icon: "robot" });
    expect(missing).toEqual(HOSTILE.map(() => null));
  });

  it("lists the projects of a category in the page's order, and none for an unknown category", () => {
    // Arrange
    const ids = data.categories.map((category) => category.id);

    // Act
    const perCategory = ids.map((id) => inCategory(id));
    const unknown = HOSTILE.map((value) => inCategory(value));

    // Assert: every project is in exactly one category's list
    perCategory.forEach((projects, index) => {
      expect(projects.every((project) => project.category === ids[index])).toBe(true);
      expect(slugsOf(projects)).toEqual(PREVIEW_ORDER.filter((slug) => bySlug(slug).category === ids[index]));
    });
    expect(perCategory.flat()).toHaveLength(PROJECTS.length);
    expect(slugsOf(inCategory("venture"))).toEqual(["blend"]);
    expect(unknown).toEqual(HOSTILE.map(() => []));
  });

  it("gives the projects either side of one in the page's order", () => {
    // Arrange
    const middle = PREVIEW_ORDER[5];

    // Act
    const { previous, next } = neighbours(middle);

    // Assert
    expect(previous.slug).toBe(PREVIEW_ORDER[4]);
    expect(next.slug).toBe(PREVIEW_ORDER[6]);
  });

  it("wraps at both ends of the list", () => {
    // Arrange
    const first = PREVIEW_ORDER[0];
    const last = PREVIEW_ORDER[PREVIEW_ORDER.length - 1];

    // Act
    const atStart = neighbours(first);
    const atEnd = neighbours(last);

    // Assert
    expect(atStart.previous.slug).toBe(last);
    expect(atStart.next.slug).toBe(PREVIEW_ORDER[1]);
    expect(atEnd.previous.slug).toBe(PREVIEW_ORDER[PREVIEW_ORDER.length - 2]);
    expect(atEnd.next.slug).toBe(first);
  });

  it("gives no neighbours for a slug that is not a project", () => {
    // Arrange
    const values = HOSTILE;

    // Act
    const results = values.map((value) => neighbours(value));

    // Assert
    expect(results).toEqual(values.map(() => ({ previous: null, next: null })));
  });
});
