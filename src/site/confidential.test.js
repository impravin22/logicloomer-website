// What must never reach the public page, and the copy the owner approved.
//
// The scan reads everything a reader can see from the work data: the project
// file as text, every string a chart draws, and the two lists AreasOfWork.js
// and Roles.js hold (the areas of work and the roles), drawn as a page draws
// them. It also reads the source of the app, comments included, since the
// repository is public too: every file under src/ that is not a test, and
// the script that writes the page shells.
//
// The names that are internal are not written here, for the same reason.
// They are read from a private file through internalNames.js, and with no
// such file this suite fails. Each kind of rule is first proved against a
// fixture, with made-up names in place of the real ones, so a rule that stops
// biting fails here and not in silence; a real rule is proved when it is
// loaded, where it must find its own name.
//
// The pages published beside the app are read too: the map's data and its
// page (home/), and the page the app is served in (public/index.html). They
// are held to the rules that guard what is internal: the names, an account
// id, and an address on a host that is not public. The map's copy is its own
// and older than the rest of these rules; its date ranges and separators are
// not judged here.
import fs from "fs";
import path from "path";
import React from "react";
import { render, screen } from "@testing-library/react";
import { DOMAINS } from "../components/AreasOfWork";
import { ROLES } from "../components/Roles";
import { PLATES } from "../components/plates/specs";
import data from "../components/projects/projects.data.json";
import { KEY_SCOPE, TEXT_SCOPE, loadInternalNames, nameRulesFrom } from "./internalNames";

const SRC_DIR = path.join(__dirname, "..");
const REPO_DIR = path.join(SRC_DIR, "..");
const DATA_FILE = path.join(SRC_DIR, "components", "projects", "projects.data.json");
const SHELL_SCRIPT = "scripts/assemble-site.js";

const isSourceFile = (name) => name.endsWith(".js") && !name.endsWith(".test.js");

// Every source file in a folder, however deep, as a path from the
// repository's root.
const sourceFilesIn = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFilesIn(file);
    return entry.isFile() && isSourceFile(entry.name) ? [path.relative(REPO_DIR, file).split(path.sep).join("/")] : [];
  });

// The app's own source, and the script that writes each page shell's words.
const SOURCE_FILES = [...sourceFilesIn(SRC_DIR).sort(), SHELL_SCRIPT];

// The hosts the site already links in public: the repositories and profile
// (github.com), the second profile (gitlab.com), the address the site itself
// is published at, and the venture's own site.
const ALLOWED_HOSTS = ["github.com", "gitlab.com", "impravin22.github.io", "blendnbubbles.com", "www.blendnbubbles.com"];

// A source file may also name the format a drawing or a sitemap is written
// in. Each is an identifier, never an address the page fetches or links.
const SOURCE_HOSTS = [...ALLOWED_HOSTS, "www.w3.org", "www.sitemaps.org"];

// The pages published beside the app, from the repository's root.
const PUBLISHED_FILES = ["home/journey-data.js", "home/index.html", "public/index.html"];
// The public hosts those pages already load from or point a reader to,
// beside the app's own list: the two font services, the owner's public
// profile, and the public pages the map cites for a checkpoint.
const PUBLISHED_HOSTS = [
  ...ALLOWED_HOSTS,
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "api.fontshare.com",
  "www.linkedin.com",
  "en.wikipedia.org",
  "www.bundesliga.com",
  "football360.com.au",
  "www.beinsports.com",
];

// Written as character codes, so this file holds none of the characters it bans.
const EM_DASH = String.fromCharCode(0x2014);
const EN_DASH = String.fromCharCode(0x2013);
const POUND = String.fromCharCode(0x00a3);
const EURO = String.fromCharCode(0x20ac);
const YEN = String.fromCharCode(0x00a5);

