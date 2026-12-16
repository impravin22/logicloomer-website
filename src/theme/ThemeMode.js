// The reader's choice between the site's two themes.
//
// Dark is the default. A reader who switches has the choice kept in local
// storage, so the next visit starts in it; the inline script in
// public/index.html reads the same key before React mounts, so the page never
// flashes the wrong ground. The device's own light or dark setting is not
// read: the site is dark until the reader says otherwise.
//
// What is stored is the browser's to write, so it is never trusted: only the
// name of a theme this site has is acted on, and anything else means dark.
import React, { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { ThemeProvider } from "styled-components";
import { THEMES, THEME_KEY } from "../components/Themes";
import { prefersLessMotion } from "../components/motion";

/** The theme a visit starts in when the reader has made no choice. */
export const DEFAULT_MODE = "dark";

const OTHER = Object.freeze({ dark: "light", light: "dark" });

// Only a theme's own name counts: "constructor" is a key every object answers to.
const isMode = (value) => typeof value === "string" && Object.prototype.hasOwnProperty.call(THEMES, value);

/**
 * The theme the reader chose on an earlier visit.
 *
 * @returns {("dark"|"light")} Dark when nothing is stored, when what is
 *     stored is not the name of a theme, and when storage cannot be read (a
 *     private window, blocked site data).
 */
export const readStoredMode = () => {
  try {
    const stored = window.localStorage.getItem(THEME_KEY);
    return isMode(stored) ? stored : DEFAULT_MODE;
  } catch (error) {
    // No storage to read is an ordinary visit with no choice made.
    return DEFAULT_MODE;
  }
};

const storeMode = (mode) => {
  try {
    window.localStorage.setItem(THEME_KEY, mode);
  } catch (error) {
    console.warn("The theme choice could not be stored, so it holds for this visit only.", error);
  }
};

const canCrossFade = () => typeof document.startViewTransition === "function" && !prefersLessMotion();

// Shows the theme where no styled component reaches: the attribute the
// pre-mount styles key on, the scheme the browser draws its own controls and
// scrollbars in, and the colour of the browser's bar on a phone.
const showOnDocument = (mode) => {
  const root = document.documentElement;
  root.setAttribute("data-theme", mode);
  root.style.setProperty("color-scheme", mode);
  const browserBar = document.querySelector('meta[name="theme-color"]');
  if (browserBar) browserBar.setAttribute("content", THEMES[mode].paper);
};

const ModeContext = createContext(Object.freeze({ mode: DEFAULT_MODE, toggle: null }));

/**
 * Holds the theme in use, hands it to every styled component below, and keeps
 * the document element in step with it.
 *
 * @param {{children: React.ReactNode}} props
 * @returns {React.ReactElement}
 */
export const ThemeMode = ({ children }) => {
  const [mode, setMode] = useState(readStoredMode);

  useLayoutEffect(() => showOnDocument(mode), [mode]);

  // The page cross-fades into the other theme where the browser can do it
  // (the root's fade, timed in globalStyles.js); otherwise the switch is
  // instant. Either way the change is drawn before this returns.
  const toggle = useCallback(() => {
    const next = OTHER[mode];
    storeMode(next);
    const change = () => flushSync(() => setMode(next));
    if (canCrossFade()) document.startViewTransition(change);
    else change();
  }, [mode]);

  const value = useMemo(() => ({ mode, toggle }), [mode, toggle]);

  return (
    <ModeContext.Provider value={value}>
      <ThemeProvider theme={THEMES[mode]}>{children}</ThemeProvider>
    </ModeContext.Provider>
  );
};

/**
 * The theme in use, and the way to switch to the other one.
 *
 * @returns {{mode: ("dark"|"light"), toggle: ?function(): void}} `toggle` is
 *     null for a component drawn outside a ThemeMode, where there is nothing
 *     to switch.
 */
export const useThemeMode = () => useContext(ModeContext);
