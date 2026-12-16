import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { useTheme } from "styled-components";
import Main, { PageDown } from "./Main";
import ErrorBoundary from "./ErrorBoundary";
import { useMotion } from "./motion";
import { CV_URL, EMAIL } from "./site";
import { SITE_TITLE, pageTitle } from "../navigation/routes";
import { THEME_KEY, dark, light } from "./Themes";

// The layout every page is drawn in: the theme, the skip link, the nav, the
// page itself and the footer, all behind one boundary. If any part throws
// while it is drawn, the reader gets a written message and the ways to reach
// the owner, never a blank screen; moving to another page tries again.

const PAGE_DOWN = "This page could not be shown.";
const PAGE_ERROR = 'A page failed on purpose in this test. <img src=x onerror="alert(1)">';
const SKIP = "Skip to content";
const relTokens = (link) => (link.getAttribute("rel") ?? "").split(/\s+/);

// A page as the layout is handed one: its own main, and nothing around it.
const Page = ({ name = "A page" }) => {
  const theme = useTheme();
  const { toggle } = useMotion();
  return (
    <main id="main">
      <h1 tabIndex={-1}>{name}</h1>
      <output data-testid="page" data-paper={theme.paper} data-mode={theme.mode} data-motion={String(toggle !== null)} />
    </main>
  );
};

const Broken = () => {
  throw new Error(PAGE_ERROR);
};

// A way to move that sits outside the layout, as the browser's Back does.
const Elsewhere = () => {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate("/")}>
      Test: go home
    </button>
  );
};

const Site = ({ at = "/", children }) => (
  <MemoryRouter initialEntries={[at]}>
    <Main>
      {children || (
        <Routes>
          <Route path="/" element={<Page name="Home page" />} />
          <Route path="/about/" element={<Page name="About page" />} />
          <Route path="/broken/" element={<Broken />} />
        </Routes>
      )}
    </Main>
    <Elsewhere />
  </MemoryRouter>
);

const page = () => screen.getByTestId("page").dataset;
const logged = (spy) => spy.mock.calls.filter(([first]) => first === "A section failed to render");

const realScrollTo = window.scrollTo;

beforeEach(() => {
  window.localStorage.clear();
  window.scrollTo = jest.fn();
});

afterEach(() => {
  window.scrollTo = realScrollTo;
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("style");
});