const URL_IN_TEXT = /https?:\/\/[^\s"'`<>\\)\]}]+/gi;

const hostOf = (address) => {
  try {
    return new URL(address).hostname.toLowerCase();
  } catch (error) {
    return null;
  }
};

const matchesOf = (pattern) => (text) => [...text.matchAll(pattern)].map((match) => match[0]);

// An address as it was meant: a list of sources (a content security policy)
// ends each one with a semicolon, and a sentence may end on one with a stop.
const withoutEndMark = (address) => address.replace(/[;,.]+$/, "");

// Every address in a text whose host is not on a list of public ones.
const addressesOffTheList = (allowed) => (text) =>
  matchesOf(URL_IN_TEXT)(text)
    .map(withoutEndMark)
    .filter((address) => !allowed.includes(hostOf(address)));

const HOST_RULE = "an address on a host that is not public";

// A rule finds what it bans in a text. `copyOnly` rules skip source files,
// where a dollar sign is how a template writes a value; `findInSource` is
// what a rule finds in a source file, where that differs.
const COPY_RULES = [
  { name: "a run of 12 digits", find: matchesOf(/\d{12,}|\b\d{4}[- ]\d{4}[- ]\d{4}\b/g) },
  { name: "a dollar sign", find: matchesOf(/\$/g), copyOnly: true },
  { name: "a currency sign", find: matchesOf(new RegExp(`NT\\$|[${POUND}${EURO}${YEN}]`, "g")) },
  { name: "an em dash or an en dash", find: matchesOf(new RegExp(`[${EM_DASH}${EN_DASH}]`, "g")) },
  { name: HOST_RULE, find: addressesOffTheList(ALLOWED_HOSTS), findInSource: addressesOffTheList(SOURCE_HOSTS) },
];

// The rule against an account id guards what is internal too, whoever wrote
// the copy.
const ACCOUNT_RULE = "a run of 12 digits";

/**
 * The scans, made for one list of internal names: the private list for the
 * site itself, a made-up one where a test proves that the scans bite.
 *
 * `findingsIn(text, {source})` is every banned thing a text holds, as "rule:
 * what was found"; `source` is for a source file. `internalFindingsIn(text)`
 * is every internal thing a page published beside the app holds: a name, an
 * account id, or an address on a host that is not on that page's public
 * list, with the rules about how copy is written left out. `badKeysIn(keys)`
 * is each slug, chart key or id that holds a name, or even a fragment of one:
 * a key reaches the address bar and the page's ids.
 *
 * @param {ReadonlyArray<{name: string, scope: string, find: function(string): Array<string>}>} nameRules
 *     From internalNames.js.
 * @returns {{rules: Array<object>, internalRules: Array<string>,
 *     findingsIn: function(string, {source: boolean}=): Array<string>,
 *     internalFindingsIn: function(string): Array<string>,
 *     badKeysIn: function(Array<*>): Array<*>}}
 */
const scansFor = (nameRules) => {
  const inCopy = nameRules.filter((rule) => rule.scope === TEXT_SCOPE);
  const rules = [...inCopy.map(({ name, find }) => ({ name, find })), ...COPY_RULES];
  const internalRules = [...inCopy.map((rule) => rule.name), ACCOUNT_RULE];
  const found = (rule, text) => rule.find(text).map((match) => `${rule.name}: ${match}`);

  const findingsIn = (text, { source = false } = {}) =>
    rules
      .filter((rule) => !(source && rule.copyOnly))
      .flatMap((rule) => found(source && rule.findInSource ? { ...rule, find: rule.findInSource } : rule, text));

  const internalFindingsIn = (text) => [
    ...rules.filter((rule) => internalRules.includes(rule.name)).flatMap((rule) => found(rule, text)),
    ...addressesOffTheList(PUBLISHED_HOSTS)(text).map((address) => `${HOST_RULE}: ${address}`),
  ];

  const badKeysIn = (keys) => keys.filter((key) => nameRules.some((rule) => rule.test(String(key))));

  return { rules, internalRules, findingsIn, internalFindingsIn, badKeysIn };
};

// The private list. Reading it throws when the file is missing or cannot be
// used, so this suite never passes having checked nothing.
const INTERNAL_NAMES = loadInternalNames();
const { findingsIn, internalFindingsIn, badKeysIn } = scansFor(INTERNAL_NAMES);

// Made-up names, one for each shape a real rule has: a short name read as a
// whole word, a name found anywhere, a name written with or without its
// hyphen, two words however they are joined, and the fragments no key may
// hold.
const MADE_UP_NAMES = nameRulesFrom([
  { name: "ORB", pattern: "\\borb\\b", flags: "gi" },
  { name: "Acmeworks", pattern: "acmeworks", flags: "gi" },
  { name: "Q-BOT or QBOT", pattern: "\\bq[-_ ]?bot", flags: "gi" },
  { name: "zephyr backend", pattern: "zephyrs?(?:\\s|\\\\n|[-_])*backend", flags: "gi" },
  { name: "key: orb, acmeworks or qbot", pattern: "orb|acmeworks|qbot", flags: "i" },
]);
const PROVED = scansFor(MADE_UP_NAMES);

// Every string a chart spec holds, with where it sits: labels, technology
// lines, lane titles, edge labels and ids.
const stringsIn = (value, where) => {
  if (typeof value === "string") return [{ where, text: value }];
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, inner]) => stringsIn(inner, `${where}.${key}`));
};

