import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { focused } from "../domTestKit";
import { Arrival, Page } from "./Arrival";

// Arriving at a page: when a link opened the page, the focus goes to the part
// of it the link names, or to the page's heading when it names none; it is
// left alone every other time. The pages here are stand-ins that keep the one
// promise the arrival relies on: one main with the id "main", and in it the
// page's heading, which can take focus.

const HOME = "/";
const ABOUT = "/about/";
const PART_OF_ABOUT = "/about/#roles";
const MISSING_PART_OF_ABOUT = "/about/#nowhere";
const BARE = "/bare/";
const FIRST_PROJECT = "/work/first/";
const SECOND_PROJECT = "/work/second/";

// The ways a test moves about: by a link, back through history, and by a
// write to the entry in hand, as the site makes just before a page is left.
const Ways = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const link = (name, to) => (
    <button type="button" onClick={() => navigate(to)}>
      {name}
    </button>
  );
  return (
    <>
      {link("Open about", ABOUT)}
      {link("Open a part of about", PART_OF_ABOUT)}
      {link("Open a part about does not have", MISSING_PART_OF_ABOUT)}
      {link("Open the page with no heading", BARE)}
      {link("Open the first project", FIRST_PROJECT)}
      {link("Open the second project", SECOND_PROJECT)}
      <button type="button" onClick={() => navigate(-1)}>
        Browser back
      </button>
      <button type="button" onClick={() => navigate(location, { replace: true, state: { noted: true } })}>
        Write on this entry
      </button>
    </>
  );
};

const Stand = ({ name }) => (
  <main id="main">
    <h1 tabIndex={-1}>{name}</h1>
    <section id="roles" aria-label="Roles">
      Roles
    </section>
    <Ways />
  </main>
);

const Project = () => <Stand name={`Project: ${useParams().slug}`} />;

// A page that broke the promise: a main with no heading in it.
const Bare = () => (
  <main id="main">
    <p>No heading here.</p>
    <Ways />
  </main>
);

const paged = (page) => <Page>{page}</Page>;

const Site = ({ entries = [HOME] }) => (
  <MemoryRouter initialEntries={entries}>
    <Routes>
      <Route path={HOME} element={paged(<Stand name="Home page" />)} />
      <Route path={ABOUT} element={paged(<Stand name="About page" />)} />
      <Route path="/work/:slug/" element={paged(<Project />)} />
      <Route path={BARE} element={paged(<Bare />)} />
    </Routes>
  </MemoryRouter>
);

const heading = () => screen.getByRole("heading", { level: 1 });
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));

