import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { BrowserRouter, MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import App from "./App";
import { BASENAME } from "./navigation/routes";

// The app's routes, drawn inside the layout: which page each address shows,
// what the reader gets while a page is still loading, where the focus goes
// when a page is arrived at, and where it returns to on the way back.
//
// The pages belong to other modules, so each is replaced here by a stand-in
// that keeps the one promise the shell relies on: a page draws its own
// `main#main`, with a heading that can take focus.

// A function declaration, so it exists when the mocks below are set up,
// which is before the rest of this file runs.
function mockPage(name, extras) {
  const { createElement } = jest.requireActual("react");
  return {
    __esModule: true,
    default: () => createElement("main", { id: "main" }, createElement("h1", { tabIndex: -1 }, name), extras ? createElement(extras) : null),
  };
}

jest.mock("./pages/Home", () => {
  const { createElement } = jest.requireActual("react");
  const { useSiteNavigation } = jest.requireActual("./navigation/viewTransition");
  const Extras = () => {
    const { open } = useSiteNavigation();
    return createElement(
      "section",
      { id: "work", "aria-label": "Selected work" },
      createElement(
        "button",
        { type: "button", id: "card-mcp-gateway", onClick: () => open("/work/mcp-gateway/", { morph: true, focusId: "card-mcp-gateway" }) },
        "Open the gateway"
      )
    );
  };
  return mockPage("Home stand-in", Extras);
});

jest.mock("./pages/CaseStudy", () => {
  const { createElement } = jest.requireActual("react");
  const { useParams } = jest.requireActual("react-router-dom");
  const { useSiteNavigation } = jest.requireActual("./navigation/viewTransition");
  const CaseStudy = () => {
    const { slug } = useParams();
    const { open } = useSiteNavigation();
    return createElement(
      "main",
      { id: "main" },
      createElement("h1", { tabIndex: -1 }, `Case stand-in: ${slug}`),
      createElement("button", { type: "button", onClick: () => open("/work/ai-sales/") }, "Next project")
    );
  };
  return { __esModule: true, default: CaseStudy };
});

jest.mock("./pages/About", () => mockPage("About stand-in"));
jest.mock("./pages/Lab", () => mockPage("Lab stand-in"));
jest.mock("./pages/NotFound", () => mockPage("Not found stand-in"));

const LOADING = "Loading the page.";

// The browser's own Back, from outside the app.
const History = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <button type="button" data-at={pathname} onClick={() => navigate(-1)}>
      Test: browser back
    </button>
  );
};

const Site = ({ at = "/" }) => (
  <MemoryRouter initialEntries={[at]}>
    <App />
    <History />
  </MemoryRouter>
);

const heading = () => screen.getByRole("heading", { level: 1 });
const at = () => screen.getByRole("button", { name: "Test: browser back" }).dataset.at;
const navLink = (name) => within(screen.getByRole("navigation", { name: "Primary" })).getByRole("link", { name });
const footLink = (name) => within(screen.getByRole("navigation", { name: "Footer" })).getByRole("link", { name });
const setScrollY = (value) => Object.defineProperty(window, "scrollY", { configurable: true, writable: true, value });

const realScrollTo = window.scrollTo;
const realScrollIntoView = Element.prototype.scrollIntoView;

beforeEach(() => {
  window.localStorage.clear();
  window.scrollTo = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
  setScrollY(0);
  delete document.startViewTransition;
});

afterEach(() => {
  window.scrollTo = realScrollTo;
  Element.prototype.scrollIntoView = realScrollIntoView;
  delete document.startViewTransition;
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("style");
});