// The two lists, each entry's every field drawn. They are drawn from the
// lists themselves, not through the sections that show them today, so this
// test holds whichever page shows them.
const DRAWN = "drawn";

const AreasOfWork = () => (
  <dl data-testid={DRAWN}>
    {DOMAINS.map((area) => (
      <div key={area.term}>
        <dt>{area.term}</dt>
        <dd>{area.body}</dd>
      </div>
    ))}
  </dl>
);

const Roles = () => (
  <ul data-testid={DRAWN}>
    {ROLES.map((entry) => (
      <li key={entry.title}>
        <h3>{entry.title}</h3>
        <p>{entry.org}</p>
        <p>{entry.when}</p>
        <p>{entry.body}</p>
      </li>
    ))}
  </ul>
);

// What a drawn list shows and says: its text, and every attribute a reader
// or a screen reader meets. Class names carry no copy.
const SKIPPED_ATTRIBUTES = ["class", "style", "data-testid"];
const attributeValues = (element) =>
  [...element.attributes].filter((attribute) => !SKIPPED_ATTRIBUTES.includes(attribute.name)).map((attribute) => attribute.value);

const renderedText = (list) => {
  const { unmount } = render(list);
  const drawn = screen.getByTestId(DRAWN);
  const walker = document.createTreeWalker(drawn, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  const found = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    found.push(...(node.nodeType === Node.TEXT_NODE ? [node.nodeValue] : attributeValues(node)));
  }
  const prose = drawn.textContent.replace(/\s+/g, " ");
  unmount();
  return { scanned: found.join("\n"), prose };
};

const readSource = (file) => fs.readFileSync(path.join(REPO_DIR, file), "utf8");

