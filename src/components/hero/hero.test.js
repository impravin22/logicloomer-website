import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { ThemeProvider } from "styled-components";
import { THEMES } from "../Themes";
import Hero from "../Hero";
import { MotionProvider } from "../motion";
import { NEWEST, bySlug } from "../projects/projects";
import { PLATES } from "../plates/specs";
import { EMAIL } from "../site";
import { BASENAME, workPath } from "../../navigation/routes";
import { childrenOf, elementsIn, focused } from "../../domTestKit";

// The first screen: the page's one heading, one sentence, two actions, the
// control that stops the moving background, and the newest system as a card
// that opens its page.

const SENTENCE = "I build production AI end to end.";
const LEAD = "Model selection, orchestration, security, and the UI it all lands in.";
const MAX_TABS = 20;
const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";
const ORIGINAL_MATCH_MEDIA = window.matchMedia;
const MODES = ["dark", "light"];

const Probe = () => <span data-testid="address" data-path={useLocation().pathname} />;

const inPage = (ui, mode = "dark") => (
  <MemoryRouter>
    <ThemeProvider theme={THEMES[mode]}>
      {ui}
      <Probe />
    </ThemeProvider>
  </MemoryRouter>
);
const draw = (ui, mode) => render(inPage(ui, mode));
const drawWithMotion = (ui) => render(inPage(<MotionProvider>{ui}</MotionProvider>));

const newest = bySlug(NEWEST);
const newestFigure = () => screen.getByRole("figure", { name: "The newest system" });
const motionControl = () => screen.queryByRole("button", { name: /background motion$/ });
// Whether one element comes before another in the page.
const isBefore = (first, second) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

// Answers the reduced-motion question as a reader's system would.
const askForLessMotion = () => {
  window.matchMedia = (query) => ({ ...ORIGINAL_MATCH_MEDIA(query), matches: query === REDUCE_QUERY });
};

// Moves focus with the Tab key, as a keyboard reader would, until it lands.
const tabTo = async (user, target) => {
  for (let step = 0; step < MAX_TABS && !target.matches(":focus"); step += 1) {
    await user.tab();
  }
};

afterEach(() => {
  window.matchMedia = ORIGINAL_MATCH_MEDIA;
});

describe("Hero heading", () => {
  it("holds the page's one h1, and its words are the sentence", () => {
    // Arrange
    const ui = <Hero />;

    // Act
    draw(ui);
    const headings = screen.getAllByRole("heading", { level: 1 });

    // Assert
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveAccessibleName(SENTENCE);
  });

  it("can hold focus without being a tab stop, for a reader who arrives from another page", async () => {
    // Arrange
    const user = userEvent.setup();
    draw(<Hero />);
    const heading = screen.getByRole("heading", { level: 1 });

    // Act
    heading.focus();
    const heldFocus = focused() === heading;
    heading.blur();
    await user.tab();

    // Assert
    expect(heading).toHaveAttribute("tabindex", "-1");
    expect(heldFocus).toBe(true);
    expect(heading).not.toHaveFocus();
    expect(screen.getByRole("link", { name: "See the work" })).toHaveFocus();
  });

  it("says production AI exactly once", () => {
    // Arrange
    const ui = <Hero />;

    // Act
    draw(ui);

    // Assert
    expect(screen.getAllByText(/production AI/i)).toHaveLength(1);
  });

  it("follows the heading with one sentence", () => {
    // Arrange
    const ui = <Hero />;

    // Act
    draw(ui);

    // Assert
    expect(screen.getByText(LEAD).tagName).toBe("P");
  });
});

describe("Hero actions", () => {
  it("offers See the work, a link to the selected work on this page", () => {
    // Arrange
    draw(<Hero />);

    // Act
    const work = screen.getByRole("link", { name: "See the work" });

    // Assert
    expect(work).toHaveAttribute("href", "#work");
    expect(work).not.toHaveAttribute("target");
  });

  it("offers Email me, a mailto link whose words are not the address", () => {
    // Arrange
    draw(<Hero />);

    // Act
    const email = screen.getByRole("link", { name: "Email me" });

    // Assert
    expect(email).toHaveAttribute("href", `mailto:${EMAIL}`);
    expect(email.textContent).toBe("Email me");
    expect(email).not.toHaveAttribute("target");
  });

  it("puts the two actions first in the tab order, See the work before Email me", async () => {
    // Arrange
    const user = userEvent.setup();
    draw(<Hero />);

    // Act
    await user.tab();
    const first = focused();
    await user.tab();
    const second = focused();

    // Assert
    expect(first).toBe(screen.getByRole("link", { name: "See the work" }));
    expect(second).toBe(screen.getByRole("link", { name: "Email me" }));
  });
});

