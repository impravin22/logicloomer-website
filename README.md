# Pravy's Portfolio Website

This repository contains the code for my personal portfolio website, showcasing my work as an AI Software Developer specializing in Computer Vision and Large Language Models.

## Features

- **Interactive UI** with smooth animations using framer-motion
- **Responsive Design** - Optimized for all devices from desktop to mobile
- **Project Showcase** - Highlighting my key AI and ML projects
- **Education & Publications** - Featuring my academic background and research publications
- **Dark/Light Theme** - Modern and accessible design

## Technologies Used

- **React.js** - Frontend framework
- **Styled Components** - For component-based styling
- **Framer Motion** - For smooth animations and transitions
- **React Router** - For navigation
- **React Particles** - For background particle effects
- **GitHub Pages** - For hosting
- **React Bits, Threads** - The moving threads behind the hero and the closing section of the home page, used as published, with a licence notice added, under its MIT + Commons Clause licence (`src/components/vendor/react-bits/`). The built site carries the notice in the bundle's `.LICENSE.txt` file

## Routes

The portfolio is one React app with a page at more than one address. The router runs under `/logicloomer-website`, and every page is a folder, so every path ends with a slash. The paths, the section ids and the page titles are named once, in `src/navigation/routes.js`.

| Route | Page | What it shows |
| --- | --- | --- |
| `/` | `src/pages/Home.js` | The index of the work: the hero, selected work (`#work`), all work with its filters (`#all-work`), open source, ventures, a word about me (`#about`) and contact (`#contact`) |
| `/work/<slug>/` | `src/pages/CaseStudy.js` | One project's case study. There is one for each project in `src/components/projects/projects.data.json` |
| `/about/` | `src/pages/About.js` | What I do and where I have been |
| `/lab/` | `src/pages/Lab.js` | The orchestrator sandbox, fetched when the page is asked for |
| any other address | `src/pages/NotFound.js` | The not-found page, which leads to all work |

A link inside the app keeps a real address, so a new tab, a copied link and a reader with scripting off all arrive. A plain click changes the page in place (`src/navigation/viewTransition.js`), inside a view transition where the browser can do one and the reader has not asked for less motion.

## Deployment

The website is deployed using GitHub Pages and can be accessed at [impravin22.github.io/logicloomer-website](https://impravin22.github.io/logicloomer-website).

### Site layout

| URL | Source | What it is |
| --- | --- | --- |
| `/logicloomer-website/` | `src/`, `public/` | The portfolio, the React app (the home page) |
| `/logicloomer-website/work/<slug>/` | written by `scripts/assemble-site.js` | A page shell for each project's case study |
| `/logicloomer-website/about/`, `/logicloomer-website/lab/` | written by `scripts/assemble-site.js` | The page shells of the about page and the lab |
| `/logicloomer-website/404.html` | written by `scripts/assemble-site.js` | The page shell the host serves for an address with no file. The app draws the not-found page there |
| `/logicloomer-website/sitemap.xml` | written by `scripts/assemble-site.js` | The home page and every page shell but `404.html`, each with its full address. `public/robots.txt` names it |
| `/logicloomer-website/map/` | `home/` | The Route So Far, the interactive map |
| `/logicloomer-website/Pravy_CV.pdf` | `public/` | The CV |
| `/logicloomer-website/in-short/` | `public/in-short/` | Redirect from the portfolio's earlier address |
| `/logicloomer-website/journey/` | `public/journey/` | Redirect from the map's first address |

`npm run build` runs `react-scripts build`, then `scripts/assemble-site.js` lays out `dist/`: the React build at the root, `home/` under `map/`, the page shells and the sitemap. `npm run deploy` publishes `dist/`.

#### Page shells

GitHub Pages has no rewrites, so an address such as `/work/mcp-gateway/` needs a file of its own. A page shell is a copy of the app's `index.html` written at that address. Every shell loads the same app, which reads the address and draws the page. Each shell has its own title, description, sharing tags and canonical address in its head, so a shared link previews the right page before any script runs. `404.html` has no address of its own and is kept out of search results.

#### What the build refuses

Both sources are checked before anything is written, and the build stops rather than publish something by accident. It refuses a symbolic link, any file or folder whose name starts with a dot (`.DS_Store` is left out, not refused), and any file type outside these lists:

- `build/` (the app, with everything in `public/`): `.html`, `.js`, `.css`, `.map`, `.json`, `.txt`, `.png`, `.ico`, `.svg`, `.pdf`, `.woff2`
- `home/` (the map): `.html`, `.js`, `.css`, `.md`, `.txt`

To publish a new type of file, add it to the list in `scripts/assemble-site.js`. `npm start` serves only the React app, so its Map link (one level down, under `map/`) does not resolve in development; serve `dist/` under `/logicloomer-website/` to try the whole site. To update the CV, replace `public/Pravy_CV.pdf` and keep the filename, so existing links stay valid. The two redirect pages run no script, so a link to a section under an old address, such as `/in-short/#work`, lands at the top of the page it is sent to.

### Maintaining the Website

To update the website:

1. Make your changes to the codebase
2. Commit and push to GitHub:
   ```bash
   git add .
   git commit -m "Description of changes"
   git push
   ```
3. Deploy the updated site:
   ```bash
   npm run deploy
   ```

## Local Development

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm start
   ```
4. Open [http://localhost:3000](http://localhost:3000) to view it in the browser

### Tests and the private names file

```bash
CI=true npm test
```

This repository is public, and so is the site. Some names are used inside the company I work for and must never reach either, so the tests check the copy, the charts, the source and the pages published beside the app for them. The list of those names is not in the repository: a test that spelled them out would publish them.

The list is a private file on my machine:

- `~/.config/logicloomer/internal-names.json`, or
- the file named by the `INTERNAL_NAMES_FILE` environment variable.

`src/site/internalNames.js` reads it for the tests, and no page imports that module. The file is a JSON array of rules, each `{"name": "...", "pattern": "...", "flags": "gi"}`: `name` says what the rule guards, and `pattern` with `flags` is the regular expression that finds it. A pattern must find its own name. A rule whose name starts with `key:` is read against slugs, chart keys and ids only.

Without the file, or with one that cannot be used, every suite that scans the site fails and the error says how to create it. That is deliberate: the suites never pass having checked nothing. The fixtures in the repository that prove each rule use made-up names only.

## Credits

- Original design template by [CodeBucks](https://github.com/codebucks27/react-portfolio-final)
- Modified and customized by Praveen Chittem
- Background photo by [Patrick Tomasso](https://unsplash.com/@impatrickt) on Unsplash

## License

MIT License