describe("Routes", () => {
  it.each([
    ["/", "Home stand-in"],
    ["/work/mcp-gateway/", "Case stand-in: mcp-gateway"],
    ["/work/mcp-gateway", "Case stand-in: mcp-gateway"],
    ["/work/not-a-project/", "Case stand-in: not-a-project"],
    ["/about/", "About stand-in"],
    ["/about", "About stand-in"],
  ])("shows at %s the page that belongs there", (address, name) => {
    // Arrange
    const ui = <Site at={address} />;

    // Act
    render(ui);

    // Assert
    expect(heading()).toHaveAccessibleName(name);
  });

  it.each([["/nowhere/"], ["/work/"], ["/work/mcp-gateway/extra/"], ["/about/more/"], ["/index.html"], ["/404.html"]])(
    "shows the not-found page at %s, an address no page has",
    (address) => {
      // Arrange
      const ui = <Site at={address} />;

      // Act
      render(ui);

      // Assert
      expect(heading()).toHaveAccessibleName("Not found stand-in");
    }
  );

  it("hands a hostile slug to the case page as text, and draws nothing from it", () => {
    // Arrange
    const hostile = '<img src=x onerror="alert(1)">';

    // Act
    render(<Site at={`/work/${encodeURIComponent(hostile)}/`} />);

    // Assert
    expect(heading()).toHaveTextContent(`Case stand-in: ${hostile}`);
    expect(document.body.innerHTML).not.toMatch(/<img\b/i);
  });

  it("draws every page inside the layout, with one main: the page's own", () => {
    // Arrange
    render(<Site at="/about/" />);

    // Act
    const mains = screen.getAllByRole("main");

    // Assert
    expect(mains).toHaveLength(1);
    expect(mains[0]).toHaveAttribute("id", "main");
    expect(screen.getByRole("link", { name: "Skip to content" })).toBeInTheDocument();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("serves the same pages under the folder the site is published in", () => {
    // Arrange
    window.history.pushState({}, "", `${BASENAME}/work/mcp-gateway/`);

    // Act
    render(
      <BrowserRouter basename={BASENAME}>
        <App />
      </BrowserRouter>
    );

    // Assert
    expect(heading()).toHaveAccessibleName("Case stand-in: mcp-gateway");
    window.history.pushState({}, "", "/");
  });
});

describe("The lab, which loads on demand", () => {
  it("holds the page's place with blocks, and says in words that it is loading", async () => {
    // Arrange
    render(<Site at="/lab/" />);

    // Act
    const main = screen.getByRole("main");
    const status = within(main).getByRole("status");

    // Assert
    expect(main).toHaveAttribute("id", "main");
    expect(main).toHaveAttribute("aria-busy", "true");
    expect(status).toHaveTextContent(LOADING);
    expect(main).toHaveTextContent(/^Loading the page\.$/);
    expect(main.innerHTML).toContain('aria-hidden="true"');
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 1, name: "Lab stand-in" })).toBeInTheDocument();
  });

  it("replaces the blocks with the page once it has loaded", async () => {
    // Arrange
    render(<Site at="/lab/" />);

    // Act
    await screen.findByRole("heading", { level: 1, name: "Lab stand-in" });

    // Assert
    expect(screen.queryByText(LOADING)).toBeNull();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("main")).not.toHaveAttribute("aria-busy");
  });
});

describe("Arriving at a page", () => {
  it("leaves the focus alone when the site first loads", () => {
    // Arrange
    const ui = <Site at="/about/" />;

    // Act
    render(ui);

    // Assert
    expect(document.body).toHaveFocus();
  });

  it("moves the focus to the new page's heading when a link opens it", () => {
    // Arrange
    render(<Site />);

    // Act
    fireEvent.click(navLink("About"));

    // Assert
    expect(at()).toBe("/about/");
    expect(heading()).toHaveAccessibleName("About stand-in");
    expect(heading()).toHaveFocus();
  });

  it("moves the focus to the next project's heading when one case page opens another", () => {
    // Arrange
    render(<Site at="/work/mcp-gateway/" />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Next project" }));

    // Assert
    expect(heading()).toHaveAccessibleName("Case stand-in: ai-sales");
    expect(heading()).toHaveFocus();
  });

  it("moves the focus to the lab's heading once the lab has loaded", async () => {
    // Arrange
    render(<Site />);

    // Act
    fireEvent.click(footLink("Lab"));
    const loaded = await screen.findByRole("heading", { level: 1, name: "Lab stand-in" });

    // Assert
    expect(loaded).toHaveFocus();
  });

  it("leaves the focus where it is when the link names a section, which is scrolled to", () => {
    // Arrange
    render(<Site at="/about/" />);
    navLink("Work").focus();

    // Act
    fireEvent.click(navLink("Work"));

    // Assert
    expect(at()).toBe("/");
    expect(heading()).not.toHaveFocus();
    expect(Element.prototype.scrollIntoView.mock.instances).toEqual([screen.getByRole("region", { name: "Selected work" })]);
  });
});

describe("Coming back", () => {
  it("puts the reader back on the card they opened, where they had scrolled to", () => {
    // Arrange
    render(<Site />);
    setScrollY(1840);
    fireEvent.click(screen.getByRole("button", { name: "Open the gateway" }));
    const opened = heading().textContent;
    window.scrollTo.mockClear();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Test: browser back" }));

    // Assert
    expect(opened).toBe("Case stand-in: mcp-gateway");
    expect(heading()).toHaveAccessibleName("Home stand-in");
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 1840, left: 0, behavior: "instant" });
    expect(screen.getByRole("button", { name: "Open the gateway" })).toHaveFocus();
  });

  it("does not pull the focus to the heading on the way back", () => {
    // Arrange
    render(<Site />);
    fireEvent.click(navLink("About"));

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Test: browser back" }));

    // Assert
    expect(heading()).toHaveAccessibleName("Home stand-in");
    expect(heading()).not.toHaveFocus();
  });
});
