import fs from "fs";
import path from "path";
import {
  BASENAME,
  HOME_PATH,
  ABOUT_PATH,
  LAB_PATH,
  WORK_ROUTE,
  WORK_ID,
  ALL_WORK_ID,
  ABOUT_ID,
  CONTACT_ID,
  ALL_WORK,
  SLUG_PATTERN,
  SITE_TITLE,
  isSlug,
  workPath,
  transitionName,
  pageTitle,
} from "./routes";
import { SLUGS } from "../components/projects/projects";

// The site's addresses and names, in one place: where it is served, the path
// of each page, the name two elements share so one grows into the other, and
// the title each page puts in the tab.

const REPO = path.join(__dirname, "..", "..");
// A CSS identifier that needs no escaping.
const CSS_IDENT = /^-?[_a-zA-Z][_a-zA-Z0-9-]*$/;
const KINDS = ["plate", "title"];
const BAD_SLUGS = [
  "../x",
  "<script>",
  "",
  undefined,
  null,
  42,
  {},
  ["mcp-gateway"],
  "MCP-Gateway",
  "mcp gateway",
  "mcp_gateway",
  "mcp-gateway/",
  "/mcp-gateway",
  "a/b",
  "a%2Fb",
  `caf${String.fromCharCode(0x00e9)}`,
  "x;} body{display:none} .y{",
  "x\n",
  " mcp-gateway",
];
const BAD_KINDS = ["card", "", undefined, null, "Plate", "plate ", "plate;x", "__proto__", "constructor", "toString", 0, {}];

describe("Where the site is served", () => {
  it("names the folder the site is published under, the same one package.json builds for", () => {
    // Arrange
    const { homepage } = JSON.parse(fs.readFileSync(path.join(REPO, "package.json"), "utf8"));

    // Act
    const published = new URL(homepage).pathname;

    // Assert
    expect(BASENAME).toBe("/logicloomer-website");
    expect(published).toBe(BASENAME);
  });

  it("gives every page a path that starts and ends with a slash, since each is a folder with its own index", () => {
    // Arrange
    const paths = { HOME_PATH, ABOUT_PATH, LAB_PATH };

    // Act
    const malformed = Object.entries(paths).filter(([, value]) => !/^\/(?:[a-z0-9-]+\/)*$/.test(value));

    // Assert
    expect(paths).toEqual({ HOME_PATH: "/", ABOUT_PATH: "/about/", LAB_PATH: "/lab/" });
    expect(malformed).toEqual([]);
  });

  it("names the route a case page is matched by", () => {
    // Arrange
    const slug = "mcp-gateway";

    // Act
    const filled = WORK_ROUTE.replace(":slug", slug);

    // Assert
    expect(WORK_ROUTE).toBe("/work/:slug/");
    expect(filled).toBe(workPath(slug));
  });
});

describe("workPath", () => {
  it.each(SLUGS)("gives the case page of %s its own folder under /work/", (slug) => {
    // Arrange
    const expected = `/work/${slug}/`;

    // Act
    const result = workPath(slug);

    // Assert
    expect(result).toBe(expected);
  });

  it.each(BAD_SLUGS.map((slug) => [JSON.stringify(slug) ?? String(slug), slug]))(
    "throws for %s, which is not a slug",
    (shown, slug) => {
      // Arrange
      const build = () => workPath(slug);

      // Act and Assert
      expect(build).toThrow(TypeError);
      expect(build).toThrow(/slug/);
    }
  );

  it("keeps a long hostile value out of its error message", () => {
    // Arrange
    const huge = "<".repeat(100000);

    // Act
    let message = "";
    try {
      workPath(huge);
    } catch (error) {
      message = error.message;
    }

    // Assert
    expect(message.length).toBeGreaterThan(0);
    expect(message.length).toBeLessThan(200);
  });
});

describe("isSlug", () => {
  it("accepts lower-case letters, digits and hyphens, and nothing else", () => {
    // Arrange
    const good = ["mcp-gateway", "cv-fit", "vlm", "a", "2026", "a-1-b"];

    // Act
    const accepted = good.filter(isSlug);
    const rejected = BAD_SLUGS.filter((value) => !isSlug(value));

    // Assert
    expect(accepted).toEqual(good);
    expect(rejected).toEqual(BAD_SLUGS);
    expect(SLUG_PATTERN.source).toBe("^[a-z0-9-]+$");
    expect(SLUG_PATTERN.flags).toBe("");
  });

  it("accepts every slug in the data", () => {
    // Arrange
    const slugs = SLUGS;

    // Act
    const refused = slugs.filter((slug) => !isSlug(slug));

    // Assert
    expect(slugs.length).toBeGreaterThan(20);
    expect(refused).toEqual([]);
  });
});

