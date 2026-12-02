import React, { Suspense, lazy } from "react";
import { Route, Routes } from "react-router-dom";
import styled from "styled-components";
import Main from "./components/Main";
import { Shell } from "./components/_dossier";
import { Bone } from "./components/ui/layout";
import { Page } from "./navigation/Arrival";
import { ABOUT_PATH, HOME_PATH, LAB_PATH, WORK_ROUTE } from "./navigation/routes";
import { RestoreOnReturn } from "./navigation/viewTransition";
import Home from "./pages/Home";
import CaseStudy from "./pages/CaseStudy";
import About from "./pages/About";
import NotFound from "./pages/NotFound";

// The lab holds the orchestrator sandbox, the heaviest part of the site, and
// is linked from the footer alone: it is fetched when it is asked for.
const Lab = lazy(() => import("./pages/Lab"));

const Loading = styled.main`
  padding-top: ${(p) => p.theme.space["2xl"]};

  .bones {
    display: grid;
    row-gap: ${(p) => p.theme.space.md};
    max-width: 62ch;
  }
`;

// The block that holds the place of a page's heading.
const HeadingBone = styled(Bone)`
  height: ${(p) => p.theme.type.displayS.size};
  margin-bottom: ${(p) => p.theme.space.md};
`;

/**
 * The site's loading state: what a reader gets while a page's code is still
 * on its way. Blocks hold the place of the heading and the first lines, and
 * the words "Loading the page." are said to a screen reader; the blocks
 * themselves say nothing.
 *
 * @returns {React.ReactElement}
 */
const PageLoading = () => (
  <Loading id="main" aria-busy="true">
    <Shell>
      <span className="sr-only" role="status">
        Loading the page.
      </span>
      <div className="bones" aria-hidden="true">
        <HeadingBone $width="46%" />
        <Bone />
        <Bone $width="94%" />
        <Bone $width="58%" />
      </div>
    </Shell>
  </Loading>
);

/**
 * The app: every page the site has, each drawn inside the layout. A page
 * draws its own main; the layout draws the nav, the footer and the rest
 * around it. Each page is followed by its arrival, which moves the focus to
 * the page's heading when a link opened it (see navigation/Arrival.js). An
 * address no page has shows the not-found page, and the case page does the
 * same for a slug no project has.
 *
 * Draw it inside a router.
 *
 * @returns {React.ReactElement}
 */
const App = () => (
  <Main>
    <Routes>
      <Route
        path={HOME_PATH}
        element={
          <Page>
            <Home />
          </Page>
        }
      />
      <Route
        path={WORK_ROUTE}
        element={
          <Page>
            <CaseStudy />
          </Page>
        }
      />
      <Route
        path={ABOUT_PATH}
        element={
          <Page>
            <About />
          </Page>
        }
      />
      <Route
        path={LAB_PATH}
        element={
          <Suspense fallback={<PageLoading />}>
            <Page>
              <Lab />
            </Page>
          </Suspense>
        }
      />
      <Route
        path="*"
        element={
          <Page>
            <NotFound />
          </Page>
        }
      />
    </Routes>
    <RestoreOnReturn />
  </Main>
);

export default App;
