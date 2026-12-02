// Tests for scripts/assemble-site.js, which lays out the deployable site: the
// React build (the portfolio) at the root and the map from home/ under
// /map/, with nothing published by accident. The page shells are in
// assemble-site.shells.test.js and the sitemap in
// assemble-site.sitemap.test.js.
import fs from "fs";
import path from "path";
import {
  APP_HTML,
  CV,
  OLD_ADDRESSES,
  REPO,
  SHELL_FILES,
  exists,
  fixtureIn,
  makeWorkFolder,
  read,
  removeWorkFolder,
  write,
} from "./assembleSiteTestKit";

const { assembleSite, APP_FILE_TYPES, MAP_SUBPATH, SHARED_FROM_APP } = require("../../scripts/assemble-site.js");

let tmp;
beforeEach(() => {
  tmp = makeWorkFolder();
});
afterEach(() => {
  removeWorkFolder(tmp);
});

const fixture = () => fixtureIn(tmp);

describe("assembleSite", () => {
  it("puts the portfolio at the root and the map under its sub-path", () => {
    const dirs = fixture();
    assembleSite(dirs);
    expect(read(dirs.outDir, "index.html")).toBe(APP_HTML);
    expect(read(dirs.outDir, "static", "js", "main.js")).toBe("bundle");
    expect(read(dirs.outDir, MAP_SUBPATH, "index.html")).toBe("map");
    expect(read(dirs.outDir, MAP_SUBPATH, "vendor", "world.js")).toBe("world");
  });

  it("publishes the CV and both old addresses from the root", () => {
    const dirs = fixture();
    assembleSite(dirs);
    expect(read(dirs.outDir, CV)).toBe("%PDF-");
    OLD_ADDRESSES.forEach((name) => expect(read(dirs.outDir, name, "index.html")).toBe(`moved from ${name}`));
  });

  it("copies the shared app files beside the map", () => {
    const dirs = fixture();
    assembleSite(dirs);
    SHARED_FROM_APP.forEach((file) => expect(read(dirs.outDir, MAP_SUBPATH, file)).toBe(read(dirs.appBuildDir, file)));
  });

  it("says where each part went", () => {
    const dirs = fixture();
    expect(assembleSite(dirs)).toEqual({
      outDir: dirs.outDir,
      mapDir: path.join(dirs.outDir, MAP_SUBPATH),
      shells: SHELL_FILES.map((file) => path.join(dirs.outDir, file)),
      sitemap: path.join(dirs.outDir, "sitemap.xml"),
    });
  });

  it("clears the previous output before assembling", () => {
    const dirs = fixture();
    write(path.join(dirs.outDir, "stale.pdf"));
    assembleSite(dirs);
    expect(exists(dirs.outDir, "stale.pdf")).toBe(false);
  });

  it("leaves macOS folder metadata out of the site", () => {
    const dirs = fixture();
    write(path.join(dirs.homeDir, ".DS_Store"));
    write(path.join(dirs.homeDir, "vendor", ".DS_Store"));
    write(path.join(dirs.appBuildDir, ".DS_Store"));
    assembleSite(dirs);
    expect(exists(dirs.outDir, ".DS_Store")).toBe(false);
    expect(exists(dirs.outDir, MAP_SUBPATH, ".DS_Store")).toBe(false);
    expect(exists(dirs.outDir, MAP_SUBPATH, "vendor", ".DS_Store")).toBe(false);
  });

  it("refuses to run without an app build", () => {
    const dirs = fixture();
    fs.rmSync(dirs.appBuildDir, { recursive: true });
    expect(() => assembleSite(dirs)).toThrow(/react-scripts build/);
    expect(exists(dirs.outDir)).toBe(false);
  });

  it("refuses to run without the map page", () => {
    const dirs = fixture();
    fs.rmSync(path.join(dirs.homeDir, "index.html"));
    expect(() => assembleSite(dirs)).toThrow(/No map page/);
    expect(exists(dirs.outDir)).toBe(false);
  });

  it("refuses an app build that would collide with the map's sub-path", () => {
    const dirs = fixture();
    write(path.join(dirs.appBuildDir, MAP_SUBPATH, "index.html"));
    expect(() => assembleSite(dirs)).toThrow(`must not contain ${MAP_SUBPATH}/`);
    expect(exists(dirs.outDir)).toBe(false);
  });

  it.each(SHARED_FROM_APP)("refuses a home %s that the shared app file would overwrite", (file) => {
    const dirs = fixture();
    write(path.join(dirs.homeDir, file));
    expect(() => assembleSite(dirs)).toThrow(`must not contain ${file}`);
  });

  it.each(SHARED_FROM_APP)("stops before deleting anything when the app build lacks %s", (file) => {
    const dirs = fixture();
    write(path.join(dirs.outDir, "previous.txt"), "kept");
    fs.rmSync(path.join(dirs.appBuildDir, file));
    expect(() => assembleSite(dirs)).toThrow(`No ${file} in`);
    expect(read(dirs.outDir, "previous.txt")).toBe("kept");
  });

  it.each([
    ["is the home folder", (d) => d.homeDir],
    ["holds the home folder", (d) => path.dirname(d.homeDir)],
    ["is the app build", (d) => d.appBuildDir],
    ["sits inside the home folder", (d) => path.join(d.homeDir, "dist")],
    ["sits inside the home folder under a name starting with two dots", (d) => path.join(d.homeDir, "..x", "dist")],
    ["is not named dist", (d) => path.join(tmp, "out")],
  ])("refuses an output folder that %s, so it never deletes its own sources", (_, pickOut) => {
    const dirs = fixture();
    expect(() => assembleSite({ ...dirs, outDir: pickOut(dirs) })).toThrow(/output folder/);
    expect(read(dirs.homeDir, "index.html")).toBe("map");
    expect(read(dirs.appBuildDir, "index.html")).toBe(APP_HTML);
  });
});

