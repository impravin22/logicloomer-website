import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation, useNavigationType } from "react-router-dom";
import { ThemeProvider } from "styled-components";
import Navigation from "./components/Navigation";
import Footer from "./components/Footer";
import { CV_URL, EMAIL, GITHUB_URL, GITLAB_URL, MAP_URL } from "./components/site";
import { THEME_KEY, dark } from "./components/Themes";
import { BASENAME } from "./navigation/routes";
import { ThemeMode } from "./theme/ThemeMode";

// The chrome every page shares: the nav, with the theme switch, and the
// footer. Their links are real addresses, so a new tab and a reader with
// scripting off both arrive; a plain click on one of the site's own pages
// changes the page in place.

const REDUCE = "(prefers-reduced-motion: reduce)";
const NEW_TAB = ", opens in a new tab";
const SITE = (pathAndHash) => `${BASENAME}${pathAndHash}`;
// The name of a link that opens a new tab: its words, then the words that say so.
const inNewTab = (name) => new RegExp(`^${name}\\s?, opens in a new tab$`);

// What the router holds, written where a test can read it.
const Probe = () => {
  const location = useLocation();
  const type = useNavigationType();
  return (
    <output
      data-testid="probe"
      data-path={location.pathname}
      data-search={location.search}
      data-hash={location.hash}
      data-type={type}
    />
  );
};

const probe = () => {
  const { path, search, hash, type } = screen.getByTestId("probe").dataset;
  return { path, search, hash, type };
};

// The chrome around a stand-in page that has the home page's sections.
const Site = ({ at = "/" }) => (
  <MemoryRouter initialEntries={[at]}>
    <ThemeMode>
      <Navigation />
      <main id="main">
        <h1 tabIndex={-1}>A page</h1>
        <section id="work" aria-label="Selected work">
          Selected work
        </section>
        <section id="contact" aria-label="Contact">
          Contact
        </section>
      </main>
      <Footer />
      <Probe />
    </ThemeMode>
  </MemoryRouter>
);

const primary = () => screen.getByRole("navigation", { name: "Primary" });
const footerLinks = () => screen.getByRole("navigation", { name: "Footer" });
const banner = () => screen.getByRole("banner");
const footer = () => screen.getByRole("contentinfo");
const navLink = (name) => within(primary()).getByRole("link", { name });
const footLink = (name) => within(footerLinks()).getByRole("link", { name });
const hrefOf = (link) => link.getAttribute("href");
const relTokens = (link) => (link.getAttribute("rel") ?? "").split(/\s+/);
const section = (name) => screen.getByRole("region", { name });
// The icon inside a control: decoration, so hidden from a screen reader.
const iconIn = (control) => within(control).getByRole("img", { hidden: true });

/**
 * Clicks a link as a reader would, and says whether the site dealt with the
 * click itself. Where it did not, the browser would have followed the link;
 * jsdom cannot, so the click is stopped once it has passed through the page.
 *
 * @param {Element} link The link to click.
 * @param {Object=} keys Modifier keys or a button, as a click event names them.
 * @returns {boolean} True when the site handled the click in place.
 */
const clickLink = (link, keys = {}) => {
  const seen = { handled: false };
  const watch = (event) => {
    seen.handled = event.defaultPrevented;
    event.preventDefault();
  };
  document.addEventListener("click", watch);
  fireEvent.click(link, keys);
  document.removeEventListener("click", watch);
  return seen.handled;
};

