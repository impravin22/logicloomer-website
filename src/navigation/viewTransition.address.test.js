import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { RestoreOnReturn, keepClosingSlash } from "./viewTransition";
import { BASENAME, HOME_PATH, WORK_ROUTE, workPath } from "./routes";
import { CARD_ID, Case, GATEWAY, Home, Probe, click, motionPreference, probe, setScrollY } from "./viewTransitionTestKit";

// The addresses the site writes: real ones, under the folder it is published
// in, each with its closing slash.

describe("In the browser, under the folder the site is published in", () => {
  const realScrollTo = window.scrollTo;
  const realMatchMedia = window.matchMedia;
  const realScrollIntoView = Element.prototype.scrollIntoView;
  const published = (pagePath) => `${BASENAME}${pagePath}`;

  const PublishedSite = () => (
    <BrowserRouter basename={BASENAME}>
      <Routes>
        <Route path={HOME_PATH} element={<Home morph={false} />} />
        <Route path={WORK_ROUTE} element={<Case />} />
      </Routes>
      <RestoreOnReturn />
      <Probe />
    </BrowserRouter>
  );

  beforeEach(() => {
    window.scrollTo = jest.fn();
    Element.prototype.scrollIntoView = jest.fn();
    window.matchMedia = motionPreference(false, jest.fn);
    setScrollY(0);
    window.history.pushState(null, "", published(HOME_PATH));
  });

  afterEach(() => {
    window.scrollTo = realScrollTo;
    window.matchMedia = realMatchMedia;
    Element.prototype.scrollIntoView = realScrollIntoView;
  });

  it("writes real addresses and history entries, and comes back to the card by the browser's own Back", async () => {
    // Arrange
    setScrollY(480);
    render(<PublishedSite />);

    // Act
    click("Open the gateway");
    const address = window.location.pathname;
    const entry = window.history.state.usr;
    window.scrollTo.mockClear();
    click("Back to all work");
    await waitFor(() => expect(probe().type).toBe("POP"));

    // Assert: the address keeps its folder and its closing slash, and the
    // entry left behind still holds the reader's place when it is come back to
    expect(address).toBe(published(workPath("mcp-gateway")));
    expect(address).toBe("/logicloomer-website/work/mcp-gateway/");
    expect(entry).toEqual({ fromHome: true });
    expect(window.location.pathname).toBe(published(HOME_PATH));
    expect(window.history.state.usr).toEqual({ scrollY: 480, focusId: CARD_ID });
    expect(window.scrollTo).toHaveBeenCalledTimes(1);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 480, left: 0, behavior: "instant" });
    expect(screen.getByRole("button", { name: "Open the gateway" })).toHaveFocus();
  });

  it("keeps the closing slash on the home page's address, which the page's relative links are resolved against", () => {
    // Arrange: a case page opened directly, so going back is a fresh visit to the home page
    window.history.pushState(null, "", published(workPath("mcp-gateway")));
    render(<PublishedSite />);

    // Act
    click("Back to all work");

    // Assert
    expect(probe()).toEqual({ path: "/", hash: "#all-work", type: "PUSH", state: { fromHome: false } });
    expect(`${window.location.pathname}${window.location.hash}`).toBe("/logicloomer-website/#all-work");
    expect(new URL("./map/", window.location.href).pathname).toBe("/logicloomer-website/map/");
    expect(window.history.state.usr).toEqual({ fromHome: false });
  });

  it("adds one history entry, not three, when a link to a part of the page is pressed three times", () => {
    // Arrange
    render(<PublishedSite />);
    const before = window.history.length;

    // Act
    click("Jump to all work");
    click("Jump to all work");
    click("Jump to all work");

    // Assert: and the address keeps its folder and closing slash each time
    expect(window.history.length).toBe(before + 1);
    expect(probe()).toEqual({ path: "/", hash: "#all-work", type: "REPLACE", state: { fromHome: true } });
    expect(`${window.location.pathname}${window.location.hash}`).toBe("/logicloomer-website/#all-work");
    expect(window.history.state.usr).toEqual({ fromHome: true });
  });

  it("keeps the query of an address when it puts the closing slash back", async () => {
    // Arrange
    window.history.pushState(null, "", `${published(HOME_PATH)}?ref=cv`);
    render(<PublishedSite />);

    // Act: leaving the home page writes the reader's place on its entry
    click("Open the gateway");
    click("Browser back");
    await waitFor(() => expect(probe().type).toBe("POP"));

    // Assert
    expect(`${window.location.pathname}${window.location.search}`).toBe("/logicloomer-website/?ref=cv");
  });

  it("leaves the browser's own scroll restoration switched on", () => {
    // Arrange
    const before = window.history.scrollRestoration;

    // Act
    render(<PublishedSite />);
    click("Open the gateway");

    // Assert
    expect(window.history.scrollRestoration).toBe(before);
    expect(window.history.scrollRestoration).not.toBe("manual");
  });
});

describe("keepClosingSlash", () => {
  const FOLDER = "/logicloomer-website";
  const startedAt = window.location.href;
  const shown = () => `${window.location.pathname}${window.location.search}${window.location.hash}`;

  afterEach(() => {
    window.history.replaceState(null, "", startedAt);
  });

  it("puts the slash back on the site's folder, and keeps the query, the fragment and what the entry holds", () => {
    // Arrange
    const held = { usr: { scrollY: 120, focusId: CARD_ID } };
    window.history.replaceState(held, "", `${FOLDER}?filter=agents#all-work`);
    const entries = window.history.length;

    // Act
    keepClosingSlash(HOME_PATH);

    // Assert
    expect(shown()).toBe(`${FOLDER}/?filter=agents#all-work`);
    expect(window.history.state).toEqual(held);
    expect(window.history.length).toBe(entries);
  });

  it("puts the slash back on a page's own folder", () => {
    // Arrange
    window.history.replaceState(null, "", `${FOLDER}/work/mcp-gateway`);

    // Act
    keepClosingSlash(GATEWAY);

    // Assert
    expect(shown()).toBe(`${FOLDER}${GATEWAY}`);
  });

  it.each([
    ["an address that still has its slash", `${FOLDER}/?filter=agents`, HOME_PATH],
    ["an address that shows another page", `${FOLDER}/about`, GATEWAY],
    ["a path with no closing slash of its own", `${FOLDER}/about`, "/about"],
  ])("leaves %s as it is", (what, address, pathname) => {
    // Arrange
    window.history.replaceState({ usr: "held" }, "", address);
    const replaceState = jest.spyOn(window.history, "replaceState");

    // Act
    keepClosingSlash(pathname);
    const writes = replaceState.mock.calls.length;
    replaceState.mockRestore();

    // Assert
    expect(writes).toBe(0);
    expect(shown()).toBe(address);
    expect(window.history.state).toEqual({ usr: "held" });
  });
});
