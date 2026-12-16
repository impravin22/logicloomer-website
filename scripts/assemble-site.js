// Lays out the deployable site after `react-scripts build`: the React build
// (the portfolio) goes to the root, and the map page in home/ goes under
// /map/. The React app's `homepage` in package.json must be the site root (a
// test keeps the two in step).
//
// The app has a page at more than one address (/work/<slug>/, /about/,
// /lab/), and the host has no rewrites, so a copy of the app's index.html is
// written at each one: a page shell. Every shell loads the same app, which
// reads the address and draws the page. Each has its own title, description,
// sharing tags and canonical address in its head, so a shared link previews
// the right page before any script runs. 404.html is one more shell: the
// host serves it for an address that has no file, and the app draws the
// not-found page there.
//
// sitemap.xml is written last: the home page and every page that has an
// address of its own, so a crawler finds each one.
//
// Nothing is published by accident. Both sources are read before anything is
// written: a link, a name that starts with a dot and a file type the site is
// not made of each stop the build.

const fs = require("fs");
const path = require("path");

const REPO = path.join(__dirname, "..");
const MAP_SUBPATH = "map";
const OUTPUT_NAME = "dist";
// Files the map borrows from the app build instead of keeping a copy.
const SHARED_FROM_APP = Object.freeze(["favicon.svg", "favicon.ico", "apple-touch-icon.png"]);
// File types home/ may publish. Anything else (a design file, a PDF: the CV
// is published from public/) stops the build rather than going public by
// accident.
const HOME_FILE_TYPES = Object.freeze([".html", ".js", ".css", ".md", ".txt"]);
// File types the app build may publish: what react-scripts writes (pages,
// scripts and styles with their source maps, the two manifests, the licence
// notices) and what public/ holds beside them (the icons, the CV, the
// redirect pages, robots.txt), and a font, should the app come to bundle
// one. The build is a copy of public/, so a stray file there would be
// published too; anything else stops the build.
const APP_FILE_TYPES = Object.freeze([
  ".html",
  ".js",
  ".css",
  ".map",
  ".json",
  ".txt",
  ".png",
  ".ico",
  ".svg",
  ".pdf",
  ".woff2",
]);
// Folder metadata the operating system writes: left out of the site, and not
// a reason to stop.
const IGNORED_NAMES = new Set([".DS_Store"]);
// A name that starts with this is a tool's own (.env, .git, a lint tool's
// folder of screenshots) and is never part of the site.
const HIDDEN_PREFIX = ".";

// Where the site is published. It ends with a slash: a page's address is
// this and the page's path.
const SITE_URL = "https://impravin22.github.io/logicloomer-website/";
// The app's own rules, written out because this script cannot import the
// app's modules: what a slug is made of, and how a page other than the home
// page is titled (SLUG_PATTERN and pageTitle in src/navigation/routes.js). A
// test compares both with the app's.
const SLUG_PATTERN = /^[a-z0-9-]+$/;
const OWNER = "Pravy";
const pageTitle = (name) => `${name} | ${OWNER}`;

const WORK_FOLDER = "work";
const PAGE_FILE = "index.html";
const NOT_FOUND_FILE = "404.html";
const SITEMAP_FILE = "sitemap.xml";
// The format a sitemap is written in: a name, not an address that is fetched.
const SITEMAP_FORMAT = "http://www.sitemaps.org/schemas/sitemap/0.9";
const PROJECT_DATA = path.join(REPO, "src", "components", "projects", "projects.data.json");
// What the page shells are written to at the root of the site. The app
// build must not hold any of them already.
const SHELL_ROOTS = Object.freeze([WORK_FOLDER, "about", "lab", NOT_FOUND_FILE]);
// The pages that are not projects. `address` is the page's path under the
// site; the not-found page has none, since it stands in for every address
// that has no page.
const FIXED_PAGES = Object.freeze([
  {
    file: path.join("about", PAGE_FILE),
    name: "About",
    address: "about/",
    description:
      "Now I lead a forward-deployed AI pod: we sit with a team, find where the work stalls, and ship the fix into their day.",
  },
  {
    file: path.join("lab", PAGE_FILE),
    name: "Lab",
    address: "lab/",
    description: "Pick a request and watch it route through the system.",
  },
  {
    file: NOT_FOUND_FILE,
    name: "Not found",
    address: null,
    description: "The link may be old, or the project may have moved. Every project is listed under all work.",
  },
]);
const SHOWN_LENGTH = 40;