const motionPreference = (reduce) =>
  jest.fn((query) => ({
    matches: reduce && query === REDUCE,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

const realMatchMedia = window.matchMedia;
const realScrollTo = window.scrollTo;
const realScrollIntoView = Element.prototype.scrollIntoView;
let consoleError;

beforeEach(() => {
  window.localStorage.clear();
  window.scrollTo = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
  window.matchMedia = motionPreference(false);
  delete document.startViewTransition;
  consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled();
  consoleError.mockRestore();
  window.matchMedia = realMatchMedia;
  window.scrollTo = realScrollTo;
  Element.prototype.scrollIntoView = realScrollIntoView;
  delete document.startViewTransition;
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("style");
});

describe("Navigation", () => {
  it("is the page's banner: the wordmark, then one named nav with the index, the theme switch and the one action", () => {
    // Arrange
    render(<Site />);

    // Act
    const controls = within(primary())
      .getAllByRole((role) => role === "link" || role === "button")
      .map((control) => control.textContent.replace(/\s+/g, " ").trim() || control.getAttribute("aria-label"));

    // Assert
    expect(banner()).toContainElement(primary());
    expect(within(banner()).getByRole("link", { name: "Pravy, home" })).toHaveTextContent("pravy.");
    expect(controls).toEqual(["Work", "About", "Map", `CV${NEW_TAB}`, "Switch to light theme", "Email me"]);
  });

  it("gives every link a real address, written from the server's root", () => {
    // Arrange
    render(<Site at="/work/mcp-gateway/" />);

    // Act
    const hrefs = {
      mark: hrefOf(within(banner()).getByRole("link", { name: "Pravy, home" })),
      work: hrefOf(navLink("Work")),
      about: hrefOf(navLink("About")),
      map: hrefOf(navLink("Map")),
      cv: hrefOf(navLink(inNewTab("CV"))),
      email: hrefOf(navLink("Email me")),
    };

    // Assert
    expect(hrefs).toEqual({
      mark: "/logicloomer-website/",
      work: "/logicloomer-website/#work",
      about: "/logicloomer-website/about/",
      map: "/logicloomer-website/map/",
      cv: "/logicloomer-website/Pravy_CV.pdf",
      email: `mailto:${EMAIL}`,
    });
    expect(hrefs.map).toBe(MAP_URL);
    expect(hrefs.cv).toBe(CV_URL);
  });

  it("opens the about page in place on a plain click, and names it the current page once there", () => {
    // Arrange
    render(<Site />);
    const before = navLink("About").getAttribute("aria-current");

    // Act
    const handled = clickLink(navLink("About"));

    // Assert
    expect(handled).toBe(true);
    expect(before).toBeNull();
    expect(probe()).toEqual({ path: "/about/", search: "", hash: "", type: "PUSH" });
    expect(navLink("About")).toHaveAttribute("aria-current", "page");
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
  });

  it("changes page inside a view transition where the browser can do one", () => {
    // Arrange
    document.startViewTransition = jest.fn((change) => {
      change();
      return {};
    });
    render(<Site />);

    // Act
    clickLink(navLink("About"));

    // Assert
    expect(document.startViewTransition).toHaveBeenCalledTimes(1);
    expect(probe().path).toBe("/about/");
  });

  it("changes page with no transition for a reader who asked for less motion", () => {
    // Arrange
    window.matchMedia = motionPreference(true);
    document.startViewTransition = jest.fn();
    render(<Site />);

    // Act
    clickLink(navLink("About"));

    // Assert
    expect(document.startViewTransition).not.toHaveBeenCalled();
    expect(probe().path).toBe("/about/");
  });

  it.each([
    ["the command key", { metaKey: true }],
    ["the control key", { ctrlKey: true }],
    ["the shift key", { shiftKey: true }],
    ["the middle button", { button: 1 }],
  ])("leaves a click with %s to the browser, which opens the link's own address", (_, keys) => {
    // Arrange
    render(<Site />);

    // Act
    const handled = clickLink(navLink("About"), keys);

    // Assert
    expect(handled).toBe(false);
    expect(probe()).toEqual({ path: "/", search: "", hash: "", type: "POP" });
  });

  it("goes to the work section of the home page from another page", () => {
    // Arrange
    render(<Site at="/about/" />);

    // Act
    const handled = clickLink(navLink("Work"));

    // Assert
    expect(handled).toBe(true);
    expect(probe()).toEqual({ path: "/", search: "", hash: "#work", type: "PUSH" });
    expect(Element.prototype.scrollIntoView.mock.instances).toEqual([section("Selected work")]);
  });

  it("puts the focus on the work section when its link is pressed from the keyboard, so the next Tab carries on from there", async () => {
    // Arrange
    const user = userEvent.setup();
    render(<Site />);
    navLink("Work").focus();

    // Act
    await user.keyboard("{Enter}");

    // Assert: not left on the link, which would skip the section
    expect(probe()).toEqual({ path: "/", search: "", hash: "#work", type: "PUSH" });
    expect(section("Selected work")).toHaveFocus();
    expect(section("Selected work")).toHaveAttribute("tabindex", "-1");
  });

  it("adds one step to history, not three, when the work link is pressed three times on the home page", () => {
    // Arrange
    render(<Site />);

    // Act
    clickLink(navLink("Work"));
    const first = probe().type;
    clickLink(navLink("Work"));
    clickLink(navLink("Work"));

    // Assert: the section is shown and focused each time
    expect(first).toBe("PUSH");
    expect(probe()).toEqual({ path: "/", search: "", hash: "#work", type: "REPLACE" });
    expect(Element.prototype.scrollIntoView.mock.instances).toEqual(Array(3).fill(section("Selected work")));
    expect(section("Selected work")).toHaveFocus();
  });

  it("scrolls to the work section on the home page without dropping the filter in the address", () => {
    // Arrange
    render(<Site at="/?filter=agents&all=1" />);

    // Act
    clickLink(navLink("Work"));

    // Assert
    expect(probe()).toEqual({ path: "/", search: "?filter=agents&all=1", hash: "#work", type: "PUSH" });
    expect(Element.prototype.scrollIntoView.mock.instances).toEqual([section("Selected work")]);
  });

  it("leaves the map and the CV to the browser: both are files outside the app", () => {
    // Arrange
    render(<Site />);
    const map = navLink("Map");
    const cv = navLink(inNewTab("CV"));

    // Act
    const handled = [clickLink(map), clickLink(cv)];

    // Assert
    expect(handled).toEqual([false, false]);
    expect(map).not.toHaveAttribute("target");
    expect(cv).toHaveAttribute("target", "_blank");
    expect(relTokens(cv)).toEqual(expect.arrayContaining(["noreferrer", "noopener"]));
    expect(probe().type).toBe("POP");
  });

  it("returns to the top of the home page from the wordmark there, and adds no step to history", () => {
    // Arrange
    render(<Site at="/?filter=agents" />);
    const mark = within(banner()).getByRole("link", { name: "Pravy, home" });

    // Act
    const handled = clickLink(mark);

    // Assert
    expect(handled).toBe(true);
    expect(mark).toHaveAttribute("aria-current", "page");
    expect(probe()).toEqual({ path: "/", search: "?filter=agents", hash: "", type: "POP" });
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0 });
  });

  it("goes home from the wordmark on any other page", () => {
    // Arrange
    render(<Site at="/work/mcp-gateway/" />);
    const mark = within(banner()).getByRole("link", { name: "Pravy, home" });

    // Act
    clickLink(mark);

    // Assert
    expect(probe()).toEqual({ path: "/", search: "", hash: "", type: "PUSH" });
  });

  it.each([
    ["/", { mark: "page", work: null, about: null }],
    ["/about/", { mark: null, work: null, about: "page" }],
    ["/about", { mark: null, work: null, about: "page" }],
    ["/work/mcp-gateway/", { mark: null, work: "true", about: null }],
    ["/lab/", { mark: null, work: null, about: null }],
    ["/nowhere/", { mark: null, work: null, about: null }],
  ])("marks where the reader is at %s", (at, expected) => {
    // Arrange
    render(<Site at={at} />);

    // Act
    const marked = {
      mark: within(banner()).getByRole("link", { name: "Pravy, home" }).getAttribute("aria-current"),
      work: navLink("Work").getAttribute("aria-current"),
      about: navLink("About").getAttribute("aria-current"),
    };

    // Assert
    expect(marked).toEqual(expected);
  });

  it("reaches every control with the Tab key, in the order they are drawn", async () => {
    // Arrange
    const user = userEvent.setup();
    render(<Site />);
    const expected = [
      within(banner()).getByRole("link", { name: "Pravy, home" }),
      navLink("Work"),
      navLink("About"),
      navLink("Map"),
      navLink(inNewTab("CV")),
      within(primary()).getByRole("button"),
      navLink("Email me"),
    ];

    // Act
    const focused = [];
    for (let step = 0; step < expected.length; step += 1) {
      await user.tab();
      focused.push(expected.findIndex((control) => control.matches(":focus")));
    }

    // Assert
    expect(focused).toEqual(expected.map((_, index) => index));
  });
});

describe("The theme switch", () => {
  const themeSwitch = () => within(primary()).getByRole("button");

  it("is an icon alone, named for what pressing it does", () => {
    // Arrange
    render(<Site />);

    // Act
    const control = themeSwitch();
    const icon = iconIn(control);

    // Assert
    expect(control).toHaveAccessibleName("Switch to light theme");
    expect(control).toHaveAttribute("type", "button");
    expect(control).toHaveTextContent("");
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon).toHaveAttribute("data-icon", "sun");
  });

  it("switches to the light theme, remembers it, and then offers the way back", async () => {
    // Arrange
    const user = userEvent.setup();
    render(<Site />);

    // Act
    await user.click(themeSwitch());

    // Assert
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(window.localStorage.getItem(THEME_KEY)).toBe("light");
    expect(themeSwitch()).toHaveAccessibleName("Switch to dark theme");
    expect(iconIn(themeSwitch())).toHaveAttribute("data-icon", "moon");
  });

  it("works from the keyboard, and keeps the focus on the switch", async () => {
    // Arrange
    const user = userEvent.setup();
    render(<Site />);
    themeSwitch().focus();

    // Act
    await user.keyboard("{Enter}");

    // Assert
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(themeSwitch()).toHaveFocus();
  });

  it("starts as the way back to dark for a reader who chose light on an earlier visit", () => {
    // Arrange
    window.localStorage.setItem(THEME_KEY, "light");

    // Act
    render(<Site />);

    // Assert
    expect(themeSwitch()).toHaveAccessibleName("Switch to dark theme");
  });

  it("starts dark for a hostile stored value, and draws none of it", () => {
    // Arrange
    window.localStorage.setItem(THEME_KEY, '"><img src=x onerror=alert(1)>');

    // Act
    render(<Site />);

    // Assert
    expect(themeSwitch()).toHaveAccessibleName("Switch to light theme");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(document.body.innerHTML).not.toMatch(/<img\b/i);
  });

  it("is left out where there is no theme to switch", () => {
    // Arrange
    const ui = (
      <MemoryRouter>
        <ThemeProvider theme={dark}>
          <Navigation />
        </ThemeProvider>
      </MemoryRouter>
    );

    // Act
    render(ui);

    // Assert
    expect(within(primary()).queryByRole("button")).toBeNull();
    expect(navLink("Email me")).toBeInTheDocument();
  });
});

