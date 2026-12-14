// Font Awesome, set up once. Its stylesheet is loaded here with the rest of
// the app's styles, so the library does not inject a copy at run time, and
// every icon the pages draw is imported by name: the bundle holds these
// icons and no others. To draw a new icon, import it here and add it to the
// list, in alphabetical order of its name.
import { config, library } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css";
import {
  faArrowLeft,
  faBrain,
  faBullseye,
  faChartLine,
  faCodeBranch,
  faCubes,
  faDatabase,
  faDiagramProject,
  faEye,
  faForward,
  faGaugeHigh,
  faLayerGroup,
  faLink,
  faMagnifyingGlass,
  faMoon,
  faRobot,
  faScaleBalanced,
  faScrewdriverWrench,
  faServer,
  faShieldHalved,
  faSitemap,
  faStore,
  faSun,
  faTriangleExclamation,
  faUsers,
  faUsersGear,
} from "@fortawesome/free-solid-svg-icons";

config.autoAddCss = false;

const DRAWN = [
  faArrowLeft,
  faBrain,
  faBullseye,
  faChartLine,
  faCodeBranch,
  faCubes,
  faDatabase,
  faDiagramProject,
  faEye,
  faForward,
  faGaugeHigh,
  faLayerGroup,
  faLink,
  faMagnifyingGlass,
  faMoon,
  faRobot,
  faScaleBalanced,
  faScrewdriverWrench,
  faServer,
  faShieldHalved,
  faSitemap,
  faStore,
  faSun,
  faTriangleExclamation,
  faUsers,
  faUsersGear,
];

library.add(...DRAWN);

/**
 * Every icon the pages draw, by the name the data uses for it: the icon's
 * own Font Awesome name, such as "code-branch".
 */
export const ICONS = Object.freeze(Object.fromEntries(DRAWN.map((icon) => [icon.iconName, icon])));
