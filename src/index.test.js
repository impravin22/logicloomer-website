import fs from "fs";
import path from "path";
import { BrowserRouter } from "react-router-dom";
import { BASENAME } from "./navigation/routes";

// The entry point: the app is mounted once, inside a router that reads real
// addresses under the folder the site is published in. A case page has an
// address of its own (/work/<slug>/), which a hash router cannot give it.

const mockRender = jest.fn();
const mockCreateRoot = jest.fn(() => ({ render: mockRender }));
jest.mock("react-dom/client", () => ({ __esModule: true, createRoot: (...given) => mockCreateRoot(...given) }));
jest.mock("./App", () => ({ __esModule: true, default: () => null }));

const SOURCE = fs.readFileSync(path.join(__dirname, "index.js"), "utf8");

describe("The entry point", () => {
  // Read once, as the module loads: the test runner clears every mock's
  // record before each test.
  const seen = { mounts: [], renders: [] };

  beforeAll(() => {
    document.body.innerHTML = '<div id="root"></div>';
    require("./index");
    seen.mounts = [...mockCreateRoot.mock.calls];
    seen.renders = [...mockRender.mock.calls];
  });

  it("mounts the app once, on the page's root element", () => {
    // Arrange
    const root = document.getElementById("root");

    // Act
    const { mounts, renders } = seen;

    // Assert
    expect(mounts).toEqual([[root]]);
    expect(renders).toHaveLength(1);
  });

  it("wraps the app in a browser router that serves the site's folder", () => {
    // Arrange
    const App = require("./App").default;

    // Act
    const [[router]] = seen.renders;

    // Assert
    expect(router.type).toBe(BrowserRouter);
    expect(router.props.basename).toBe(BASENAME);
    expect(router.props.children.type).toBe(App);
  });

  it("no longer uses a hash router, whose addresses clash with the page's own anchors", () => {
    // Arrange
    const text = SOURCE;

    // Act
    const mentions = text.match(/HashRouter/g);

    // Assert
    expect(mentions).toBeNull();
  });
});
