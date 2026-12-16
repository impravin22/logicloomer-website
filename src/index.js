import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "normalize.css";
import App from "./App";
import { BASENAME } from "./navigation/routes";

// Every page has a real address under the folder the site is published in
// (the home page, /work/<slug>/, /about/, /lab/). The build writes a copy of
// index.html at each one (scripts/assemble-site.js), since the host has no
// rewrites, and this router reads the address the reader arrived at.
const root = createRoot(document.getElementById("root"));

root.render(
  <BrowserRouter basename={BASENAME}>
    <App />
  </BrowserRouter>
);
