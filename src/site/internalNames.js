// The private list of internal names, read for the tests.
//
// Some names are used inside the owner's company and must never reach the
// public site or this repository, which is public too. A test that spelled
// them out would publish them, so the list is kept out of git, in a file on
// the owner's machine, and the suites that guard the site read it through
// this module. With no file, or one that cannot be used, loading throws: the
// suites fail, and never pass having checked nothing.
//
// Test support only. It reads the file system, so no page may import it.
import fs from "fs";
import os from "os";
import path from "path";

/** The environment variable that names the file, when it is not at its default place. */
export const INTERNAL_NAMES_ENV = "INTERNAL_NAMES_FILE";

/** Where the file is kept when the environment names no other. */
export const DEFAULT_INTERNAL_NAMES_FILE = path.join(os.homedir(), ".config", "logicloomer", "internal-names.json");

/** The scope of a rule read against copy: words, attributes and source. */
export const TEXT_SCOPE = "text";

/** The scope of a rule read against slugs, chart keys and ids alone. */
export const KEY_SCOPE = "key";

// A rule whose name starts with this is one for keys: it may be as broad as
// a fragment of a name, which would flag ordinary words in copy.
const KEY_PREFIX = "key:";
const GLOBAL = "g";
const SHAPE = '{"name": "...", "pattern": "...", "flags": "gi"}';

const HOW_TO_CREATE = [
  "It is the private list of the names used inside the company, which must never reach the public site or this public repository. It is kept out of git, and the suites that guard the site cannot run without it.",
  `Create it as a JSON array of rules, each ${SHAPE}: "name" says what the rule guards, and "pattern" with "flags" is the regular expression that finds it. A pattern must find its own name, and must not match an empty text.`,
  `A rule whose name starts with "${KEY_PREFIX}" is read against slugs, chart keys and ids alone; the list needs one rule for copy or more.`,
  `Keep it at ~/.config/logicloomer/internal-names.json, or name another file in the ${INTERNAL_NAMES_ENV} environment variable.`,
].join("\n");

const isText = (value) => typeof value === "string" && value.length > 0;

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

// An error about one entry. It gives the entry's place in the list and never
// its name or pattern, since a log may be kept.
const refusal = (place, why) => new Error(`Rule ${place} of the internal names ${why}.`);

const expressionOf = (place, pattern, flags) => {
  try {
    return new RegExp(pattern, flags.includes(GLOBAL) ? flags : `${flags}${GLOBAL}`);
  } catch (error) {
    throw refusal(place, "has a pattern or flags that do not make a regular expression");
  }
};

const ruleFrom = (entry, index) => {
  const place = index + 1;
  if (!isRecord(entry)) throw refusal(place, "is not an object");
  const { name, pattern, flags } = entry;
  if (!isText(name) || !isText(pattern) || typeof flags !== "string") {
    throw refusal(place, 'needs a "name", a "pattern" and "flags", each as text');
  }
  const expression = expressionOf(place, pattern, flags);
  // A fresh expression for every reading, so no position is kept between two.
  const find = (text) => [...String(text).matchAll(new RegExp(expression.source, expression.flags))].map((match) => match[0]);
  if (find("").length > 0) throw refusal(place, "matches an empty text, so it would flag everything");
  if (find(name).length === 0) throw refusal(place, "does not find its own name, so it would never bite");
  const scope = name.startsWith(KEY_PREFIX) ? KEY_SCOPE : TEXT_SCOPE;
  return Object.freeze({ name, scope, find, test: (text) => find(text).length > 0 });
};

/**
 * Makes the rules from a list of entries: the private file's, or a test's own
 * made-up ones. Each rule says what it finds in a text.
 *
 * @param {Array<{name: string, pattern: string, flags: string}>} entries
 * @returns {ReadonlyArray<{name: string, scope: ("text"|"key"),
 *     find: function(string): Array<string>, test: function(string): boolean}>}
 * @throws {Error} For a list that is empty or not a list, an entry that
 *     cannot be used, and a list with no rule for copy.
 */
export const nameRulesFrom = (entries) => {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error("The internal names must be a JSON array of rules, with one rule or more.");
  }
  const rules = entries.map(ruleFrom);
  if (!rules.some((rule) => rule.scope === TEXT_SCOPE)) {
    throw new Error("The internal names hold no rule for copy: every rule is one for keys.");
  }
  return Object.freeze(rules);
};

// What the file holds, parsed. Neither error repeats the file's own words: a
// parser's message may quote the text it stopped at.
const entriesIn = (file) => {
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (error) {
    throw new Error(`It could not be read (${error.code || "no reason given"}).`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error("It is not valid JSON.");
  }
};

/**
 * The file the list is read from: the one the environment names, or the one
 * in the owner's config folder.
 *
 * @returns {string}
 */
export const internalNamesFile = () => process.env[INTERNAL_NAMES_ENV] || DEFAULT_INTERNAL_NAMES_FILE;

/**
 * Reads the private list of internal names.
 *
 * @param {string=} file Defaults to internalNamesFile().
 * @returns {ReadonlyArray<object>} The rules (see nameRulesFrom).
 * @throws {Error} When the file is missing, is not JSON or holds a rule that
 *     cannot be used. The message says what the file is and how to create it.
 */
export const loadInternalNames = (file = internalNamesFile()) => {
  try {
    return nameRulesFrom(entriesIn(file));
  } catch (error) {
    throw new Error(`The internal-names file could not be used: ${file}\n${error.message}\n\n${HOW_TO_CREATE}`);
  }
};
