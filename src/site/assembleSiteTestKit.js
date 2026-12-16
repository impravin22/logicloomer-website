// What the tests of scripts/assemble-site.js share: a small home folder and
// app build shaped like the real ones, and readings of what the assembler
// writes. Test support only: no page imports this file.
import fs from "fs";
import os from "os";
import path from "path";
import { SITE_TITLE } from "../navigation/routes";

const { SHARED_FROM_APP, SITE_URL } = require("../../scripts/assemble-site.js");

/** The repository's root. */
export const REPO = path.join(__dirname, "..", "..");
/** The CV's file name. */
export const CV = "Pravy_CV.pdf";
/** Addresses that have moved; each keeps a redirect page, published from public/. */
export const OLD_ADDRESSES = Object.freeze(["journey", "in-short"]);

/**
 * Writes a file, and the folders above it.
 *
 * @param {string} file Where to write.
 * @param {string=} text What to write.
 * @returns {void}
 */
export const write = (file, text = "x") => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};

/**
 * Reads a file as text.
 *
 * @param {...string} parts The parts of its path.
 * @returns {string}
 */
export const read = (...parts) => fs.readFileSync(path.join(...parts), "utf8");

/**
 * Whether a file or folder is there.
 *
 * @param {...string} parts The parts of its path.
 * @returns {boolean}
 */
export const exists = (...parts) => fs.existsSync(path.join(...parts));

/**
 * Makes an empty folder for one test to assemble a site in.
 *
 * @returns {string} Its path; hand it to removeWorkFolder afterwards.
 */
export const makeWorkFolder = () => fs.mkdtempSync(path.join(os.tmpdir(), "assemble-site-"));

/**
 * Removes a folder makeWorkFolder made, with everything in it.
 *
 * @param {string} folder The folder's path.
 * @returns {void}
 */
export const removeWorkFolder = (folder) => fs.rmSync(folder, { recursive: true, force: true });

// The app's page as the build leaves it: one line, the home page's title,
// description and sharing tags in its head, the bundle after them.
const HOME_DESCRIPTION = "The home page, described.";
/** The tag that loads the app's bundle, as the build writes it. */
export const BUNDLE = '<script defer="defer" src="/logicloomer-website/static/js/main.js"></script>';
/** The app's built page, as far as a shell needs one. */
export const APP_HTML = [
  '<!doctype html><html lang="en"><head><meta charset="utf-8"/>',
  `<meta name="description" content="${HOME_DESCRIPTION}"/>`,
  `<link rel="canonical" href="${SITE_URL}"/>`,
  '<meta property="og:type" content="website"/>',
  `<meta property="og:title" content="${SITE_TITLE}"/>`,
  `<meta property="og:description" content="${HOME_DESCRIPTION}"/>`,
  `<meta property="og:url" content="${SITE_URL}"/>`,
  `<title>${SITE_TITLE}</title>`,
  BUNDLE,
  '</head><body><div id="root"></div></body></html>',
].join("");

/** Two projects to write a page for. */
export const TWO_PROJECTS = Object.freeze([
  Object.freeze({ slug: "alpha", title: "Alpha", useCase: "Does the first thing." }),
  Object.freeze({ slug: "beta-2", title: "Beta, Second", useCase: "Does the second thing." }),
]);

/** The page shells written for those two projects and the fixed pages. */
export const SHELL_FILES = Object.freeze([
  "work/alpha/index.html",
  "work/beta-2/index.html",
  "about/index.html",
  "lab/index.html",
  "404.html",
]);

/**
 * A minimal home folder and app build, shaped like the real ones, and two
 * projects to write a page for.
 *
 * @param {string} folder The folder to make them in.
 * @returns {{homeDir: string, appBuildDir: string, outDir: string, projects: Array<object>}}
 */
export const fixtureIn = (folder) => {
  const dirs = {
    homeDir: path.join(folder, "home"),
    appBuildDir: path.join(folder, "build"),
    outDir: path.join(folder, "dist"),
    projects: [...TWO_PROJECTS],
  };
  write(path.join(dirs.homeDir, "index.html"), "map");
  write(path.join(dirs.homeDir, "vendor", "world.js"), "world");
  write(path.join(dirs.appBuildDir, "index.html"), APP_HTML);
  write(path.join(dirs.appBuildDir, "static", "js", "main.js"), "bundle");
  write(path.join(dirs.appBuildDir, CV), "%PDF-");
  OLD_ADDRESSES.forEach((name) => write(path.join(dirs.appBuildDir, name, "index.html"), `moved from ${name}`));
  SHARED_FROM_APP.forEach((file) => write(path.join(dirs.appBuildDir, file), `shared ${file}`));
  return dirs;
};

/**
 * Every address a sitemap lists, read as a crawler reads it: as XML.
 *
 * @param {string} xml The sitemap.
 * @returns {{broken: boolean, root: string, namespace: ?string, addresses: Array<string>}}
 */
export const listedIn = (xml) => {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  return {
    broken: doc.querySelector("parsererror") !== null,
    root: doc.documentElement.tagName,
    namespace: doc.documentElement.namespaceURI,
    addresses: [...doc.querySelectorAll("url > loc")].map((loc) => loc.textContent),
  };
};

/**
 * A page shell, read as a browser reads it.
 *
 * @param {string} outDir The assembled site.
 * @param {string} file The shell's path inside it.
 * @returns {object} Its markup, its document, and each tag a shell rewrites.
 */
export const shell = (outDir, file) => {
  const html = read(outDir, file);
  const doc = new DOMParser().parseFromString(html, "text/html");
  const content = (selector) => {
    const tag = doc.querySelector(selector);
    return tag ? tag.getAttribute(tag.tagName === "LINK" ? "href" : "content") : null;
  };
  return {
    html,
    doc,
    title: doc.title,
    description: content('meta[name="description"]'),
    ogTitle: content('meta[property="og:title"]'),
    ogDescription: content('meta[property="og:description"]'),
    ogUrl: content('meta[property="og:url"]'),
    canonical: content('link[rel="canonical"]'),
    robots: content('meta[name="robots"]'),
  };
};
