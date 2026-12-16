// Tests for the sitemap scripts/assemble-site.js writes: the home page and
// every page that has an address of its own, for a crawler to find.
import fs from "fs";
import path from "path";
import data from "../components/projects/projects.data.json";
import {
  REPO,
  SHELL_FILES,
  exists,
  fixtureIn,
  listedIn,
  makeWorkFolder,
  read,
  removeWorkFolder,
  shell,
  write,
} from "./assembleSiteTestKit";

const { assembleSite, sitemapOf, SITEMAP_FILE, SITE_URL } = require("../../scripts/assemble-site.js");

let tmp;
beforeEach(() => {
  tmp = makeWorkFolder();
});
afterEach(() => {
  removeWorkFolder(tmp);
});

const fixture = () => fixtureIn(tmp);

describe("assembleSite writes a sitemap", () => {
  it("lists the home page and every page that has an address of its own, each in full under the site's address", () => {
    // Arrange
    const dirs = fixture();

    // Act
    const { sitemap } = assembleSite(dirs);
    const { broken, root, namespace, addresses } = listedIn(fs.readFileSync(sitemap, "utf8"));

    // Assert
    expect(SITEMAP_FILE).toBe("sitemap.xml");
    expect(sitemap).toBe(path.join(dirs.outDir, SITEMAP_FILE));
    expect(broken).toBe(false);
    expect(root).toBe("urlset");
    expect(namespace).toBe("http://www.sitemaps.org/schemas/sitemap/0.9");
    expect(addresses).toEqual([
      "https://impravin22.github.io/logicloomer-website/",
      "https://impravin22.github.io/logicloomer-website/work/alpha/",
      "https://impravin22.github.io/logicloomer-website/work/beta-2/",
      "https://impravin22.github.io/logicloomer-website/about/",
      "https://impravin22.github.io/logicloomer-website/lab/",
    ]);
  });

  it("leaves out the not-found page, which has no address and is kept out of search results", () => {
    // Arrange
    const dirs = fixture();

    // Act
    const { sitemap } = assembleSite(dirs);
    const xml = fs.readFileSync(sitemap, "utf8");

    // Assert
    expect(exists(dirs.outDir, "404.html")).toBe(true);
    expect(xml).not.toMatch(/404|not-found/i);
  });

  it("lists each address the canonical tag of its page gives, and no other", () => {
    // Arrange
    const dirs = fixture();

    // Act
    const { sitemap } = assembleSite(dirs);
    const { addresses } = listedIn(fs.readFileSync(sitemap, "utf8"));
    const canonical = ["index.html", ...SHELL_FILES].map((file) => shell(dirs.outDir, file).canonical).filter(Boolean);

    // Assert
    expect(addresses).toEqual(canonical);
    expect(new Set(addresses).size).toBe(addresses.length);
  });

  it("lists every project of the real site once, with the home page, the about page and the lab", () => {
    // Arrange
    const { projects, ...dirs } = fixture();

    // Act
    const { sitemap, shells } = assembleSite(dirs);
    const { addresses } = listedIn(fs.readFileSync(sitemap, "utf8"));

    // Assert: every shell but the not-found page, and the home page
    expect(addresses).toHaveLength(shells.length);
    expect(addresses).toEqual([
      SITE_URL,
      ...data.projects.map((project) => `${SITE_URL}work/${project.slug}/`),
      `${SITE_URL}about/`,
      `${SITE_URL}lab/`,
    ]);
    addresses.forEach((address) => expect(address.startsWith(SITE_URL)).toBe(true));
  });

  it("is named in robots.txt, at the address it is published at", () => {
    // Arrange
    const robots = read(REPO, "public", "robots.txt");

    // Act
    const named = robots.match(/^Sitemap: (.+)$/gm);

    // Assert
    expect(named).toEqual([`Sitemap: ${SITE_URL}${SITEMAP_FILE}`]);
  });

  it("refuses an app build that already holds a sitemap, which it would overwrite", () => {
    // Arrange
    const dirs = fixture();
    write(path.join(dirs.appBuildDir, SITEMAP_FILE), "<urlset/>");
    write(path.join(dirs.outDir, "previous.txt"), "kept");

    // Act
    const assemble = () => assembleSite(dirs);

    // Assert
    expect(assemble).toThrow(`must not contain ${SITEMAP_FILE}`);
    expect(read(dirs.outDir, "previous.txt")).toBe("kept");
  });
});

describe("sitemapOf", () => {
  it("writes each address as text: the five characters XML reads as markup are escaped", () => {
    // Arrange
    const hostile = `https://example.test/?a=1&b=<2>&c="3"&d='4'</loc><loc>https://evil.example/`;

    // Act
    const xml = sitemapOf([SITE_URL, hostile]);
    const { broken, addresses } = listedIn(xml);

    // Assert: one address in, one address out, character for character
    expect(broken).toBe(false);
    expect(addresses).toEqual([SITE_URL, hostile]);
    expect(xml).toContain("&amp;b=&lt;2&gt;&amp;c=&quot;3&quot;&amp;d=&#39;4&#39;&lt;/loc&gt;");
    expect(xml).not.toContain("<loc>https://evil.example/");
  });

  it("opens with the XML declaration, and ends with a line break", () => {
    // Arrange
    const addresses = [SITE_URL];

    // Act
    const xml = sitemapOf(addresses);

    // Assert
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset ')).toBe(true);
    expect(xml.endsWith("</urlset>\n")).toBe(true);
  });

  it.each([
    ["an empty list", []],
    ["something that is not a list", SITE_URL],
    ["an address that is not text", [SITE_URL, 42]],
    ["an empty address", [""]],
  ])("refuses %s", (_, addresses) => {
    // Arrange
    const write = () => sitemapOf(addresses);

    // Act and assert
    expect(write).toThrow(/sitemap/i);
  });
});