const keep = (source) => !IGNORED_NAMES.has(path.basename(source));

/** True when `inner` is `outer` or sits anywhere inside it. */
function isWithin(outer, inner) {
  const relative = path.relative(outer, inner);
  const outside = relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative);
  return !outside;
}

/** Every entry under `dir`, folder metadata left out. */
function listTree(dir) {
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => !IGNORED_NAMES.has(entry.name))
    .map((entry) => ({ entry, file: path.join(entry.parentPath, entry.name) }));
}

/**
 * Checks the folders themselves: both sources exist, nothing collides with the
 * map's sub-path, the shared files or the page shells, and the output overlaps
 * neither source.
 * @param {{homeDir: string, appBuildDir: string, outDir: string}} dirs
 */
function checkLayout({ homeDir, appBuildDir, outDir }) {
  if (!fs.existsSync(path.join(appBuildDir, "index.html"))) {
    throw new Error(`No app build in ${appBuildDir}. Run react-scripts build first.`);
  }
  if (!fs.existsSync(path.join(homeDir, "index.html"))) {
    throw new Error(`No map page at ${path.join(homeDir, "index.html")}.`);
  }
  if (fs.existsSync(path.join(appBuildDir, MAP_SUBPATH))) {
    throw new Error(`${appBuildDir} must not contain ${MAP_SUBPATH}/, which is where the map goes.`);
  }
  SHELL_ROOTS.forEach((name) => {
    if (fs.existsSync(path.join(appBuildDir, name))) {
      throw new Error(`${appBuildDir} must not contain ${name}, which a page shell is written to.`);
    }
  });
  if (fs.existsSync(path.join(appBuildDir, SITEMAP_FILE))) {
    throw new Error(`${appBuildDir} must not contain ${SITEMAP_FILE}, which is written here.`);
  }
  SHARED_FROM_APP.forEach((file) => {
    if (fs.existsSync(path.join(homeDir, file))) {
      throw new Error(`${homeDir} must not contain ${file}; it is copied from the app build.`);
    }
    if (!fs.existsSync(path.join(appBuildDir, file))) {
      throw new Error(`No ${file} in ${appBuildDir}; the map borrows it from the app build.`);
    }
  });
  if (path.basename(outDir) !== OUTPUT_NAME) {
    throw new Error(`The output folder must be named ${OUTPUT_NAME}, not ${path.basename(outDir)}.`);
  }
  [homeDir, appBuildDir].forEach((source) => {
    if (isWithin(outDir, source) || isWithin(source, outDir)) {
      throw new Error(`The output folder ${outDir} overlaps the source ${source}.`);
    }
  });
}

/**
 * Checks one source folder, every entry however deep. gh-pages follows links
 * when it copies, so a link could publish a file from anywhere on this
 * machine; a name that starts with a dot is a tool's own, whatever it holds;
 * and a file of any type but the ones allowed is not part of the site.
 * @param {string} dir The folder to check.
 * @param {ReadonlyArray<string>} fileTypes The extensions it may publish,
 *     in lower case, each with its dot.
 */
function checkTree(dir, fileTypes) {
  listTree(dir).forEach(({ entry, file }) => {
    if (entry.isSymbolicLink()) throw new Error(`Refusing to publish the link ${file}.`);
    if (entry.name.startsWith(HIDDEN_PREFIX)) {
      throw new Error(`Refusing to publish ${file}: a name that starts with a dot is not part of the site.`);
    }
    if (entry.isFile() && !fileTypes.includes(path.extname(entry.name).toLowerCase())) {
      throw new Error(`Refusing to publish ${file}: not a site file type.`);
    }
  });
}

/**
 * Checks what would be published, in both sources.
 * @param {{homeDir: string, appBuildDir: string}} dirs
 */
function checkContents({ homeDir, appBuildDir }) {
  checkTree(homeDir, HOME_FILE_TYPES);
  checkTree(appBuildDir, APP_FILE_TYPES);
}