describe("Each rule bites", () => {
  const BITES = [
    ["ORB", ["the ORB platform", "see orb-backend for the rules", "ORB."]],
    ["Acmeworks", ["built on ACMEWORKS", "the acmeworks-dev server", "Acmeworks"]],
    ["Q-BOT or QBOT", ["the Q-BOT service", "qbot", "q-bot-backend", "Q_BOT", "Q BOT"]],
    [
      "zephyr backend",
      ["the Zephyr Backend", "Zephyr\nbackend", "zephyr\\nbackend", "ZEPHYR_BACKEND", "zephyrs backend", "zephyr-backend"],
    ],
    ["a run of 12 digits", ["account 123456789012", "1234567890123", "arn:aws:iam::000000000000:role/x", "1234-5678-9012"]],
    ["a dollar sign", ["costs $40", "NT$1,200", "$"]],
    ["a currency sign", [`${POUND}30 a seat`, `${EURO}30`, `${YEN}3000`, "NT$1,200"]],
    ["an em dash or an en dash", [`one${EM_DASH}two`, `2025${EN_DASH}2026`]],
    [
      "an address on a host that is not public",
      [
        "see https://intranet.example.com/wiki",
        "http://10.0.0.12:8080/health",
        "https://github.com.evil.example/impravin22",
        "https://github.com@evil.example/",
        "https://evil.example/?next=https://github.com/",
        "https://gist.github.com/impravin22",
        "HTTPS://Internal.Example/",
      ],
    ],
  ];

  it.each(BITES.flatMap(([rule, fixtures]) => fixtures.map((fixture) => [rule, JSON.stringify(fixture), fixture])))(
    "the rule against %s flags %s",
    (rule, shown, fixture) => {
      // Arrange
      const text = `Some copy before. ${fixture} Some copy after.`;

      // Act
      const rulesHit = PROVED.findingsIn(text).map((finding) => finding.split(": ")[0]);

      // Assert
      expect(rulesHit).toContain(rule);
    }
  );

  it("has a fixture for every rule", () => {
    // Arrange
    const proved = BITES.map(([rule]) => rule);

    // Act
    const unproved = PROVED.rules.map((rule) => rule.name).filter((name) => !proved.includes(name));

    // Assert
    expect(unproved).toEqual([]);
  });

  it("lets ordinary copy through", () => {
    // Arrange
    const harmless = [
      "Orbit, absorb and a CORBEL.",
      "A zephyr cooled the room where the backend runs.",
      "The team met a quiet bot and an Iraq bot.",
      "Used by 1,300+ people; 42,844 bytes before, about 12,000 now; 3.6% rejected.",
      "Call 123 456 789 or 12345678901.",
      "On-device, in real time, at 2x the speed: v1.12.1 to v1.21.0.",
      "https://github.com/impravin22/my-claude-maestro and https://gitlab.com/impravin22",
      "https://impravin22.github.io/logicloomer-website/work/mcp-gateway/ and https://blendnbubbles.com/",
    ];

    // Act
    const found = harmless.flatMap((text) => PROVED.findingsIn(text));

    // Assert
    expect(found).toEqual([]);
  });

  it("skips only the dollar sign in a source file, where a template writes its values with one", () => {
    // Arrange
    // eslint-disable-next-line no-template-curly-in-string -- the text of a template is the fixture
    const template = "color: ${(p) => p.theme.ink}; // the ORB sheet";

    // Act
    const asCopy = PROVED.findingsIn(template).map((finding) => finding.split(": ")[0]);
    const asSource = PROVED.findingsIn(template, { source: true }).map((finding) => finding.split(": ")[0]);

    // Assert
    expect(asCopy).toEqual(["ORB", "a dollar sign"]);
    expect(asSource).toEqual(["ORB"]);
  });

  it.each([
    ["a drawing", 'createElementNS("http://www.w3.org/2000/svg", "path")', "http://www.w3.org/2000/svg"],
    ["a sitemap", '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', "http://www.sitemaps.org/schemas/sitemap/0.9"],
  ])("lets a source file name the format %s is written in, which copy may not", (what, line, format) => {
    // Arrange
    const text = line;

    // Act
    const inCopy = PROVED.findingsIn(text);
    const inSource = PROVED.findingsIn(text, { source: true });

    // Assert
    expect(inCopy).toEqual([`${HOST_RULE}: ${format}`]);
    expect(inSource).toEqual([]);
  });

  it("lets a source file name no other host that copy may not", () => {
    // Arrange
    const elsewhere = 'fetch("https://intranet.example.com/api")';

    // Act
    const inSource = PROVED.findingsIn(elsewhere, { source: true });

    // Assert
    expect(inSource).toEqual([`${HOST_RULE}: https://intranet.example.com/api`]);
  });

  it("allows a source file no format that none of them names", () => {
    // Arrange
    const formats = SOURCE_HOSTS.filter((host) => !ALLOWED_HOSTS.includes(host));
    const used = new Set(SOURCE_FILES.flatMap((file) => matchesOf(URL_IN_TEXT)(readSource(file)).map(withoutEndMark).map(hostOf)));

    // Act
    const unused = formats.filter((host) => !used.has(host));

    // Assert
    expect(formats).toEqual(["www.w3.org", "www.sitemaps.org"]);
    expect(unused).toEqual([]);
  });

  it("flags a slug or a chart key that holds a name, or a fragment of one, and no other", () => {
    // Arrange
    const bad = ["orb", "qbot", "my-acmeworks", "acmeworks-2", "ORB-platform", "absorb", "zephyr-backend"];
    const good = ["marketing", "transformation", "mcp-gateway", "rapidokr", "spec-bridge"];

    // Act
    const flagged = PROVED.badKeysIn([...bad, ...good]);

    // Assert
    expect(flagged).toEqual(bad);
  });

  it("reads every string of a chart spec, however deep", () => {
    // Arrange
    const spec = { id: "x", label: "A chart", lanes: [{ title: "Lane" }], nodes: [{ id: "n", label: "Zephyr\nbackend", col: 0 }] };

    // Act
    const strings = stringsIn(spec, "x");
    const found = strings.flatMap(({ where, text }) => PROVED.findingsIn(text).map((finding) => `${where} ${finding}`));

    // Assert
    expect(strings.map(({ text }) => text)).toEqual(["x", "A chart", "Lane", "n", "Zephyr\nbackend"]);
    expect(found).toEqual(["x.nodes.0.label zephyr backend: Zephyr\nbackend"]);
  });
});