describe("Footer", () => {
  it("is the page's footer: the wordmark over one named nav of the site's links, then the legal line", () => {
    // Arrange
    render(<Site />);

    // Act
    const names = within(footerLinks())
      .getAllByRole("link")
      .map((link) => link.textContent.replace(/\s+/g, " ").trim());

    // Assert
    expect(footer()).toContainElement(footerLinks());
    expect(within(footer()).getByRole("link", { name: "Pravy, back to the top" })).toHaveTextContent("pravy.");
    expect(names).toEqual(["Work", "About", "Contact", "Lab", "Map", `CV${NEW_TAB}`, `GitHub${NEW_TAB}`, `GitLab${NEW_TAB}`]);
    expect(footer()).toHaveTextContent("© 2026 Pravy Chittem");
    expect(footer()).toHaveTextContent("Taipei, Taiwan");
  });

  it("gives every link a real address, written from the server's root or in full", () => {
    // Arrange
    render(<Site at="/work/mcp-gateway/" />);

    // Act
    const hrefs = within(footerLinks()).getAllByRole("link").map(hrefOf);

    // Assert
    expect(hrefs).toEqual([
      SITE("/#work"),
      SITE("/about/"),
      SITE("/#contact"),
      SITE("/lab/"),
      MAP_URL,
      CV_URL,
      GITHUB_URL,
      GITLAB_URL,
    ]);
  });

  it("opens the lab in place, and names it the current page once there", () => {
    // Arrange
    render(<Site />);

    // Act
    const handled = clickLink(footLink("Lab"));

    // Assert
    expect(handled).toBe(true);
    expect(probe()).toEqual({ path: "/lab/", search: "", hash: "", type: "PUSH" });
    expect(footLink("Lab")).toHaveAttribute("aria-current", "page");
    expect(footLink("About")).not.toHaveAttribute("aria-current");
  });

  it("goes to the contact section of the home page from another page", () => {
    // Arrange
    render(<Site at="/about/" />);

    // Act
    clickLink(footLink("Contact"));

    // Assert
    expect(probe()).toEqual({ path: "/", search: "", hash: "#contact", type: "PUSH" });
    expect(Element.prototype.scrollIntoView.mock.instances).toEqual([section("Contact")]);
    expect(section("Contact")).toHaveFocus();
  });

  it("scrolls back to the top from the wordmark on the home page, and adds no step to history", () => {
    // Arrange
    render(<Site at="/?all=1" />);

    // Act
    const handled = clickLink(within(footer()).getByRole("link", { name: "Pravy, back to the top" }));

    // Assert
    expect(handled).toBe(true);
    expect(probe()).toEqual({ path: "/", search: "?all=1", hash: "", type: "POP" });
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0 });
  });

  it("names the wordmark for where it leads on any other page, and goes home", () => {
    // Arrange
    render(<Site at="/about/" />);
    const mark = within(footer()).getByRole("link", { name: "Pravy, home" });

    // Act
    clickLink(mark);

    // Assert
    expect(hrefOf(mark)).toBe(SITE("/"));
    expect(probe()).toEqual({ path: "/", search: "", hash: "", type: "PUSH" });
  });

  it("scrolls to the top of the page the reader is already on, rather than opening it again", () => {
    // Arrange
    render(<Site at="/about/" />);

    // Act
    const handled = clickLink(footLink("About"));

    // Assert
    expect(handled).toBe(true);
    expect(probe()).toEqual({ path: "/about/", search: "", hash: "", type: "POP" });
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0 });
  });

  it("opens the three outside links in a new tab, says so, and gives the new page no way back", () => {
    // Arrange
    render(<Site />);

    // Act
    const outside = ["CV", "GitHub", "GitLab"].map((name) => footLink(inNewTab(name)));

    // Assert
    outside.forEach((link) => {
      expect(link).toHaveAttribute("target", "_blank");
      expect(relTokens(link)).toEqual(expect.arrayContaining(["noreferrer", "noopener"]));
    });
    expect(footLink("Map")).not.toHaveAttribute("target");
  });
});