describe("assembleSite refuses what should never be published", () => {
  it("refuses sources inside the output under a name starting with two dots", () => {
    const outDir = path.join(tmp, "dist");
    const dirs = { homeDir: path.join(outDir, "..keep", "home"), appBuildDir: path.join(outDir, "..keep", "build"), outDir };
    write(path.join(dirs.homeDir, "index.html"), "map");
    write(path.join(dirs.appBuildDir, "index.html"), "app");
    SHARED_FROM_APP.forEach((file) => write(path.join(dirs.appBuildDir, file)));
    expect(() => assembleSite(dirs)).toThrow(/overlaps/);
    expect(read(dirs.homeDir, "index.html")).toBe("map");
  });

  it("refuses a link in the home folder, which gh-pages would follow", () => {
    const dirs = fixture();
    write(path.join(tmp, "secret", "id_rsa"), "SECRET");
    fs.symlinkSync(path.join(tmp, "secret", "id_rsa"), path.join(dirs.homeDir, "key.txt"));
    expect(() => assembleSite(dirs)).toThrow(/Refusing to publish the link/);
    expect(exists(dirs.outDir)).toBe(false);
  });

  it("refuses a linked folder in the app build", () => {
    const dirs = fixture();
    write(path.join(tmp, "secret", "id_rsa"), "SECRET");
    fs.symlinkSync(path.join(tmp, "secret"), path.join(dirs.appBuildDir, "static", "linked"));
    expect(() => assembleSite(dirs)).toThrow(/Refusing to publish the link/);
  });

  it.each(["design.psd", "notes.docx", "old-cv.pdf", "LICENSE"])("refuses %s in the home folder", (name) => {
    const dirs = fixture();
    write(path.join(dirs.homeDir, name));
    expect(() => assembleSite(dirs)).toThrow(/not a site file type/);
    expect(exists(dirs.outDir)).toBe(false);
  });

  it.each([
    ["a lint tool's folder of screenshots", ".hallmark/shots/home.png"],
    ["a dot-named folder that holds only site file types", ".cache/index.html"],
    ["a dot-named folder deep in the build", "static/.tmp/main.js"],
    ["an environment file", ".env"],
    ["a server's own settings file", ".htaccess"],
    ["a dot-named file of a site file type", "static/js/.hidden.js"],
    ["a version-control folder", ".git/config"],
  ])("refuses %s in the app build, which is a copy of public/", (_, name) => {
    // Arrange
    const dirs = fixture();
    write(path.join(dirs.appBuildDir, name));
    write(path.join(dirs.outDir, "previous.txt"), "kept");

    // Act
    const assemble = () => assembleSite(dirs);

    // Assert: refused before anything is deleted or written
    expect(assemble).toThrow(/starts with a dot/);
    expect(read(dirs.outDir, "previous.txt")).toBe("kept");
    expect(exists(dirs.outDir, "index.html")).toBe(false);
  });

  it.each([".hallmark/shots/home.png", ".env", "vendor/.cache/world.js"])("refuses the dot-named %s in the home folder", (name) => {
    // Arrange
    const dirs = fixture();
    write(path.join(dirs.homeDir, name));

    // Act
    const assemble = () => assembleSite(dirs);

    // Assert
    expect(assemble).toThrow(/starts with a dot/);
    expect(exists(dirs.outDir)).toBe(false);
  });

  it("refuses an empty dot-named folder too: the name is refused, whatever it holds", () => {
    // Arrange
    const dirs = fixture();
    fs.mkdirSync(path.join(dirs.appBuildDir, ".hallmark"));

    // Act
    const assemble = () => assembleSite(dirs);

    // Assert
    expect(assemble).toThrow(/Refusing to publish .*\.hallmark.*starts with a dot/);
    expect(exists(dirs.outDir)).toBe(false);
  });

  it.each(["design.psd", "notes.docx", "backup.zip", "data.sqlite", "deploy.sh", "shot.jpeg", "clip.mp4", "LICENSE", "static/js/main.js.bak"])(
    "refuses %s in the app build: not a type the site is made of",
    (name) => {
      // Arrange
      const dirs = fixture();
      write(path.join(dirs.appBuildDir, name));
      write(path.join(dirs.outDir, "previous.txt"), "kept");

      // Act
      const assemble = () => assembleSite(dirs);

      // Assert
      expect(assemble).toThrow(/not a site file type/);
      expect(read(dirs.outDir, "previous.txt")).toBe("kept");
    }
  );

  it("publishes every type the app build is made of, whatever the case of its extension", () => {
    // Arrange
    const dirs = fixture();
    const files = [...APP_FILE_TYPES.map((type) => `static/media/one${type}`), "static/media/SHOUTED.PNG"];
    files.forEach((file) => write(path.join(dirs.appBuildDir, file)));

    // Act
    assembleSite(dirs);

    // Assert
    expect([...APP_FILE_TYPES].sort()).toEqual(
      [".css", ".html", ".ico", ".js", ".json", ".map", ".pdf", ".png", ".svg", ".txt", ".woff2"].sort()
    );
    files.forEach((file) => expect(exists(dirs.outDir, file)).toBe(true));
  });

  it("accepts every file public/ holds today, and names every type among them", () => {
    // Arrange
    const dirs = fixture();
    const held = fs
      .readdirSync(path.join(REPO, "public"), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name !== ".DS_Store")
      .map((entry) => path.relative(path.join(REPO, "public"), path.join(entry.parentPath, entry.name)));
    held.forEach((file) => write(path.join(dirs.appBuildDir, file), read(REPO, "public", file)));

    // Act
    const assemble = () => assembleSite(dirs);

    // Assert
    expect(held.length).toBeGreaterThan(5);
    expect(held.filter((file) => path.basename(file).startsWith("."))).toEqual([]);
    expect(held.map((file) => path.extname(file).toLowerCase()).filter((type) => !APP_FILE_TYPES.includes(type))).toEqual([]);
    expect(assemble).not.toThrow();
  });

  it("accepts every file in the real home folder", () => {
    const dirs = { ...fixture(), homeDir: path.join(REPO, "home") };
    expect(() => assembleSite(dirs)).not.toThrow();
    expect(exists(dirs.outDir, MAP_SUBPATH, "vendor", "world.js")).toBe(true);
  });
});

