# AstroGuide

AstroGuide helps beginning astronomy students explore celestial objects, find targets for their location, and save observation notes. Five Fish built it for Baylor University's CSI 3471 Software Engineering I course.

Team members are Zach Hayton, Diego Huerta, Maddie Quinter, Joshua Odjegba, and Liza Nikitsenka.

## Features

- Interactive solar-system and deep-space views, with cinematic and true-scale modes.
- NASA planetary textures, 10,426 catalog stars, and all 88 constellations.
- Light-travel playback with adjustable speed.
- An observing planner with city search, optional device location, horizon charts, and upcoming Moon phases.
- Personal catalogs with saved discoveries, notes, and observation plans.
- Functional and scientific calculators, including solar-system body properties.
- Scientific sources, image credits, and model limitations on the Science page.

## Development

Use Node.js 24 and pnpm 11.5.0. See [TEAM_SETUP.md](TEAM_SETUP.md) for D1 setup, demo-account configuration, and deployment.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm test:unit
pnpm test
pnpm exec tsc --noEmit
pnpm build:cloudflare
```

## Architecture

React and Vinext provide the interface and server routes. Three.js renders the explorer with floating-origin coordinates. Astronomy Engine calculates planetary positions and observing directions. Cloudflare Workers hosts the app; D1 stores account catalogs and sessions. Guest catalogs remain in browser storage.

The two shared project accounts use salted PBKDF2 password verifiers supplied through the `DEMO_PASSWORD_HASHES` Worker secret. Passwords and local configuration must never be committed. Sessions use random tokens stored as hashes, HttpOnly cookies, expiration, and logout revocation. Catalog writes require a valid session and matching origin.

The course submission uses the web implementation. The three layers are the React interface, TypeScript astronomy and catalog logic, and the Cloudflare D1 persistence layer.

## Quick UI flows

1. In **Explore**, choose a body and compare the cinematic and true-scale views.
2. In **Tonight**, choose a location and date/time, select an above-horizon target, and choose **Plan observation**.
3. In **My Catalogue**, open **Planned**, edit the observation to add a note, save, and reload the page to find it again. The grading handout contains the hosted demo sign-in details.
4. In **Calculator**, choose **Functional** and enter `2^3^2` to see 512. Choose **Scientific** to use a body’s properties in an astrophysics equation.

## Data and credits

HYG v4.0 by David Nash / Astronexus is licensed CC BY-SA 4.0. The filtered derivative in `public/data/stars-3d.json` retains that license. D3-Celestial data by Olaf Frohn uses the BSD 3-Clause license. License files are included in `public/data`.

NASA, ESA/Hubble, EHT, and Solar System Scope images retain their source credits on the Science page. City search uses the Open-Meteo free non-commercial geocoding service and GeoNames data. Only the entered search text goes to that service; device coordinates are used locally for sky calculations.

Catalog distances and educational orbital models have measurement and precision limits. Cinematic glow, stellar surfaces, and deep-space geometry are visual interpretations. The Science page distinguishes those effects from catalog measurements.


## Course project

The [final documentation outline](docs/final-project-outline.md) maps the original iteration work to the approved web implementation and the instructor's seven-section template.

## Verification

`pnpm test:unit` runs the isolated calculator, catalog validation, astronomy data, and observing tests. It requires neither a D1 database nor demo credentials.

`pnpm test` runs calculator, input-validation, catalog client, and research tests. It also runs the account and catalog handlers against in-memory SQLite and checks the astronomy models against reference data. GitHub Actions checks TypeScript and builds the Worker.

`pnpm test:accounts` checks account behavior through HTTP on a running local test instance. It uses test credentials supplied through the environment. See [TEAM_SETUP.md](TEAM_SETUP.md) for the setup.