describe("The private list of internal names", () => {
  it("holds rules for copy, and rules for slugs, chart keys and ids", () => {
    // Arrange
    const scopes = INTERNAL_NAMES.map((rule) => rule.scope);

    // Act
    const inCopy = scopes.filter((scope) => scope === TEXT_SCOPE);
    const forKeys = scopes.filter((scope) => scope === KEY_SCOPE);

    // Assert: the names themselves stay in the file; only how many there are is said here
    expect(inCopy.length).toBeGreaterThanOrEqual(6);
    expect(forKeys.length).toBeGreaterThanOrEqual(1);
  });

  it("holds each rule once, and every rule finds its own name", () => {
    // Arrange
    const names = INTERNAL_NAMES.map((rule) => rule.name);

    // Act
    const blind = INTERNAL_NAMES.filter((rule) => !rule.test(rule.name));

    // Assert
    expect(new Set(names).size).toBe(names.length);
    expect(blind).toEqual([]);
  });
});

describe("Each rule bites on a page published beside the app", () => {
  const BITES = [
    ["ORB", "the ORB platform"],
    ["Acmeworks", "the acmeworks-dev server"],
    ["Q-BOT or QBOT", "q-bot-backend"],
    ["zephyr backend", "the Zephyr Backend"],
    ["a run of 12 digits", "arn:aws:iam::123456789012:role/x"],
    [HOST_RULE, "see https://intranet.example.com/wiki"],
    [HOST_RULE, "http://10.0.0.12:8080/health"],
    [HOST_RULE, "https://fonts.googleapis.com.evil.example/css"],
    [HOST_RULE, "https://evil.example/?next=https://github.com/"],
    [HOST_RULE, "connect-src https://evil.example;"],
    [HOST_RULE, "https://linkedin.com.evil.example/in/someone"],
  ];

  it.each(BITES.map(([rule, fixture]) => [rule, JSON.stringify(fixture), fixture]))(
    "the rule against %s flags %s",
    (rule, shown, fixture) => {
      // Arrange
      const text = `<p>Some copy before. ${fixture} Some copy after.</p>`;

      // Act
      const rulesHit = PROVED.internalFindingsIn(text).map((finding) => finding.split(": ")[0]);

      // Assert
      expect(rulesHit).toContain(rule);
    }
  );

  it("has a fixture for every rule a published page is held to", () => {
    // Arrange
    const proved = BITES.map(([rule]) => rule);

    // Act
    const unproved = [...PROVED.internalRules, HOST_RULE].filter((name) => !proved.includes(name));

    // Assert
    expect(unproved).toEqual([]);
  });

  it("lets through what those pages already hold in public: the fonts, a policy's list of sources, the cited pages", () => {
    // Arrange
    const harmless = [
      '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
      '<link href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500&display=swap" rel="stylesheet" />',
      "style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self';",
      'href: "https://www.linkedin.com/in/someone"',
      "https://en.wikipedia.org/wiki/An_article. https://www.bundesliga.com/en/news, https://football360.com.au/x/",
      "https://www.beinsports.com/en-us/soccer/articles/an-article-2026-09-09",
      '<link rel="canonical" href="https://impravin22.github.io/logicloomer-website/" />',
      "Used by 1,300+ people; height: 440.7063107441, and a phone number, 123 456 789.",
    ];

    // Act
    const found = harmless.flatMap((text) => [...PROVED.internalFindingsIn(text), ...internalFindingsIn(text)]);

    // Assert
    expect(found).toEqual([]);
  });

  it("leaves how the map's own copy is written to the map: a date range and a separator are not internal", () => {
    // Arrange
    const mapCopy = `2018${EN_DASH}2022 ${String.fromCharCode(0x00b7)} Taipei`;

    // Act
    const asAppCopy = findingsIn(mapCopy).map((finding) => finding.split(": ")[0]);
    const asPublishedPage = internalFindingsIn(mapCopy);

    // Assert
    expect(asAppCopy).toEqual(["an em dash or an en dash"]);
    expect(asPublishedPage).toEqual([]);
  });

  it("holds the app's own copy to a shorter list of hosts than the pages beside it", () => {
    // Arrange
    const address = "https://www.linkedin.com/in/someone";

    // Act
    const inAppCopy = findingsIn(address);
    const onPublishedPage = internalFindingsIn(address);

    // Assert
    expect(inAppCopy).toEqual([`${HOST_RULE}: ${address}`]);
    expect(onPublishedPage).toEqual([]);
  });
});