describe("site layout in the repo", () => {
  const pkg = JSON.parse(read(REPO, "package.json"));
  const pdfsIn = (dir) => fs.readdirSync(path.join(REPO, dir)).filter((f) => /\.pdf$/i.test(f));

  it("builds the app for the site root, where the assembler puts it", () => {
    expect(pkg.homepage).toBe("https://impravin22.github.io/logicloomer-website");
    expect(MAP_SUBPATH).toBe("map");
  });

  it("assembles after the app build and deploys the assembled folder", () => {
    expect(pkg.scripts.build).toBe("react-scripts build && node scripts/assemble-site.js");
    expect(pkg.scripts.deploy).toBe("gh-pages -d dist");
  });

  it("keeps exactly one CV in the repo, published from the root", () => {
    expect(pdfsIn("public")).toEqual([CV]);
    expect(pdfsIn("home")).toEqual([]);
    expect(pdfsIn(".")).toEqual([]);
    expect(fs.readFileSync(path.join(REPO, "public", CV)).subarray(0, 5).toString("latin1")).toBe("%PDF-");
  });

  it.each(OLD_ADDRESSES)("keeps a redirect page for the old address %s, published from the root", (name) => {
    expect(exists(REPO, "public", name, "index.html")).toBe(true);
    expect(exists(REPO, "home", name)).toBe(false);
  });

  it("keeps the map's sub-path free in public/, so nothing collides with the map", () => {
    expect(exists(REPO, "public", MAP_SUBPATH)).toBe(false);
  });

  it("keeps the assembled folder out of git", () => {
    expect(read(REPO, ".gitignore")).toMatch(/^\/dist$/m);
  });
});
