import React from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import { THEMES } from "./Themes";
import Contact from "./Contact";
import { EMAIL, GITHUB_URL, GITLAB_URL, PHONE, PHONE_URL } from "./site";
import { enclosing } from "../domTestKit";

// The close of the page: one sentence, the one action, the address written
// out beside it, and the other ways to reach me.

const MODES = ["dark", "light"];

const draw = (ui, mode = "dark") => render(<ThemeProvider theme={THEMES[mode]}>{ui}</ThemeProvider>);
const relTokens = (link) => (link.getAttribute("rel") ?? "").split(/\s+/);
// A link that opens a new tab says so after its name, for screen readers. The
// name computation used in tests may put a space before the hidden words.
const inNewTab = (name) => new RegExp(`^${name}\\s?, opens in a new tab$`);

describe("Contact", () => {
  it("is a region named Contact, with the id the site's links point at", () => {
    // Arrange
    const ui = <Contact />;

    // Act
    draw(ui);
    const region = screen.getByRole("region", { name: "Contact" });

    // Assert
    expect(region).toHaveAttribute("id", "contact");
    expect(within(region).getByRole("heading", { level: 2, name: "Contact" })).toBeInTheDocument();
  });

  it("says one sentence, in words that are not a heading", () => {
    // Arrange
    const ui = <Contact />;

    // Act
    draw(ui);

    // Assert
    expect(screen.getByText("Open to building the next one.").tagName).toBe("P");
    expect(screen.getAllByRole("heading")).toHaveLength(1);
  });

  it.each(MODES)("draws the same close in the %s theme", (mode) => {
    // Arrange
    const ui = <Contact />;

    // Act
    draw(ui, mode);

    // Assert
    expect(screen.getByRole("link", { name: "Email me" })).toHaveAttribute("href", `mailto:${EMAIL}`);
    expect(screen.getByText(EMAIL)).toBeInTheDocument();
  });
});

describe("Contact's one action", () => {
  it("is Email me: a mailto link that says what it does, not the address", () => {
    // Arrange
    draw(<Contact />);

    // Act
    const email = screen.getByRole("link", { name: "Email me" });

    // Assert
    expect(email).toHaveAttribute("href", `mailto:${EMAIL}`);
    expect(email.textContent).toBe("Email me");
    expect(email).not.toHaveAttribute("target");
  });

  it("writes the address out beside it as plain words, so it can be selected and copied by hand", () => {
    // Arrange
    draw(<Contact />);

    // Act
    const address = screen.getByText(EMAIL);

    // Assert
    expect(address.textContent).toBe(EMAIL);
    expect(enclosing(address, "a, button")).toBeNull();
  });

  it("has no button: nothing here copies, opens or closes anything", () => {
    // Arrange
    const ui = <Contact />;

    // Act
    draw(ui);

    // Assert
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("links the address once, so the one filled action is the only way to mail from here", () => {
    // Arrange
    draw(<Contact />);

    // Act
    const mailLinks = screen.getAllByRole("link").filter((link) => link.getAttribute("href").startsWith("mailto:"));

    // Assert
    expect(mailLinks).toHaveLength(1);
  });
});

describe("Contact links", () => {
  it.each([
    ["GitHub", GITHUB_URL],
    ["GitLab", GITLAB_URL],
  ])("links %s in a new tab, says so, and sets noreferrer and noopener", (name, url) => {
    // Arrange
    draw(<Contact />);

    // Act
    const link = screen.getByRole("link", { name: inNewTab(name) });

    // Assert
    expect(link).toHaveAttribute("href", url);
    expect(link).toHaveAttribute("target", "_blank");
    expect(relTokens(link)).toEqual(expect.arrayContaining(["noreferrer", "noopener"]));
  });

  it("links the phone number as written, to the same number with no spaces, in the same tab", () => {
    // Arrange
    draw(<Contact />);

    // Act
    const phone = screen.getByRole("link", { name: PHONE });

    // Assert
    expect(PHONE_URL).toBe(`tel:${PHONE.replace(/\s/g, "")}`);
    expect(phone).toHaveAttribute("href", PHONE_URL);
    expect(phone).not.toHaveAttribute("target");
  });

  it("links nowhere else: the mail, the phone and the two profiles", () => {
    // Arrange
    draw(<Contact />);

    // Act
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));

    // Assert
    expect(hrefs).toEqual([`mailto:${EMAIL}`, PHONE_URL, GITHUB_URL, GITLAB_URL]);
  });
});