describe("transitionName", () => {
  it("names a project's chart and its title, each with a name of its own", () => {
    // Arrange
    const slug = "mcp-gateway";

    // Act
    const names = KINDS.map((kind) => transitionName(kind, slug));

    // Assert
    expect(names).toEqual(["vt-plate-mcp-gateway", "vt-title-mcp-gateway"]);
  });

  it("gives every project and kind a valid CSS identifier that no other pair shares", () => {
    // Arrange
    const pairs = SLUGS.flatMap((slug) => KINDS.map((kind) => [kind, slug]));

    // Act
    const names = pairs.map(([kind, slug]) => transitionName(kind, slug));

    // Assert
    expect(names.filter((name) => !CSS_IDENT.test(name))).toEqual([]);
    expect(new Set(names).size).toBe(pairs.length);
  });

  it("stays a valid identifier for a slug that starts with a digit or a hyphen", () => {
    // Arrange
    const slugs = ["2026", "-", "--x", "0-day"];

    // Act
    const names = slugs.map((slug) => transitionName("plate", slug));

    // Assert
    expect(names.filter((name) => !CSS_IDENT.test(name))).toEqual([]);
  });

  it.each(BAD_KINDS.map((kind) => [JSON.stringify(kind) ?? String(kind), kind]))("throws for the kind %s", (shown, kind) => {
    // Arrange
    const build = () => transitionName(kind, "mcp-gateway");

    // Act and Assert
    expect(build).toThrow(TypeError);
    expect(build).toThrow(/kind/);
  });

  it.each(BAD_SLUGS.map((slug) => [JSON.stringify(slug) ?? String(slug), slug]))(
    "throws for the slug %s, so no page can write a style rule through a name",
    (shown, slug) => {
      // Arrange
      const build = () => transitionName("plate", slug);

      // Act and Assert
      expect(build).toThrow(TypeError);
      expect(build).toThrow(/slug/);
    }
  );
});

describe("Page titles", () => {
  it("keeps the home page's title the one the built page already has", () => {
    // Arrange
    const html = fs.readFileSync(path.join(REPO, "public", "index.html"), "utf8");

    // Act
    const [, inPage] = /<title>([^<]*)<\/title>/.exec(html);

    // Assert
    expect(SITE_TITLE).toBe("Pravy, AI Forward Deployment Lead");
    expect(inPage).toBe(SITE_TITLE);
  });

  it("names any other page first, then the site's owner", () => {
    // Arrange
    const names = ["About", "One-Login MCP Gateway", "Page not found"];

    // Act
    const titles = names.map(pageTitle);

    // Assert
    expect(titles).toEqual(["About | Pravy", "One-Login MCP Gateway | Pravy", "Page not found | Pravy"]);
  });

  it("trims the name, and gives every page a title of its own", () => {
    // Arrange
    const names = ["  Lab  ", "About", "Lab"];

    // Act
    const titles = names.map(pageTitle);

    // Assert
    expect(titles[0]).toBe("Lab | Pravy");
    expect(new Set([SITE_TITLE, titles[1], titles[2]]).size).toBe(3);
  });

  it.each([["an empty name", ""], ["a name of spaces", "   "], ["no name", undefined], ["null", null], ["a number", 7], ["an object", {}]])(
    "falls back to the site's title for %s",
    (what, name) => {
      // Arrange
      const build = () => pageTitle(name);

      // Act
      const title = build();

      // Assert
      expect(title).toBe(SITE_TITLE);
    }
  );
});

describe("The home page's sections", () => {
  const SRC = path.join(REPO, "src");
  // A section's id written out by hand: as an element's id, or as the
  // fragment of an address.
  const BY_HAND = /\bid="(?:work|all-work|about|contact)"|#(?:work|all-work|about|contact)(?=["'`\s])/g;

  const sourceFilesIn = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) return sourceFilesIn(file);
      return entry.name.endsWith(".js") && !entry.name.endsWith(".test.js") ? [file] : [];
    });

  it("names the four sections a link can land on", () => {
    // Arrange
    const expected = { work: "work", allWork: "all-work", about: "about", contact: "contact" };

    // Act
    const named = { work: WORK_ID, allWork: ALL_WORK_ID, about: ABOUT_ID, contact: CONTACT_ID };

    // Assert
    expect(named).toEqual(expected);
  });

  it("writes the address of the list of every project from the home page's path and that section's id", () => {
    // Arrange
    const expected = "/#all-work";

    // Act
    const written = ALL_WORK;

    // Assert
    expect(written).toBe(expected);
    expect(written).toBe(`${HOME_PATH}#${ALL_WORK_ID}`);
  });

  it("is the one place their ids are written: no other source file spells one out", () => {
    // Arrange
    const files = sourceFilesIn(SRC).filter((file) => path.basename(file) !== "routes.js");

    // Act
    const byHand = files.flatMap((file) =>
      [...fs.readFileSync(file, "utf8").matchAll(BY_HAND)].map((match) => `${path.relative(SRC, file)}: ${match[0]}`)
    );

    // Assert
    expect(files.length).toBeGreaterThan(40);
    expect(byHand).toEqual([]);
  });
});