// A refused value as an error message may show it: cut short, in quotes.
const shown = (value) => JSON.stringify(String(value).slice(0, SHOWN_LENGTH));

const isText = (value) => typeof value === "string" && value.trim().length > 0;

const HTML_ESCAPES = Object.freeze({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" });

/** A value as text inside HTML, in an element or a quoted attribute. */
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);

/** Copy as one line of plain text: no marks for strong words, no line breaks. */
const plainText = (copy) => copy.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();

/**
 * Checks the projects a page is written for. A slug becomes a folder name
 * and part of an address, so one that is anything but lower-case letters,
 * digits and hyphens is refused, as is one used twice.
 * @param {Array<{slug: string, title: string, useCase: string}>} projects
 */
function checkProjects(projects) {
  if (!Array.isArray(projects) || projects.length === 0) {
    throw new Error("No projects to write a page shell for: a list with one project or more is needed.");
  }
  const seen = new Set();
  projects.forEach((project) => {
    if (project === null || typeof project !== "object") {
      throw new Error(`Not a project: ${shown(project)}.`);
    }
    const { slug, title, useCase } = project;
    if (typeof slug !== "string" || !SLUG_PATTERN.test(slug)) {
      throw new Error(`Refusing the project slug ${shown(slug)}: a slug is lower-case letters, digits and hyphens.`);
    }
    if (seen.has(slug)) throw new Error(`Two projects share the slug ${slug}.`);
    seen.add(slug);
    if (!isText(title)) throw new Error(`The project ${slug} has no title for its page.`);
    if (!isText(useCase)) throw new Error(`The project ${slug} has no useCase to describe its page with.`);
  });
}

/**
 * Every page that gets a shell: one for each project, then the fixed pages.
 * Only a project's slug, title and use case are read.
 * @param {Array<{slug: string, title: string, useCase: string}>} projects
 * @returns {Array<{file: string, name: string, address: ?string, description: string}>}
 */
function pagesFor(projects) {
  const work = projects.map(({ slug, title, useCase }) => ({
    file: path.join(WORK_FOLDER, slug, PAGE_FILE),
    name: title.trim(),
    address: `${WORK_FOLDER}/${slug}/`,
    description: plainText(useCase),
  }));
  return [...work, ...FIXED_PAGES];
}

// The tags of the app's page that a shell rewrites: how each is found, and
// how it is written with a value that is already escaped.
const HEAD_TAGS = Object.freeze({
  "<title>": {
    pattern: /<title>[^<]*<\/title>/g,
    write: (value) => `<title>${value}</title>`,
  },
  description: {
    pattern: /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/g,
    write: (value) => `<meta name="description" content="${value}"/>`,
  },
  canonical: {
    pattern: /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/g,
    write: (value) => `<link rel="canonical" href="${value}"/>`,
  },
  "og:title": {
    pattern: /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/g,
    write: (value) => `<meta property="og:title" content="${value}"/>`,
  },
  "og:description": {
    pattern: /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/g,
    write: (value) => `<meta property="og:description" content="${value}"/>`,
  },
  "og:url": {
    pattern: /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/g,
    write: (value) => `<meta property="og:url" content="${value}"/>`,
  },
});
// A page with no address of its own is kept out of search results instead.
const NO_INDEX = '<meta name="robots" content="noindex"/>';

/**
 * Checks that the app's page holds each tag a shell rewrites, once. A tag
 * that is missing, or there twice, would leave a shell with the home page's
 * words in it.
 * @param {string} appHtml The built index.html.
 */
function checkHead(appHtml) {
  Object.entries(HEAD_TAGS).forEach(([name, { pattern }]) => {
    const found = (appHtml.match(pattern) || []).length;
    if (found !== 1) {
      throw new Error(`The app's index.html must hold the ${name} tag once for a page shell to rewrite; found ${found}.`);
    }
  });
}

/**
 * The app's page, with its head rewritten for one page. Every value is
 * escaped, and each is put in place by a function, so nothing in a value is
 * read as HTML or as a replacement pattern.
 * @param {string} appHtml The built index.html.
 * @param {{name: string, address: ?string, description: string}} page
 * @returns {string}
 */
function shellFor(appHtml, page) {
  const title = escapeHtml(pageTitle(page.name));
  const description = escapeHtml(page.description);
  const url = page.address === null ? null : escapeHtml(`${SITE_URL}${page.address}`);
  const values = {
    "<title>": title,
    description,
    canonical: url,
    "og:title": title,
    "og:description": description,
    "og:url": url,
  };
  const absent = { canonical: NO_INDEX, "og:url": "" };
  return Object.entries(HEAD_TAGS).reduce(
    (html, [name, { pattern, write }]) =>
      html.replace(pattern, () => (values[name] === null ? absent[name] : write(values[name]))),
    appHtml
  );
}

/**
 * A sitemap: each address as one entry, in the order given. An address is
 * written as text, so nothing in one is read as markup.
 * @param {Array<string>} addresses Each page's address, in full.
 * @returns {string} The XML, ending with a line break.
 */
function sitemapOf(addresses) {
  if (!Array.isArray(addresses) || addresses.length === 0 || !addresses.every(isText)) {
    throw new Error("No addresses to write a sitemap for: a list of one address or more, each as text, is needed.");
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset xmlns="${SITEMAP_FORMAT}">`,
    ...addresses.map((address) => `  <url><loc>${escapeHtml(address)}</loc></url>`),
    "</urlset>",
    "",
  ].join("\n");
}

/**
 * The address of every page a crawler should find: the home page, then each
 * page that has an address of its own. The not-found page has none.
 * @param {Array<{address: ?string}>} pages From pagesFor.
 * @returns {Array<string>}
 */
function addressesOf(pages) {
  return [SITE_URL, ...pages.filter((page) => page.address !== null).map((page) => `${SITE_URL}${page.address}`)];
}

/**
 * Replaces `outDir` with the assembled site. Every check runs before anything
 * is deleted, so a bad call never leaves a half-built or emptied folder.
 * @param {{homeDir: string, appBuildDir: string, outDir: string,
 *     projects: (Array<{slug: string, title: string, useCase: string}>|undefined)}} dirs
 *     `projects` defaults to the site's own, from projects.data.json.
 * @returns {{outDir: string, mapDir: string, shells: Array<string>, sitemap: string}}
 */
function assembleSite(dirs) {
  checkLayout(dirs);
  checkContents(dirs);
  const { homeDir, appBuildDir, outDir } = dirs;
  const projects = dirs.projects === undefined ? require(PROJECT_DATA).projects : dirs.projects;
  checkProjects(projects);
  const appHtml = fs.readFileSync(path.join(appBuildDir, "index.html"), "utf8");
  checkHead(appHtml);
  const pages = pagesFor(projects);
  const shells = pages.map((page) => ({ file: path.join(outDir, page.file), html: shellFor(appHtml, page) }));
  const sitemapXml = sitemapOf(addressesOf(pages));

  const mapDir = path.join(outDir, MAP_SUBPATH);
  const sitemap = path.join(outDir, SITEMAP_FILE);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.cpSync(appBuildDir, outDir, { recursive: true, filter: keep });
  fs.cpSync(homeDir, mapDir, { recursive: true, filter: keep });
  SHARED_FROM_APP.forEach((file) => fs.copyFileSync(path.join(appBuildDir, file), path.join(mapDir, file)));
  shells.forEach(({ file, html }) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
  });
  fs.writeFileSync(sitemap, sitemapXml);
  return { outDir, mapDir, shells: shells.map(({ file }) => file), sitemap };
}

if (require.main === module) {
  const { outDir, mapDir, shells, sitemap } = assembleSite({
    homeDir: path.join(REPO, "home"),
    appBuildDir: path.join(REPO, "build"),
    outDir: path.join(REPO, OUTPUT_NAME),
  });
  process.stdout.write(
    `Assembled ${path.relative(REPO, outDir)}/: the portfolio at the root, the map in ${path.relative(REPO, mapDir)}/, and ${shells.length} page shells, listed with the home page in ${path.relative(REPO, sitemap)}\n`
  );
}

module.exports = Object.freeze({
  assembleSite,
  sitemapOf,
  APP_FILE_TYPES,
  MAP_SUBPATH,
  SHARED_FROM_APP,
  SHELL_ROOTS,
  SITEMAP_FILE,
  SITE_URL,
  SLUG_PATTERN,
});