describe("Page, and the arrival that follows it", () => {
  it("moves the focus to the new page's heading when a link opens it", () => {
    // Arrange
    render(<Site />);

    // Act
    press("Open about");

    // Assert
    expect(heading()).toHaveTextContent("About page");
    expect(heading()).toHaveFocus();
  });

  it("asks the browser not to scroll to the heading: where the page is shown from is not its to decide", () => {
    // Arrange
    render(<Site />);
    const focus = jest.spyOn(HTMLElement.prototype, "focus");

    // Act
    press("Open about");
    const calls = focus.mock.calls.map(([options]) => options);
    focus.mockRestore();

    // Assert
    expect(calls).toEqual([{ preventScroll: true }]);
  });

  it("leaves the focus alone when the site first loads", () => {
    // Arrange
    const site = <Site entries={[ABOUT]} />;

    // Act
    render(site);

    // Assert
    expect(heading()).toHaveTextContent("About page");
    expect(document.body).toHaveFocus();
  });

  it("leaves the focus alone on the way back through history", () => {
    // Arrange
    render(<Site entries={[HOME, ABOUT]} />);
    const back = screen.getByRole("button", { name: "Browser back" });
    back.focus();

    // Act
    fireEvent.click(back);

    // Assert
    expect(heading()).toHaveTextContent("Home page");
    expect(heading()).not.toHaveFocus();
  });

  it("moves the focus to the part of the page the link names, in place of the heading", () => {
    // Arrange
    render(<Site />);

    // Act
    press("Open a part of about");
    const part = screen.getByRole("region", { name: "Roles" });

    // Assert: the part can take the focus, and stays out of the tab order
    expect(heading()).toHaveTextContent("About page");
    expect(part).toHaveFocus();
    expect(part).toHaveAttribute("tabindex", "-1");
  });

  it("asks the browser not to scroll to the part either", () => {
    // Arrange
    render(<Site />);
    const focus = jest.spyOn(HTMLElement.prototype, "focus");

    // Act
    press("Open a part of about");
    const calls = focus.mock.calls.map(([options]) => options);
    focus.mockRestore();

    // Assert
    expect(calls).toEqual([{ preventScroll: true }]);
  });

  it("moves the focus to the heading when the link names a part the page does not have", () => {
    // Arrange
    render(<Site />);

    // Act
    press("Open a part about does not have");

    // Assert
    expect(heading()).toHaveTextContent("About page");
    expect(heading()).toHaveFocus();
  });

  it("leaves the focus alone when the site first loads at a part of a page: the browser goes there itself", () => {
    // Arrange
    const site = <Site entries={[PART_OF_ABOUT]} />;

    // Act
    render(site);

    // Assert
    expect(heading()).toHaveTextContent("About page");
    expect(document.body).toHaveFocus();
    expect(screen.getByRole("region", { name: "Roles" })).not.toHaveAttribute("tabindex");
  });

  it("leaves the focus alone on the way back to an address that names a part", () => {
    // Arrange
    render(<Site entries={[PART_OF_ABOUT, HOME]} />);
    const back = screen.getByRole("button", { name: "Browser back" });
    back.focus();

    // Act
    fireEvent.click(back);

    // Assert
    expect(heading()).toHaveTextContent("About page");
    expect(screen.getByRole("region", { name: "Roles" })).not.toHaveFocus();
    expect(heading()).not.toHaveFocus();
  });

  it("moves the focus again when one page of a route opens another", () => {
    // Arrange
    render(<Site entries={[FIRST_PROJECT]} />);

    // Act
    press("Open the second project");

    // Assert
    expect(heading()).toHaveTextContent("Project: second");
    expect(heading()).toHaveFocus();
  });

  it("leaves the focus on the control in hand when the entry is written to and the page stays", () => {
    // Arrange
    render(<Site />);
    press("Open about");
    const control = screen.getByRole("button", { name: "Write on this entry" });
    control.focus();

    // Act
    fireEvent.click(control);

    // Assert
    expect(heading()).toHaveTextContent("About page");
    expect(control).toHaveFocus();
  });

  it("does nothing, and throws nothing, on a page with no heading", () => {
    // Arrange
    render(<Site />);
    const opener = screen.getByRole("button", { name: "Open the page with no heading" });
    opener.focus();

    // Act
    const open = () => fireEvent.click(opener);

    // Assert
    expect(open).not.toThrow();
    expect(screen.getByText("No heading here.")).toBeInTheDocument();
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.getByRole("main")).not.toContainElement(focused());
  });

  it("draws the page it is given and nothing of its own", () => {
    // Arrange
    const view = render(
      <MemoryRouter>
        <Stand name="Home page" />
      </MemoryRouter>
    );
    const expected = view.container.innerHTML;
    view.unmount();

    // Act
    const { container } = render(<Site />);

    // Assert
    expect(container.innerHTML).toBe(expected);
  });
});

describe("Arrival", () => {
  it("draws nothing", () => {
    // Arrange
    const ui = (
      <MemoryRouter>
        <Arrival />
      </MemoryRouter>
    );

    // Act
    const { container } = render(ui);

    // Assert
    expect(container).toBeEmptyDOMElement();
  });
});
