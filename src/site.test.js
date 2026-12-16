import fs from "fs";
import path from "path";
import * as site from "./components/site";
import { BASENAME } from "./navigation/routes";

// The site's fixed addresses. The app has pages at more than one depth, so
// an address beside the app has to read the same from every one of them.

const { CV_URL, MAP_URL, EMAIL, GITHUB_URL, GITLAB_URL, PHONE, PHONE_URL, siteHref } = site;
const PUBLIC_DIR = path.join(__dirname, "..", "public");
const ORIGIN = "https://impravin22.github.io";
const PAGES = ["/", "/work/mcp-gateway/", "/about/", "/lab/", "/work/not-a-project/"].map(
  (page) => `${ORIGIN}${BASENAME}${page}`
);

// An address that runs script, put together here so no line of this file is one.
const SCRIPT_ADDRESS = ["javascript", "alert(1)"].join(":");

describe("siteHref", () => {
  it.each([
    ["/", "/logicloomer-website/"],
    ["/about/", "/logicloomer-website/about/"],
    ["/#work", "/logicloomer-website/#work"],
    ["/work/mcp-gateway/", "/logicloomer-website/work/mcp-gateway/"],
  ])("writes %s under the folder the site is published in", (given, expected) => {
    // Arrange
    const sitePath = given;

    // Act
    const href = siteHref(sitePath);

    // Assert
    expect(href).toBe(expected);
    expect(href.startsWith(`${BASENAME}/`)).toBe(true);
  });

  it.each([["about/"], [""], ["./map/"], ["https://evil.example/"], [SCRIPT_ADDRESS], [null], [undefined], [42]])(
    "refuses %p, which is not a path from the site's root",
    (given) => {
      // Arrange
      const write = () => siteHref(given);

      // Act and assert
      expect(write).toThrow(TypeError);
    }
  );

  it("keeps a path that starts with two slashes inside this site", () => {
    // Arrange
    const hostile = "//evil.example/";

    // Act
    const resolved = new URL(siteHref(hostile), PAGES[0]);

    // Assert
    expect(resolved.origin).toBe(ORIGIN);
  });
});

describe("The CV and the map", () => {
  it("are written from the server's root, under the site's folder", () => {
    // Arrange
    const expected = { cv: "/logicloomer-website/Pravy_CV.pdf", map: "/logicloomer-website/map/" };

    // Act
    const written = { cv: CV_URL, map: MAP_URL };

    // Assert
    expect(written).toEqual(expected);
  });

  it.each(PAGES)("resolve to the same two addresses from %s", (page) => {
    // Arrange
    const base = page;

    // Act
    const cv = new URL(CV_URL, base).href;
    const map = new URL(MAP_URL, base).href;

    // Assert
    expect(cv).toBe(`${ORIGIN}/logicloomer-website/Pravy_CV.pdf`);
    expect(map).toBe(`${ORIGIN}/logicloomer-website/map/`);
  });

  it("names a CV that public/ really holds", () => {
    // Arrange
    const file = path.join(PUBLIC_DIR, path.basename(CV_URL));

    // Act
    const held = fs.existsSync(file);

    // Assert
    expect(held).toBe(true);
  });
});

describe("Every address the site names", () => {
  it("is absolute: none is resolved against the page the reader is on", () => {
    // Arrange
    const addresses = Object.entries(site).filter(([name]) => name.endsWith("_URL"));

    // Act
    const relative = addresses.filter(([, value]) => !/^(\/(?!\/)|https:\/\/|tel:)/.test(value)).map(([name]) => name);

    // Assert
    expect(addresses.map(([name]) => name).sort()).toEqual(["CV_URL", "GITHUB_URL", "GITLAB_URL", "MAP_URL", "PHONE_URL"]);
    expect(relative).toEqual([]);
  });

  it("keeps the owner's address, profiles and phone number as they were", () => {
    // Arrange
    const expected = {
      EMAIL: "impravin22@gmail.com",
      GITHUB_URL: "https://github.com/impravin22",
      GITLAB_URL: "https://gitlab.com/impravin22",
      PHONE_URL: `tel:${PHONE.replace(/\s+/g, "")}`,
    };

    // Act
    const written = { EMAIL, GITHUB_URL, GITLAB_URL, PHONE_URL };

    // Assert
    expect(written).toEqual(expected);
  });
});