describe("The chrome's words and addresses", () => {
  it("links nowhere but the site's own pages, the owner's address and the two public profiles", () => {
    // Arrange
    render(<Site />);
    const allowed = [/^\/logicloomer-website\/[^/]/, /^\/logicloomer-website\/$/, /^mailto:/, /^https:\/\/(github|gitlab)\.com\/impravin22$/];

    // Act
    const hrefs = screen.getAllByRole("link").map(hrefOf);
    const strays = hrefs.filter((href) => !allowed.some((pattern) => pattern.test(href)));

    // Assert
    expect(hrefs.length).toBeGreaterThan(12);
    expect(strays).toEqual([]);
  });

  it("uses no dash, middle dot or arrow in anything it says", () => {
    // Arrange
    render(<Site />);
    const banned = [0x2014, 0x2013, 0x00b7, 0x2192, 0x2190, 0x2197, 0x203a].map((code) => String.fromCharCode(code));

    // Act
    const said = [banner(), footer()].map((part) => part.textContent).join(" ");
    const labels = [...document.body.innerHTML.matchAll(/\saria-label="([^"]*)"/g)].map((match) => match[1]).join(" ");
    const found = banned.filter((mark) => `${said} ${labels}`.includes(mark));

    // Assert
    expect(found).toEqual([]);
  });
});