describe("Nothing internal reaches the pages published beside the app", () => {
  it.each(PUBLISHED_FILES)("finds no internal name, account id or private host in %s", (file) => {
    // Arrange
    const text = fs.readFileSync(path.join(REPO_DIR, file), "utf8");

    // Act
    const found = internalFindingsIn(text);

    // Assert
    expect(text.length).toBeGreaterThan(1000);
    expect(found).toEqual([]);
  });

  it("reads the map's data, the map's page and the page the app is served in", () => {
    // Arrange
    const expected = ["home/journey-data.js", "home/index.html", "public/index.html"];

    // Act
    const present = PUBLISHED_FILES.filter((file) => fs.existsSync(path.join(REPO_DIR, file)));

    // Assert
    expect(PUBLISHED_FILES).toEqual(expected);
    expect(present).toEqual(expected);
  });

  it("allows no host on the wider list that the pages do not use", () => {
    // Arrange
    const text = PUBLISHED_FILES.map((file) => fs.readFileSync(path.join(REPO_DIR, file), "utf8")).join("\n");
    const used = new Set(matchesOf(URL_IN_TEXT)(text).map(withoutEndMark).map(hostOf));

    // Act
    const unused = PUBLISHED_HOSTS.filter((host) => !ALLOWED_HOSTS.includes(host) && !used.has(host));

    // Assert
    expect(unused).toEqual([]);
  });
});

