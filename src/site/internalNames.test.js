// The loader of the private list of internal names. Every name in this file
// is made up: the real list is kept out of git, and these tests prove the
// loader with synthetic rules only.
import fs from "fs";
import os from "os";
import path from "path";
import {
  DEFAULT_INTERNAL_NAMES_FILE,
  INTERNAL_NAMES_ENV,
  KEY_SCOPE,
  TEXT_SCOPE,
  internalNamesFile,
  loadInternalNames,
  nameRulesFrom,
} from "./internalNames";

const SYNTHETIC = [
  { name: "ORB", pattern: "\\borb\\b", flags: "gi" },
  { name: "Acmeworks", pattern: "acmeworks", flags: "gi" },
  { name: "zephyr backend", pattern: "zephyrs?(?:\\s|[-_])*backend", flags: "gi" },
  { name: "key: orb or acmeworks", pattern: "orb|acmeworks", flags: "i" },
];

const realEnv = process.env[INTERNAL_NAMES_ENV];
let tmp;

const writeList = (content, name = "names.json") => {
  const file = path.join(tmp, name);
  fs.writeFileSync(file, typeof content === "string" ? content : JSON.stringify(content));
  return file;
};

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "internal-names-"));
});

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
  if (realEnv === undefined) delete process.env[INTERNAL_NAMES_ENV];
  else process.env[INTERNAL_NAMES_ENV] = realEnv;
});

describe("nameRulesFrom", () => {
  it("makes one rule for each entry, with what it finds in a text", () => {
    // Arrange
    const text = "Built on ACMEWORKS, beside the Orb and zephyr-backend; an orbit is not one.";

    // Act
    const rules = nameRulesFrom(SYNTHETIC);
    const found = rules.filter((rule) => rule.scope === TEXT_SCOPE).map((rule) => [rule.name, rule.find(text)]);

    // Assert
    expect(rules.map((rule) => rule.name)).toEqual(SYNTHETIC.map((entry) => entry.name));
    expect(found).toEqual([
      ["ORB", ["Orb"]],
      ["Acmeworks", ["ACMEWORKS"]],
      ["zephyr backend", ["zephyr-backend"]],
    ]);
  });

  it("says whether a text holds a name, time after time, with no state kept between calls", () => {
    // Arrange
    const [, acmeworks] = nameRulesFrom(SYNTHETIC);

    // Act
    const answers = [acmeworks.test("on Acmeworks"), acmeworks.test("on Acmeworks"), acmeworks.test("on nothing")];

    // Assert
    expect(answers).toEqual([true, true, false]);
  });

  it("finds every match of a rule written without the global flag", () => {
    // Arrange
    const [rule] = nameRulesFrom([{ name: "Acmeworks", pattern: "acmeworks", flags: "i" }]);

    // Act
    const found = rule.find("Acmeworks, then ACMEWORKS again");

    // Assert
    expect(found).toEqual(["Acmeworks", "ACMEWORKS"]);
  });

  it("keeps a rule named with the key prefix for slugs, chart keys and ids", () => {
    // Arrange
    const entries = SYNTHETIC;

    // Act
    const scopes = nameRulesFrom(entries).map((rule) => rule.scope);

    // Assert
    expect(scopes).toEqual([TEXT_SCOPE, TEXT_SCOPE, TEXT_SCOPE, KEY_SCOPE]);
  });

  it("hands back rules that cannot be changed", () => {
    // Arrange
    const rules = nameRulesFrom(SYNTHETIC);

    // Act
    const frozen = [Object.isFrozen(rules), ...rules.map((rule) => Object.isFrozen(rule))];

    // Assert
    expect(frozen.every(Boolean)).toBe(true);
  });

  it.each([
    ["something that is not a list", { name: "Acmeworks" }, /a JSON array of rules/],
    ["an empty list", [], /a JSON array of rules/],
    ["an entry that is not an object", ["acmeworks"], /Rule 1/],
    ["an entry with no name", [{ pattern: "acmeworks", flags: "gi" }], /Rule 1/],
    ["an entry with no pattern", [{ name: "Acmeworks", flags: "gi" }], /Rule 1/],
    ["an entry with no flags", [{ name: "Acmeworks", pattern: "acmeworks" }], /Rule 1/],
    ["a pattern that is not a regular expression", [SYNTHETIC[0], { name: "Acmeworks", pattern: "acme(", flags: "gi" }], /Rule 2/],
    ["flags no regular expression takes", [{ name: "Acmeworks", pattern: "acmeworks", flags: "zz" }], /Rule 1/],
    ["a pattern that matches nothing at all, and so everything", [{ name: "Acmeworks", pattern: "x*", flags: "gi" }], /Rule 1/],
    ["a pattern that does not find its own name", [{ name: "Acmeworks", pattern: "acmewerks", flags: "gi" }], /Rule 1.*own name/],
    ["a list with rules for keys alone", [SYNTHETIC[3]], /rule for copy/],
  ])("refuses %s", (what, entries, message) => {
    // Arrange
    const make = () => nameRulesFrom(entries);

    // Act and assert
    expect(make).toThrow(message);
  });

  it("never writes a name or a pattern into an error, which a log may keep", () => {
    // Arrange
    const entries = [{ name: "Acmeworks", pattern: "acmewerks", flags: "gi" }];
    let message = "";

    // Act
    try {
      nameRulesFrom(entries);
    } catch (error) {
      message = error.message;
    }

    // Assert
    expect(message).not.toBe("");
    expect(message).not.toMatch(/acmew/i);
  });
});