describe("Main", () => {
  it("draws the skip link, the nav, the page it is given and the footer, in that order", () => {
    // Arrange
    render(<Site />);

    // Act
    const parts = [
      screen.getByRole("link", { name: SKIP }),
      screen.getByRole("banner"),
      screen.getByRole("main"),
      screen.getByRole("contentinfo"),
    ];
    const inOrder = parts.slice(1).every((part, index) => parts[index].compareDocumentPosition(part) & Node.DOCUMENT_POSITION_FOLLOWING);

    // Assert
    expect(inOrder).toBe(true);
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Footer" })).toBeInTheDocument();
    expect(screen.queryByText(PAGE_DOWN)).not.toBeInTheDocument();
  });

  it("adds no main and no heading of its own: the page's are the only ones", () => {
    // Arrange
    render(<Site at="/about/" />);

    // Act
    const mains = screen.getAllByRole("main");
    const headings = screen.getAllByRole("heading");

    // Assert
    expect(mains).toHaveLength(1);
    expect(mains[0]).toHaveAttribute("id", "main");
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveAccessibleName("About page");
  });

  it("hands the page the dark theme by default, and one answer for background motion", () => {
    // Arrange
    render(<Site />);

    // Act
    const given = page();

    // Assert
    expect(given.mode).toBe("dark");
    expect(given.paper).toBe(dark.paper);
    expect(given.motion).toBe("true");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });

  it("re-themes the page when the nav's switch is pressed, and remembers the choice", async () => {
    // Arrange
    const user = userEvent.setup();
    render(<Site />);

    // Act
    await user.click(screen.getByRole("button", { name: "Switch to light theme" }));

    // Assert
    expect(page().paper).toBe(light.paper);
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(window.localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("starts in the light theme for a reader who chose it on an earlier visit", () => {
    // Arrange
    window.localStorage.setItem(THEME_KEY, "light");

    // Act
    render(<Site />);

    // Assert
    expect(page().paper).toBe(light.paper);
    expect(screen.getByRole("button", { name: "Switch to dark theme" })).toBeInTheDocument();
  });
});

describe("The skip link", () => {
  it("is the first thing the Tab key reaches, and names the page's main as where it goes", async () => {
    // Arrange
    const user = userEvent.setup();
    render(<Site />);

    // Act
    await user.tab();

    // Assert
    expect(screen.getByRole("link", { name: SKIP })).toHaveFocus();
    expect(screen.getByRole("link", { name: SKIP })).toHaveAttribute("href", "#main");
  });

  it("moves the reader past the nav, onto the page's heading", async () => {
    // Arrange
    const user = userEvent.setup();
    render(<Site at="/about/" />);

    // Act
    await user.tab();
    await user.keyboard("{Enter}");

    // Assert
    expect(screen.getByRole("heading", { level: 1, name: "About page" })).toHaveFocus();
  });

  it("leaves the jump to the browser when the page has no heading that can take focus", () => {
    // Arrange
    render(
      <Site>
        <main id="main">
          <h1>A heading that cannot take focus</h1>
        </main>
      </Site>
    );
    const seen = { handled: null };
    const watch = (event) => {
      seen.handled = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener("click", watch);

    // Act
    fireEvent.click(screen.getByRole("link", { name: SKIP }));
    document.removeEventListener("click", watch);

    // Assert
    expect(seen.handled).toBe(false);
  });
});

describe("The skip link, pressed in a way meant for the browser", () => {
  // Clicks the skip link and says whether the layout left the click to the browser.
  const leftToTheBrowser = (init) => {
    const seen = { handled: null };
    const watch = (event) => {
      seen.handled = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener("click", watch);
    fireEvent.click(screen.getByRole("link", { name: SKIP }), init);
    document.removeEventListener("click", watch);
    return seen.handled === false;
  };

  it.each([
    ["with the command key", { metaKey: true }],
    ["with the control key", { ctrlKey: true }],
    ["with the shift key", { shiftKey: true }],
    ["with the option key", { altKey: true }],
    ["of the middle button", { button: 1 }],
  ])("leaves a click %s to the browser, and moves no focus", (what, init) => {
    // Arrange
    render(<Site at="/about/" />);
    const link = screen.getByRole("link", { name: SKIP });
    link.focus();

    // Act
    const left = leftToTheBrowser(init);

    // Assert
    expect(left).toBe(true);
    expect(link).toHaveFocus();
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveFocus();
  });

  it("handles a plain click itself, and moves the focus to the heading", () => {
    // Arrange
    render(<Site at="/about/" />);

    // Act
    const left = leftToTheBrowser({});

    // Assert
    expect(left).toBe(false);
    expect(screen.getByRole("heading", { level: 1, name: "About page" })).toHaveFocus();
  });
});

describe("When a page throws while it is drawn", () => {
  let consoleError;

  beforeEach(() => {
    // The boundary logs the error for the developer; React logs it too.
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it("says so in words, under the page's one heading, and never shows the error", () => {
    // Arrange
    const ui = <Site at="/broken/" />;

    // Act
    render(ui);

    // Assert
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName(PAGE_DOWN);
    expect(screen.getByRole("main")).toHaveTextContent("Reload it to try again.");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
    expect(document.body).not.toHaveTextContent("failed on purpose");
    expect(document.body.innerHTML).not.toMatch(/<img\b/i);
    expect(consoleError).toHaveBeenCalledWith("A section failed to render", expect.any(Error), expect.anything());
  });

  it("puts the reader on the message, so a screen reader says it", () => {
    // Arrange
    const ui = <Site at="/broken/" />;

    // Act
    render(ui);

    // Assert
    expect(screen.getByRole("heading", { level: 1, name: PAGE_DOWN })).toHaveFocus();
  });

  it("names the tab after the message, in the heading's own words without its full stop", () => {
    // Arrange
    document.title = pageTitle("A page that was drawn before");

    // Act
    render(<Site at="/broken/" />);

    // Assert: not left with the name of the page drawn before
    expect(document.title).toBe("This page could not be shown | Pravy");
    expect(document.title).toBe(pageTitle(PAGE_DOWN.replace(/\.$/, "")));
    expect(document.title).not.toBe(SITE_TITLE);
  });

  it("still gives the ways to reach the owner: the address, the CV, and a button for each next step", () => {
    // Arrange
    render(<Site at="/broken/" />);
    const main = within(screen.getByRole("main"));

    // Act
    const mail = main.getByRole("link", { name: EMAIL });
    const cv = main.getByRole("link", { name: /^read the CV\s?, opens in a new tab$/ });
    const write = main.getByRole("link", { name: "Email me" });

    // Assert
    expect(mail).toHaveAttribute("href", `mailto:${EMAIL}`);
    expect(write).toHaveAttribute("href", `mailto:${EMAIL}`);
    expect(cv).toHaveAttribute("href", CV_URL);
    expect(cv.getAttribute("href")).toBe("/logicloomer-website/Pravy_CV.pdf");
    expect(cv).toHaveAttribute("target", "_blank");
    expect(relTokens(cv)).toEqual(expect.arrayContaining(["noreferrer", "noopener"]));
    expect(main.getByRole("button", { name: "Reload the page" })).toHaveAttribute("type", "button");
  });

  it("leaves nothing of the failed page on screen", () => {
    // Arrange
    render(<Site at="/broken/" />);

    // Act
    const chrome = [screen.queryByRole("navigation"), screen.queryByRole("banner"), screen.queryByRole("contentinfo")];

    // Assert
    expect(chrome).toEqual([null, null, null]);
    expect(screen.queryByRole("link", { name: SKIP })).toBeNull();
    expect(screen.getAllByRole("main")).toHaveLength(1);
  });

  it("keeps the theme the reader chose on the message", () => {
    // Arrange
    window.localStorage.setItem(THEME_KEY, "light");

    // Act
    render(<Site at="/broken/" />);

    // Assert
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName(PAGE_DOWN);
  });

  it("draws the page again when the reader moves to another address", async () => {
    // Arrange
    const user = userEvent.setup();
    render(<Site at="/broken/" />);

    // Act
    await user.click(screen.getByRole("button", { name: "Test: go home" }));

    // Assert
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName("Home page");
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();
    expect(screen.queryByText(PAGE_DOWN)).not.toBeInTheDocument();
  });

  it("tries a failing page once, not twice", () => {
    // Arrange
    const ui = <Site at="/broken/" />;

    // Act
    render(ui);

    // Assert
    expect(logged(consoleError)).toHaveLength(1);
  });
});

describe("PageDown", () => {
  it("runs the retry it is given when the reader presses Reload the page", async () => {
    // Arrange
    const user = userEvent.setup();
    const onRetry = jest.fn();
    render(
      <MemoryRouter>
        <Main>
          <PageDown onRetry={onRetry} />
        </Main>
      </MemoryRouter>
    );

    // Act
    await user.click(screen.getByRole("button", { name: "Reload the page" }));

    // Assert
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("ErrorBoundary", () => {
  let consoleError;
  const Fallback = () => <p>Something written in its place.</p>;
  const Section = ({ fail }) => {
    if (fail) throw new Error(PAGE_ERROR);
    return <p>The section.</p>;
  };

  beforeEach(() => {
    consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it("draws its children when nothing fails", () => {
    // Arrange
    const ui = (
      <ErrorBoundary fallback={<Fallback />}>
        <Section fail={false} />
      </ErrorBoundary>
    );

    // Act
    render(ui);

    // Assert
    expect(screen.getByText("The section.")).toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("draws the fallback in place of a child that throws, and logs the error", () => {
    // Arrange
    const ui = (
      <ErrorBoundary fallback={<Fallback />}>
        <Section fail />
      </ErrorBoundary>
    );

    // Act
    render(ui);

    // Assert
    expect(screen.getByText("Something written in its place.")).toBeInTheDocument();
    expect(logged(consoleError)).toHaveLength(1);
  });

  it("stays on the fallback when it is drawn again with no reset key, as a section's boundary is", () => {
    // Arrange
    const { rerender } = render(
      <ErrorBoundary fallback={<Fallback />}>
        <Section fail />
      </ErrorBoundary>
    );

    // Act
    rerender(
      <ErrorBoundary fallback={<Fallback />}>
        <Section fail={false} />
      </ErrorBoundary>
    );

    // Assert
    expect(screen.getByText("Something written in its place.")).toBeInTheDocument();
  });

  it("stays on the fallback while the reset key is the same", () => {
    // Arrange
    const { rerender } = render(
      <ErrorBoundary fallback={<Fallback />} resetKey="/about/">
        <Section fail />
      </ErrorBoundary>
    );

    // Act
    rerender(
      <ErrorBoundary fallback={<Fallback />} resetKey="/about/">
        <Section fail={false} />
      </ErrorBoundary>
    );

    // Assert
    expect(screen.getByText("Something written in its place.")).toBeInTheDocument();
  });

  it("tries its children again when the reset key changes", () => {
    // Arrange
    const { rerender } = render(
      <ErrorBoundary fallback={<Fallback />} resetKey="/about/">
        <Section fail />
      </ErrorBoundary>
    );

    // Act
    rerender(
      <ErrorBoundary fallback={<Fallback />} resetKey="/">
        <Section fail={false} />
      </ErrorBoundary>
    );

    // Assert
    expect(screen.getByText("The section.")).toBeInTheDocument();
    expect(screen.queryByText("Something written in its place.")).toBeNull();
  });

  it("falls back again, once, when the children it tries again still throw", () => {
    // Arrange
    const { rerender } = render(
      <ErrorBoundary fallback={<Fallback />} resetKey="/about/">
        <Section fail />
      </ErrorBoundary>
    );

    // Act
    rerender(
      <ErrorBoundary fallback={<Fallback />} resetKey="/lab/">
        <Section fail />
      </ErrorBoundary>
    );

    // Assert
    expect(screen.getByText("Something written in its place.")).toBeInTheDocument();
    expect(logged(consoleError)).toHaveLength(2);
  });
});