describe("Nothing internal reaches the page", () => {
  it("finds nothing banned in the project data file", () => {
    // Arrange
    const text = fs.readFileSync(DATA_FILE, "utf8");

    // Act
    const found = findingsIn(text);

    // Assert
    expect(text.length).toBeGreaterThan(10000);
    expect(found).toEqual([]);
  });

  it("finds nothing banned in any string a chart draws", () => {
    // Arrange
    const strings = stringsIn(PLATES, "plates");

    // Act
    const found = strings.flatMap(({ where, text }) => findingsIn(text).map((finding) => `${where} ${finding}`));

    // Assert
    expect(strings.length).toBeGreaterThan(200);
    expect(found).toEqual([]);
  });

  it.each([
    ["areas of work", <AreasOfWork />, "Forward deployment"],
    ["roles", <Roles />, "Forward Deployment Pod Lead"],
  ])("finds nothing banned in the %s as a reader meets them", (name, list, first) => {
    // Arrange
    const { scanned, prose } = renderedText(list);

    // Act
    const found = findingsIn(scanned);

    // Assert
    expect(prose).toContain(first);
    expect(prose.length).toBeGreaterThan(500);
    expect(found).toEqual([]);
  });

  it.each(SOURCE_FILES)("finds nothing banned in the source of %s, comments included", (file) => {
    // Arrange
    const source = readSource(file);

    // Act
    const found = findingsIn(source, { source: true });

    // Assert
    expect(source.length).toBeGreaterThan(0);
    expect(found).toEqual([]);
  });

  it("reads every source file of the app, the pages and the script that writes the page shells among them, and no test", () => {
    // Arrange
    const expected = [
      "src/App.js",
      "src/components/AreasOfWork.js",
      "src/components/Contact.js",
      "src/components/Hero.js",
      "src/components/Roles.js",
      "src/components/plates/specs.js",
      "src/components/projects/projects.js",
      "src/navigation/routes.js",
      "src/pages/About.js",
      "src/pages/CaseStory.js",
      "src/pages/CaseStudy.js",
      "src/pages/Home.js",
      "src/pages/Lab.js",
      "src/pages/NotFound.js",
      "src/site/internalNames.js",
      "scripts/assemble-site.js",
    ];

    // Act
    const missing = expected.filter((file) => !SOURCE_FILES.includes(file));
    const tests = SOURCE_FILES.filter((file) => file.endsWith(".test.js"));
    const onDisk = fs
      .readdirSync(SRC_DIR, { recursive: true })
      .map(String)
      .filter((name) => name.endsWith(".js") && !name.endsWith(".test.js"));

    // Assert
    expect(missing).toEqual([]);
    expect(tests).toEqual([]);
    expect(SOURCE_FILES).toHaveLength(onDisk.length + 1);
    expect(new Set(SOURCE_FILES).size).toBe(SOURCE_FILES.length);
  });

  it("keeps internal names out of every slug, chart key and id", () => {
    // Arrange
    const keys = [
      ...data.projects.map((project) => project.slug),
      ...data.projects.map((project) => project.plate).filter(Boolean),
      ...data.categories.map((category) => category.id),
      ...Object.keys(PLATES),
      ...Object.values(PLATES).map((plate) => plate.id),
      ...Object.values(PLATES).flatMap((plate) => plate.nodes.map((node) => node.id)),
    ];

    // Act
    const bad = badKeysIn(keys);

    // Assert
    expect(keys.length).toBeGreaterThan(100);
    expect(bad).toEqual([]);
  });

  it("links only to hosts on the public list, from the data and from the charts", () => {
    // Arrange
    const linked = data.projects.flatMap((project) => project.links || []).map((link) => link.href);

    // Act
    const hosts = [...new Set(linked.map(hostOf))];

    // Assert
    expect(linked.length).toBeGreaterThan(0);
    expect(hosts).toEqual(["github.com"]);
    expect(hosts.every((host) => ALLOWED_HOSTS.includes(host))).toBe(true);
  });
});

describe("The copy the owner approved", () => {
  it("points the pod's work at the Work page, not at a section that is gone", () => {
    // Arrange
    const { prose } = renderedText(<Roles />);

    // Act
    const sentence = "the workflow-health read on the Work page all come out of this pod.";

    // Assert
    expect(prose).toContain(sentence);
    expect(prose).not.toContain("Field notes");
  });

  it("names the enterprise AI platform, since nothing sits above it on its new page", () => {
    // Arrange
    const { prose } = renderedText(<Roles />);

    // Act
    const sentence = "Sole architect of the enterprise AI platform (Rapid-OKR), plus the evaluation frameworks behind it";

    // Assert
    expect(prose).toContain(sentence);
    expect(prose).not.toContain("platform above");
  });

  it("shares the areas of work with the About page: six, each a term and its body", () => {
    // Arrange
    const { prose } = renderedText(<AreasOfWork />);

    // Act
    const terms = DOMAINS.map((domain) => domain.term);

    // Assert
    expect(terms).toEqual([
      "Forward deployment",
      "AI architecture",
      "LLM engineering",
      "Vision & ML",
      "Optimisation & infra",
      "Security & safety",
    ]);
    expect(DOMAINS.every((domain) => Boolean(domain.body))).toBe(true);
    terms.forEach((term) => expect(prose).toContain(term));
  });

  it("shares the roles with the About page: four, newest first, each with its place and dates", () => {
    // Arrange
    const { prose } = renderedText(<Roles />);

    // Act
    const titles = ROLES.map((entry) => entry.title);

    // Assert
    expect(titles).toEqual([
      "Forward Deployment Pod Lead",
      "Senior AI Systems Architect",
      "AI Software Developer",
      "M.Sc. Electrical Engineering & Computer Science",
    ]);
    expect(ROLES.every((entry) => entry.org && entry.when && entry.body)).toBe(true);
    titles.forEach((title) => expect(prose).toContain(title));
  });
});