describe("What the first screen holds", () => {
  it("sets the heading, the sentence and the first action in that order, ahead of the card", () => {
    // Arrange
    draw(<Hero />);

    // Act
    const heading = screen.getByRole("heading", { level: 1 });
    const lead = screen.getByText(LEAD);
    const action = screen.getByRole("link", { name: "See the work" });

    // Assert: the words come first, so they are at the top on a phone too
    expect(isBefore(heading, lead)).toBe(true);
    expect(isBefore(lead, action)).toBe(true);
    expect(isBefore(action, newestFigure())).toBe(true);
  });

  it("is one header with the id the site's way back to the top points at", () => {
    // Arrange
    draw(<Hero />);

    // Act
    const [header] = elementsIn(document.body, "header");

    // Assert
    expect(header).toHaveAttribute("id", "top");
    expect(header).toContainElement(screen.getByRole("heading", { level: 1 }));
    expect(header).toContainElement(screen.getByRole("link", { name: "See the work" }));
    expect(header).toContainElement(newestFigure());
  });

  it("keeps the threads behind the words, out of a screen reader's way", () => {
    // Arrange
    draw(<Hero />);
    const [header] = elementsIn(document.body, "header");

    // Act
    const backdrop = childrenOf(header).find((part) => part.getAttribute("aria-hidden") === "true");

    // Assert
    expect(backdrop).toBeInTheDocument();
    expect(within(backdrop).queryByRole("link")).not.toBeInTheDocument();
    expect(backdrop).not.toContainElement(screen.getByRole("heading", { level: 1 }));
  });

  it.each(MODES)("draws the same first screen in the %s theme", (mode) => {
    // Arrange
    const ui = <Hero />;

    // Act
    draw(ui, mode);

    // Assert
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName(SENTENCE);
    expect(screen.getByRole("link", { name: "See the work" })).toBeInTheDocument();
    expect(within(newestFigure()).getByRole("link", { name: newest.title })).toBeInTheDocument();
  });
});

describe("The newest system", () => {
  it("is the project the data names as newest, as a card with one link to its page", () => {
    // Arrange
    draw(<Hero />);

    // Act
    const links = within(newestFigure()).getAllByRole("link");

    // Assert
    expect(newest).not.toBeNull();
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName(newest.title);
    expect(links[0]).toHaveAttribute("href", `${BASENAME}${workPath(NEWEST)}`);
    expect(links[0]).toHaveAttribute("id", `card-hero-${NEWEST}`);
  });

  it("titles the card with a level-two heading, straight under the page's h1", () => {
    // Arrange
    draw(<Hero />);

    // Act
    const title = within(newestFigure()).getByRole("heading", { level: 2, name: newest.title });

    // Assert
    expect(title).toBeInTheDocument();
    expect(screen.getAllByRole("heading").map((heading) => heading.tagName)).toEqual(["H1", "H2"]);
  });

  it("shows the system's chart, its use case and its figure", () => {
    // Arrange
    draw(<Hero />);

    // Act
    const card = within(newestFigure());

    // Assert
    expect(card.getByRole("img", { name: PLATES[newest.plate].label })).toBeInTheDocument();
    expect(card.getByText(newest.useCase)).toBeInTheDocument();
    expect(card.getByText(newest.figure)).toBeInTheDocument();
  });

  it("opens the system's page when the card is followed", () => {
    // Arrange
    const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(() => {});
    draw(<Hero />);

    // Act
    fireEvent.click(within(newestFigure()).getByRole("link"));

    // Assert
    expect(screen.getByTestId("address").dataset.path).toBe(workPath(NEWEST));
    scrollTo.mockRestore();
  });

  it("draws the card of whichever system it is given", () => {
    // Arrange
    const other = bySlug("mcp-gateway");

    // Act
    draw(<Hero newest={other} />);

    // Assert
    expect(within(newestFigure()).getByRole("link", { name: other.title })).toHaveAttribute("id", "card-hero-mcp-gateway");
  });

  it("leaves the card out, and keeps the heading and the actions, when there is no newest system", () => {
    // Arrange
    const ui = <Hero newest={null} />;

    // Act
    draw(ui);

    // Assert
    expect(screen.getByRole("heading", { level: 1 })).toHaveAccessibleName(SENTENCE);
    expect(screen.getByRole("link", { name: "See the work" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Email me" })).toBeInTheDocument();
    expect(screen.queryByRole("figure")).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});

describe("Background motion control", () => {
  it("pauses and plays the background from one button, named for what it will do", async () => {
    // Arrange
    const user = userEvent.setup();
    drawWithMotion(<Hero />);

    // Act and Assert: moving at first, so the button offers to pause
    expect(motionControl()).toHaveAccessibleName("Pause background motion");

    await user.click(motionControl());
    expect(motionControl()).toHaveAccessibleName("Play background motion");

    await user.click(motionControl());
    expect(motionControl()).toHaveAccessibleName("Pause background motion");
  });

  it("is reached and worked with the keyboard", async () => {
    // Arrange
    const user = userEvent.setup();
    drawWithMotion(<Hero />);

    // Act
    await tabTo(user, motionControl());
    await user.keyboard("{Enter}");

    // Assert
    expect(motionControl()).toHaveFocus();
    expect(motionControl()).toHaveAccessibleName("Play background motion");
  });

  it("is left out for a reader who asked their system for less motion, since nothing moves", () => {
    // Arrange
    askForLessMotion();

    // Act
    drawWithMotion(<Hero />);

    // Assert
    expect(motionControl()).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  });

  it("is left out when the hero is drawn outside a motion provider, where there is nothing to flip", () => {
    // Arrange
    const ui = <Hero />;

    // Act
    draw(ui);

    // Assert
    expect(motionControl()).not.toBeInTheDocument();
  });
});
