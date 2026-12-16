import fs from "fs";
import path from "path";
import vm from "vm";
import { readStoredMode } from "./ThemeMode";
import { THEME_KEY, dark, light } from "../components/Themes";
import { SITE_TITLE } from "../navigation/routes";

// public/index.html sets the theme before React mounts, so the page never
// flashes the wrong ground: an inline script reads the stored choice and
// writes it on the root element, and an inline sheet paints the ground for
// it. Both are plain text outside the bundle, so these tests hold them to
// the theme: the same key, the same decision as the app, the same colours.

const HTML = fs.readFileSync(path.join(__dirname, "..", "..", "public", "index.html"), "utf8");
const page = new DOMParser().parseFromString(HTML, "text/html");
const inlineScripts = [...page.querySelectorAll("script")].filter((script) => !script.hasAttribute("src"));
const inlineSheets = [...page.querySelectorAll("style")];
const HEX_COLOUR = /#[0-9a-f]{6}\b/gi;

/**
 * Runs the page's inline script against a stand-in for the browser.
 *
 * @param {{read: function(string): ?string}|{blocked: boolean}} storage How
 *     local storage answers, or `blocked` for a browser where reaching for it
 *     throws.
 * @returns {{attributes: Object<string, string>, keys: Array<string>}} What
 *     the script wrote on the root element, and every key it read.
 */
const runScript = (storage) => {
  const attributes = {};
  const keys = [];
  const fakeWindow = {};
  Object.defineProperty(fakeWindow, "localStorage", {
    get() {
      if (storage.blocked) throw new Error("The operation is insecure.");
      return {
        getItem: (key) => {
          keys.push(key);
          return storage.read(key);
        },
      };
    },
  });
  const fakeDocument = { documentElement: { setAttribute: (name, value) => Object.assign(attributes, { [name]: value }) } };
  // The page's own script, in a context that holds the two stand-ins and nothing else.
  vm.runInNewContext(inlineScripts[0].textContent, { window: fakeWindow, document: fakeDocument });
  return { attributes, keys };
};

const holding = (value) => ({ read: () => value });

const HOSTILE = ["LIGHT", " light", "light\n", "constructor", "__proto__", '"><script>alert(1)</script>', '{"mode":"light"}', "", "null"];

describe("The script that sets the theme before the page is drawn", () => {
  it("is the page's one inline script, in the head, and runs before anything is drawn", () => {
    // Arrange
    const [script] = inlineScripts;

    // Act
    const waits = ["defer", "async", "type"].filter((name) => script.hasAttribute(name));

    // Assert
    expect(inlineScripts).toHaveLength(1);
    expect(script.closest("head")).not.toBeNull();
    expect(waits).toEqual([]);
  });

  it("reads the key the app stores the choice under, and nothing else", () => {
    // Arrange
    const storage = holding("light");

    // Act
    const { keys } = runScript(storage);

    // Assert
    expect(keys).toEqual([THEME_KEY]);
  });

  it.each([
    ["no stored choice", null, "dark"],
    ["a stored choice of light", "light", "light"],
    ["a stored choice of dark", "dark", "dark"],
  ])("writes the theme on the root element for %s", (_, stored, expected) => {
    // Arrange
    const storage = holding(stored);

    // Act
    const { attributes } = runScript(storage);

    // Assert
    expect(attributes).toEqual({ "data-theme": expected });
  });

  it("reads the stored choice on every address: it never looks at where the page is", () => {
    // Arrange: the stand-in window has no location to read
    const storage = holding("light");

    // Act
    const { attributes } = runScript(storage);

    // Assert
    expect(inlineScripts[0].textContent).not.toMatch(/location|preview/);
    expect(attributes).toEqual({ "data-theme": "light" });
  });

  it.each(HOSTILE.map((value) => [JSON.stringify(value), value]))(
    "writes dark for the stored value %s, and never the value itself",
    (_, stored) => {
      // Arrange
      const storage = holding(stored);

      // Act
      const { attributes } = runScript(storage);

      // Assert
      expect(attributes).toEqual({ "data-theme": "dark" });
    }
  );

  it("writes dark when reaching for storage throws, as in a private window", () => {
    // Arrange
    const storage = { blocked: true };

    // Act
    const { attributes } = runScript(storage);

    // Assert
    expect(attributes).toEqual({ "data-theme": "dark" });
  });

  it("writes dark when reading the stored value throws", () => {
    // Arrange
    const storage = {
      read: () => {
        throw new Error("Storage is not readable.");
      },
    };

    // Act
    const { attributes } = runScript(storage);

    // Assert
    expect(attributes).toEqual({ "data-theme": "dark" });
  });

  it.each([null, "light", "dark", ...HOSTILE].map((value) => [JSON.stringify(value), value]))(
    "decides as the app does for the stored value %s, so the page never changes theme as React mounts",
    (_, stored) => {
      // Arrange
      window.localStorage.clear();
      if (stored !== null) window.localStorage.setItem(THEME_KEY, stored);

      // Act
      const before = runScript({ read: (key) => window.localStorage.getItem(key) }).attributes["data-theme"];
      const after = readStoredMode();

      // Assert
      expect(before).toBe(after);
      window.localStorage.clear();
    }
  );
});

describe("The colours index.html holds", () => {
  const sheet = inlineSheets.map((style) => style.textContent).join("\n");
  const declared = (selector, property) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rule = new RegExp(`(?:^|})\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(sheet);
    const value = rule ? new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`).exec(rule[1]) : null;
    return value ? value[1].trim() : null;
  };

  it("paints the dark ground with the dark theme's paper, when no choice is written or scripting is off", () => {
    // Arrange
    const selector = "html";

    // Act
    const ground = declared(selector, "background");
    const scheme = declared(selector, "color-scheme");

    // Assert
    expect(ground).toBe(dark.paper);
    expect(scheme).toBe(dark.mode);
  });

  it("paints the light ground with the light theme's paper", () => {
    // Arrange
    const selector = 'html[data-theme="light"]';

    // Act
    const ground = declared(selector, "background");
    const scheme = declared(selector, "color-scheme");

    // Assert
    expect(ground).toBe(light.paper);
    expect(scheme).toBe(light.mode);
  });

  it("names the browser bar's colour with the dark theme's paper", () => {
    // Arrange
    const meta = page.querySelector('meta[name="theme-color"]');

    // Act
    const colour = meta.getAttribute("content");

    // Assert
    expect(colour).toBe(dark.paper);
  });

  it("holds no colour that is not one of the two grounds", () => {
    // Arrange
    const grounds = [dark.paper, light.paper];

    // Act
    const literals = [...new Set(HTML.match(HEX_COLOUR))];
    const strays = literals.filter((literal) => !grounds.includes(literal));

    // Assert
    expect(literals.sort()).toEqual([...grounds].sort());
    expect(strays).toEqual([]);
  });
});

describe("The page's own title", () => {
  it("is the site's title, the one the home page sets when it mounts", () => {
    // Arrange
    const title = page.querySelector("title");

    // Act
    const written = title.textContent;

    // Assert
    expect(written).toBe(SITE_TITLE);
  });
});