describe("internalNamesFile", () => {
  it("is the file the environment names", () => {
    // Arrange
    process.env[INTERNAL_NAMES_ENV] = "/somewhere/else/names.json";

    // Act
    const file = internalNamesFile();

    // Assert
    expect(file).toBe("/somewhere/else/names.json");
  });

  it("is the file in the owner's config folder when the environment names none", () => {
    // Arrange
    delete process.env[INTERNAL_NAMES_ENV];

    // Act
    const file = internalNamesFile();

    // Assert
    expect(file).toBe(DEFAULT_INTERNAL_NAMES_FILE);
    expect(file).toBe(path.join(os.homedir(), ".config", "logicloomer", "internal-names.json"));
    expect(INTERNAL_NAMES_ENV).toBe("INTERNAL_NAMES_FILE");
  });
});

describe("loadInternalNames", () => {
  it("reads the rules from the file the environment names", () => {
    // Arrange
    process.env[INTERNAL_NAMES_ENV] = writeList(SYNTHETIC);

    // Act
    const rules = loadInternalNames();

    // Assert
    expect(rules.map((rule) => rule.name)).toEqual(SYNTHETIC.map((entry) => entry.name));
    expect(rules[1].find("the acmeworks-dev server")).toEqual(["acmeworks"]);
  });

  it("reads the rules from a file it is handed", () => {
    // Arrange
    const file = writeList(SYNTHETIC.slice(0, 2));

    // Act
    const rules = loadInternalNames(file);

    // Assert
    expect(rules.map((rule) => rule.name)).toEqual(["ORB", "Acmeworks"]);
  });

  it.each([
    ["is missing", () => path.join(tmp, "not-there.json")],
    ["is not JSON", () => writeList("{ not json")],
    ["holds no rules", () => writeList([])],
    ["holds a rule that cannot be used", () => writeList([{ name: "Acmeworks", pattern: "acme(", flags: "gi" }])],
    ["is a folder", () => tmp],
  ])("throws, and says what the file is and how to create it, when the file %s", (what, pickFile) => {
    // Arrange
    const file = pickFile();
    let message = "";

    // Act
    try {
      loadInternalNames(file);
    } catch (error) {
      message = error.message;
    }

    // Assert: where it looked, what the file is, its shape, and both ways to supply it
    expect(message).toContain(file);
    expect(message).toMatch(/private list of the names/);
    expect(message).toContain('{"name": "...", "pattern": "...", "flags": "gi"}');
    expect(message).toContain("~/.config/logicloomer/internal-names.json");
    expect(message).toContain(INTERNAL_NAMES_ENV);
  });

  it("does not repeat what a broken file holds, which a parser's own message may quote", () => {
    // Arrange
    const file = writeList('[{"name": "Acmeworks", "pattern": "acmeworks" "flags": "gi"}]');
    let message = "";

    // Act
    try {
      loadInternalNames(file);
    } catch (error) {
      message = error.message;
    }

    // Assert
    expect(message).toContain("It is not valid JSON.");
    expect(message).not.toMatch(/acmeworks/i);
  });

  it("fails closed when the environment names a file that is not there, even if the default one is", () => {
    // Arrange
    process.env[INTERNAL_NAMES_ENV] = path.join(tmp, "not-there.json");

    // Act
    const load = () => loadInternalNames();

    // Assert
    expect(load).toThrow(/not-there\.json/);
  });
});
