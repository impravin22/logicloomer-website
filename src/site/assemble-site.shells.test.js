// Tests for the page shells scripts/assemble-site.js writes: a copy of the
// app's page at the address of every page the app has, so a link to a case
// page arrives with no rewrite on the host.
import fs from "fs";
import path from "path";
import data from "../components/projects/projects.data.json";
import { SLUGS } from "../components/projects/projects";
import { BASENAME, SITE_TITLE, SLUG_PATTERN, pageTitle } from "../navigation/routes";
import {
  APP_HTML,
  BUNDLE,
  REPO,
  SHELL_FILES,
  TWO_PROJECTS,
  exists,
  fixtureIn,
  makeWorkFolder,
  read,
  removeWorkFolder,
  shell,
  write,
} from "./assembleSiteTestKit";

const {
  assembleSite,
  SHELL_ROOTS,
  SITE_URL,
  SLUG_PATTERN: SCRIPT_SLUG_PATTERN,
} = require("../../scripts/assemble-site.js");

let tmp;
beforeEach(() => {
  tmp = makeWorkFolder();
});
afterEach(() => {
  removeWorkFolder(tmp);
});

const fixture = () => fixtureIn(tmp);

describe("assembleSite writes a page shell for every page the app has", () => {
  it("writes a copy of the app's page for each project, the about page, the lab and the not-found page", () => {
    // Arrange
    const dirs = fixture();

    // Act
    assembleSite(dirs);

    // Assert
    SHELL_FILES.forEach((file) => expect(exists(dirs.outDir, file)).toBe(true));
    expect(fs.readdirSync(path.join(dirs.outDir, "work")).sort()).toEqual(["alpha", "beta-2"]);
  });

  it("leaves the home page as the build made it", () => {
    // Arrange
    const dirs = fixture();

    // Act
    assembleSite(dirs);

    // Assert
    expect(read(dirs.outDir, "index.html")).toBe(APP_HTML);
    expect(read(dirs.appBuildDir, "index.html")).toBe(APP_HTML);
  });

  it.each(SHELL_FILES)("keeps the app itself in %s: the root element and the bundle, at its address from the server's root", (file) => {
    // Arrange
    const dirs = fixture();

    // Act
    assembleSite(dirs);
    const { html, doc } = shell(dirs.outDir, file);

    // Assert
    expect(html).toContain(BUNDLE);
    expect(doc.querySelectorAll("#root")).toHaveLength(1);
    expect(doc.querySelectorAll("title")).toHaveLength(1);
    expect(doc.querySelectorAll("script")).toHaveLength(1);
  });

  it("gives a project's shell its own title, description, sharing tags and canonical address", () => {
    // Arrange
    const dirs = fixture();

    // Act
    assembleSite(dirs);
    const { title, description, ogTitle, ogDescription, ogUrl, canonical, robots } = shell(dirs.outDir, "work/beta-2/index.html");

    // Assert
    expect(title).toBe("Beta, Second | Pravy");
    expect(description).toBe("Does the second thing.");
    expect(ogTitle).toBe("Beta, Second | Pravy");
    expect(ogDescription).toBe("Does the second thing.");
    expect(ogUrl).toBe("https://impravin22.github.io/logicloomer-website/work/beta-2/");
    expect(canonical).toBe("https://impravin22.github.io/logicloomer-website/work/beta-2/");
    expect(robots).toBeNull();
  });

  it.each([
    ["about/index.html", "About", "about/", /^Now I lead a forward-deployed AI pod/],
    ["lab/index.html", "Lab", "lab/", /^Pick a request and watch it route/],
  ])("gives %s its own title, description and canonical address", (file, name, address, opening) => {
    // Arrange
    const dirs = fixture();

    // Act
    assembleSite(dirs);
    const { title, description, ogTitle, ogDescription, ogUrl, canonical } = shell(dirs.outDir, file);

    // Assert
    expect(title).toBe(pageTitle(name));
    expect(ogTitle).toBe(title);
    expect(description).toMatch(opening);
    expect(ogDescription).toBe(description);
    expect(ogUrl).toBe(`${SITE_URL}${address}`);
    expect(canonical).toBe(`${SITE_URL}${address}`);
  });

  it("gives the not-found page no address of its own, and keeps it out of search results", () => {
    // Arrange
    const dirs = fixture();

    // Act
    assembleSite(dirs);
    const { title, description, ogTitle, ogUrl, canonical, robots } = shell(dirs.outDir, "404.html");

    // Assert
    expect(title).toBe(pageTitle("Not found"));
    expect(ogTitle).toBe(title);
    expect(description).toMatch(/^The link may be old/);
    expect(ogUrl).toBeNull();
    expect(canonical).toBeNull();
    expect(robots).toBe("noindex");
  });

  it("gives every shell a title no other page has", () => {
    // Arrange
    const dirs = fixture();

    // Act
    assembleSite(dirs);
    const titles = [shell(dirs.outDir, "index.html").title, ...SHELL_FILES.map((file) => shell(dirs.outDir, file).title)];

    // Assert
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("writes a description as plain text: the marks for strong words and the line breaks are left out", () => {
    // Arrange
    const dirs = { ...fixture(), projects: [{ slug: "alpha", title: "Alpha", useCase: "It is **read-only**\n  by design." }] };

    // Act
    assembleSite(dirs);
    const { description, ogDescription } = shell(dirs.outDir, "work/alpha/index.html");

    // Assert
    expect(description).toBe("It is read-only by design.");
    expect(ogDescription).toBe("It is read-only by design.");
  });

  it("takes only the slug, the title and the use case from a project: no other field reaches a shell", () => {
    // Arrange
    const secret = "A field the page shell must not publish.";
    const dirs = { ...fixture(), projects: [{ slug: "alpha", title: "Alpha", useCase: "Does the first thing.", notes: secret, brief: secret }] };

    // Act
    assembleSite(dirs);

    // Assert
    expect(read(dirs.outDir, "work/alpha/index.html")).not.toContain(secret);
  });
});

describe("assembleSite writes hostile project text as text", () => {
  const HOSTILE_TITLE = '</title><script>alert("title")</script><img src=x onerror=alert(1)> & $& $\' $` $1 $$';
  const HOSTILE_USE = '"><script>alert("use")</script><meta http-equiv="refresh" content="0;url=https://evil.example/"> \' onload="alert(2)" & $& $\' $1';

  const assembled = () => {
    const dirs = { ...fixture(), projects: [{ slug: "alpha", title: HOSTILE_TITLE, useCase: HOSTILE_USE }] };
    assembleSite(dirs);
    return shell(dirs.outDir, "work/alpha/index.html");
  };

  it("shows a hostile title as the title, character for character", () => {
    // Arrange
    const expected = pageTitle(HOSTILE_TITLE);

    // Act
    const { title, ogTitle } = assembled();

    // Assert
    expect(title).toBe(expected);
    expect(ogTitle).toBe(expected);
  });

  it("shows a hostile use case as the description, character for character", () => {
    // Arrange
    const expected = HOSTILE_USE;

    // Act
    const { description, ogDescription } = assembled();

    // Assert
    expect(description).toBe(expected);
    expect(ogDescription).toBe(expected);
  });

  it("adds no element and no attribute to the page: one script, the bundle, and no refresh", () => {
    // Arrange
    const { doc } = assembled();

    // Act
    const scripts = [...doc.querySelectorAll("script")];
    const handlers = [...doc.querySelectorAll("*")].flatMap((element) =>
      [...element.attributes].filter((attribute) => /^on/i.test(attribute.name)).map((attribute) => attribute.name)
    );

    // Assert
    expect(scripts).toHaveLength(1);
    expect(scripts[0].getAttribute("src")).toBe("/logicloomer-website/static/js/main.js");
    expect(doc.querySelector("img")).toBeNull();
    expect(doc.querySelector('meta[http-equiv="refresh"]')).toBeNull();
    expect(handlers).toEqual([]);
    expect(doc.querySelectorAll("title")).toHaveLength(1);
    expect(doc.querySelectorAll("#root")).toHaveLength(1);
  });

  it("leaves every other shell as it would have been", () => {
    // Arrange
    const dirs = { ...fixture(), projects: [{ slug: "alpha", title: HOSTILE_TITLE, useCase: HOSTILE_USE }] };

    // Act
    assembleSite(dirs);
    const about = shell(dirs.outDir, "about/index.html");

    // Assert
    expect(about.title).toBe(pageTitle("About"));
    expect(about.html).not.toContain("alert");
  });
});

describe("assembleSite refuses a page shell it cannot write safely", () => {
  // Every refusal comes before anything is deleted or written.
  const refused = (dirs, message) => {
    write(path.join(dirs.outDir, "previous.txt"), "kept");
    expect(() => assembleSite(dirs)).toThrow(message);
    expect(read(dirs.outDir, "previous.txt")).toBe("kept");
    expect(exists(dirs.outDir, "work")).toBe(false);
    expect(exists(dirs.outDir, "404.html")).toBe(false);
  };

  it.each([
    ["a path that climbs out of the folder", "../../etc"],
    ["a path with a folder in it", "work/alpha"],
    ["a dot", "."],
    ["two dots", ".."],
    ["a capital letter", "Alpha"],
    ["a space", "alpha beta"],
    ["an encoded slash", "alpha%2Fbeta"],
    ["a null byte", "alpha\u0000"],
    ["a line break at its end", "alpha\n"],
    ["markup", "<script>"],
    ["nothing", ""],
    ["a number", 42],
    ["no slug at all", undefined],
  ])("refuses a project whose slug is %s", (_, slug) => {
    // Arrange
    const dirs = { ...fixture(), projects: [{ slug, title: "Alpha", useCase: "Does the first thing." }] };

    // Act and assert
    refused(dirs, /slug/);
  });

  it("refuses two projects that share a slug, since the second would overwrite the first", () => {
    // Arrange
    const dirs = { ...fixture(), projects: [TWO_PROJECTS[0], { ...TWO_PROJECTS[1], slug: "alpha" }] };

    // Act and assert
    refused(dirs, /share the slug alpha/);
  });

  it.each([
    ["no title", { slug: "alpha", useCase: "Does the first thing." }, /alpha has no title/],
    ["a title of spaces", { slug: "alpha", title: "   ", useCase: "Does the first thing." }, /alpha has no title/],
    ["a title that is not text", { slug: "alpha", title: ["Alpha"], useCase: "Does the first thing." }, /alpha has no title/],
    ["no use case", { slug: "alpha", title: "Alpha" }, /alpha has no useCase/],
    ["an empty use case", { slug: "alpha", title: "Alpha", useCase: "" }, /alpha has no useCase/],
  ])("refuses a project with %s", (_, project, message) => {
    // Arrange
    const dirs = { ...fixture(), projects: [project] };

    // Act and assert
    refused(dirs, message);
  });

  it.each([
    ["an empty list", []],
    ["something that is not a list", { alpha: TWO_PROJECTS[0] }],
    ["a list holding something that is not a project", [null]],
  ])("refuses %s of projects", (_, projects) => {
    // Arrange
    const dirs = { ...fixture(), projects };

    // Act and assert
    refused(dirs, /project/);
  });

  it.each([
    ["the title", /<title>[^<]*<\/title>/, "<title>"],
    ["the description", /<meta name="description"[^>]*>/, "description"],
    ["the canonical address", /<link rel="canonical"[^>]*>/, "canonical"],
    ["og:title", /<meta property="og:title"[^>]*>/, "og:title"],
    ["og:description", /<meta property="og:description"[^>]*>/, "og:description"],
    ["og:url", /<meta property="og:url"[^>]*>/, "og:url"],
  ])("refuses an app page that lacks %s, rather than publish a shell that keeps the home page's", (_, tag, named) => {
    // Arrange
    const dirs = fixture();
    write(path.join(dirs.appBuildDir, "index.html"), APP_HTML.replace(tag, ""));

    // Act and assert
    refused(dirs, named);
  });

  it("refuses an app page with two titles, where one would keep the home page's words", () => {
    // Arrange
    const dirs = fixture();
    write(path.join(dirs.appBuildDir, "index.html"), APP_HTML.replace("</head>", "<title>Another</title></head>"));

    // Act and assert
    refused(dirs, /<title>/);
  });

  it.each(SHELL_ROOTS)("refuses an app build that already holds %s, which a shell is written to", (name) => {
    // Arrange
    const dirs = fixture();
    write(path.join(dirs.appBuildDir, name.includes(".") ? name : path.join(name, "index.html")), "not a shell");

    // Act and assert
    refused(dirs, `must not contain ${name}`);
  });
});

describe("the page shells of the real site", () => {
  const assembleReal = () => {
    const { projects, ...dirs } = fixture();
    assembleSite(dirs);
    return dirs;
  };

  it("writes one shell for every project the app lists, and for no other slug", () => {
    // Arrange
    const dirs = assembleReal();

    // Act
    const written = fs.readdirSync(path.join(dirs.outDir, "work")).sort();

    // Assert
    expect(written).toEqual([...SLUGS].sort());
    expect(written).toHaveLength(data.projects.length);
    written.forEach((slug) => expect(exists(dirs.outDir, "work", slug, "index.html")).toBe(true));
  });

  it.each(data.projects.map((project) => [project.slug, project]))(
    "titles the shell of %s as the case page titles itself, and describes it with its use case",
    (slug, project) => {
      // Arrange
      const dirs = assembleReal();

      // Act
      const { title, description, ogTitle, ogUrl, canonical } = shell(dirs.outDir, `work/${slug}/index.html`);

      // Assert
      expect(title).toBe(pageTitle(project.title));
      expect(ogTitle).toBe(pageTitle(project.title));
      expect(description).toBe(project.useCase.replace(/\*\*/g, ""));
      expect(canonical).toBe(`https://impravin22.github.io${BASENAME}/work/${slug}/`);
      expect(ogUrl).toBe(canonical);
    }
  );

  it.each([
    ["about/index.html", "About"],
    ["lab/index.html", "Lab"],
    ["404.html", "Not found"],
  ])("titles %s as that page titles itself", (file, name) => {
    // Arrange
    const dirs = assembleReal();

    // Act
    const { title } = shell(dirs.outDir, file);

    // Assert
    expect(title).toBe(pageTitle(name));
  });

  it("can rewrite the real page: public/index.html holds each tag a shell replaces, once", () => {
    // Arrange
    const dirs = fixture();
    write(path.join(dirs.appBuildDir, "index.html"), read(REPO, "public", "index.html"));

    // Act
    assembleSite(dirs);
    const home = shell(dirs.outDir, "index.html");
    const beta = shell(dirs.outDir, "work/beta-2/index.html");

    // Assert
    expect(home.title).toBe(SITE_TITLE);
    expect(home.ogTitle).toBe(SITE_TITLE);
    expect(home.ogDescription).toBe(home.description);
    expect(home.canonical).toBe(SITE_URL);
    expect(home.ogUrl).toBe(SITE_URL);
    expect(beta.title).toBe("Beta, Second | Pravy");
    expect(beta.description).toBe("Does the second thing.");
    expect(beta.canonical).toBe(`${SITE_URL}work/beta-2/`);
    expect(beta.doc.querySelectorAll("title")).toHaveLength(1);
  });

  it("names the site's address as package.json builds it, and checks a slug as the app does", () => {
    // Arrange
    const pkg = JSON.parse(read(REPO, "package.json"));

    // Act
    const served = new URL(SITE_URL);

    // Assert
    expect(SITE_URL).toBe(`${pkg.homepage}/`);
    expect(served.pathname).toBe(`${BASENAME}/`);
    expect(SCRIPT_SLUG_PATTERN.source).toBe(SLUG_PATTERN.source);
    expect(SCRIPT_SLUG_PATTERN.flags).toBe(SLUG_PATTERN.flags);
  });
});
