# AstroGuide final documentation outline

**Five Fish · Baylor University · CSI 3471 Software Engineering I · Fall 2026**

The team submitted AstroGuide as its course-approved web application. The documentation follows the course template's seven sections using the approved React, TypeScript, and Cloudflare implementation.

## 1. Abstract and introduction

**Team roles from Iteration 2**

| Member | Role |
| --- | --- |
| Diego Huerta | Project manager |
| Joshua Odjegba | Lead architect |
| Liza Nikitsenka | Quality assurance and testing |
| Zach Hayton | Persistence manager |
| Madison Quinter | GUI specialist |

**Abstract**

Astronomy learners often encounter object names and scientific measurements before they know what they can observe from their own location. AstroGuide connects those tasks in one web application. The Explore view lets learners inspect solar-system and deep-space objects, compare cinematic and true-scale representations, and read sourced facts. The Tonight planner uses a selected location and time to calculate altitude, direction, and upcoming Moon phases. Learners can then mark a target for observation and save notes in My Catalogue. The calculator supports both interactive arithmetic and astrophysics equations.

AstroGuide separates presentation, domain logic, and persistence. React and Three.js render interactive views, while TypeScript modules and Astronomy Engine evaluate expressions and calculate astronomical positions. Cloudflare Worker routes validate account and catalog requests and store signed-in records in Cloudflare D1, which uses SQLite. A guest catalog is available in browser storage. The final verification suite exercises calculation, input validation, and observing behavior as isolated unit cases. Additional checks verify catalog persistence and account behavior with in-memory SQLite. The result is an educational workflow that moves from exploring an object to planning and recording a real observation.

**Background and scope.** The first audience is beginning astronomy students and educators who need to move from classroom concepts to a usable observing plan. The final scope includes exploration, planning, research links, calculations, bookmarks, and notes. Refer to Iteration 1, pages 2–4, for the initial vision, stakeholders, features, and FURPS+ goals.

**Project links.** [Repository](https://github.com/Zach-Hayton/astroguide) · [Hosted application](https://astroguide.zhayton.workers.dev) · [Verification and review](https://github.com/Zach-Hayton/astroguide/pull/30) · [Published v1.0-final release](https://github.com/Zach-Hayton/astroguide/releases/tag/v1.0-final)

The published tag currently resolves to commit `6754b0f`. PR #30 tracks the later tested revision. Confirm the release includes the approved PR before citing it as the tested source.

## 2. Requirements and use cases

Insert the original Iteration 1 requirements and use case material from pages 3–13. Place the final status notes with the original tables and use cases. The FR numbering below follows the team's numbered requirements catalog.

| Requirement | Status and evidence |
| --- | --- |
| FR-01, FR-13, FR-14, FR-18 | **[Implemented]** Designated demo accounts have distinct catalogs. Learners can bookmark discoveries, filter entries, and record an optional date, status, and note. |
| FR-02, FR-04 | **[Implemented]** Explore provides the interactive 3D scene, celestial objects, sourced facts, and available media. The catalog determines which measurements can be shown for a given object. |
| FR-03 | **[Implemented]** Site search returns object overviews and links to research results. The explorer also filters its object catalog. |
| FR-05 | **[Partial]** Scientific mode supports selected astrophysics equations including Eddington luminosity. The original alternate luminosity formulas are outside this release. |
| FR-06 | **[Implemented]** The calculator rejects malformed expressions, undefined results, and invalid physical inputs. |
| FR-07–FR-10 | **[Partial]** The Explorer lets learners select an image and choose an object from the catalog. Automatic identification with confidence scores and durable storage of the uploaded image are outside this release. |
| FR-11 | **[Implemented]** The landing page displays the astronomy picture of the day with source attribution. |
| FR-12 | **[Out of final scope]** Near-Earth flyby listings from the original requirements. |
| FR-15–FR-17 | **[Implemented]** Tonight accepts presets, city search, coordinates, or device location, sorts targets by altitude, and shows eight upcoming lunar phases that can populate the planning date and time. |

Use these final NFR identifiers when annotating the Iteration 1 FURPS+ material.

| Requirement | Verification |
| --- | --- |
| NFR-01 Usability | **[Implemented]** Explore, Tonight, and My Catalogue provide the core UI flows. The original click-count targets need a measured browser walkthrough. |
| NFR-02 Reliability | **[Implemented]** Automated checks cover malformed data and invalid inputs. Failed catalog writes produce feedback. |
| NFR-03 Performance | **[Not measured]** The original response-time percentiles require a separate performance run. |
| NFR-04 Supportability | **[Implemented]** Domain modules are separated by responsibility. A dedicated unit command and GitHub Actions run the verification suite. |
| NFR-05 Data access | **[Implemented]** D1 scopes signed-in records to each account and browser storage keeps the guest catalog. Backup-frequency targets remain unmeasured. |
| NFR-06 Implementation constraints | **[Implemented]** The project uses the instructor-approved web stack. Worker secrets hold demo password verifiers. |

Use the master diagram on Iteration 1 page 5 and the original SSD names on pages 15–24 to cross-reference the scenarios.

| Member | Iteration scenarios to annotate | Additional workflow evidence for the final packet |
| --- | --- | --- |
| Joshua Odjegba | Calculate Stellar Luminosity **[Partial]**, Identify Celestial Object from Upload **[Partial]** | Inspect the ISS model **[Implemented]** |
| Liza Nikitsenka | Review the Discovery Catalog and Explore Upcoming Moon Phases **[Implemented]** | Evaluate a Functional calculator expression **[Implemented]** |
| Madison Quinter | Explore and Save Celestial Work and Search Celestial Objects **[Implemented]** | Create a bookmark from the Explorer **[Implemented]** |
| Diego Huerta | Manage a Bookmark and Record an Observation or Note **[Implemented]** | Plan an observation from Tonight **[Implemented]** |
| Zach Hayton | Use Device Location and Inspect Local Sky Targets **[Implemented]** | View an astronomy article or source from site search **[Implemented]** |

The last column supplies final workflow evidence. Use the original iteration submissions as the source of record for coursework authorship.

## 3. Analysis and domain model

- **Conceptual model.** Reuse Iteration 1, page 14. **[Implemented]** A celestial object has a stable ID. A discovery associates the object with a guest browser or signed-in account. A discovery can retain a bookmark, an observation status and date, and a note. The observing context combines a location and time for calculations.
- **System sequence diagrams.** Reuse Iteration 1, pages 15–24. **[Implemented]** Core scenarios are search, inspect a local sky target, create or remove a bookmark, and save an observation. Carry the partial statuses from Section 2 into the image-identification and alternate luminosity scenarios.
- **Operation contracts.** Reuse Iteration 1, pages 25–28. **[Implemented]** Saving an observation updates the discovery record. Creating or removing a bookmark changes its saved flag and preserves the underlying discovery. **[Partial]** The search UI accepts a text query and returns catalog and research results. The multi-field advanced-search contract is outside this release. The image-registration contract's durable upload is outside this release.

## 4. Architecture and design

| Layer | Final implementation |
| --- | --- |
| Presentation | **[Implemented]** React and Vinext pages, with Three.js for the 3D scenes. `app/` and `components/astro/` contain the main user flows. |
| Domain and service | **[Implemented]** TypeScript modules implement astronomy data, observing, expression evaluation, and catalog input validation. Worker routes coordinate authenticated catalog operations. |
| Persistence | **[Implemented]** Signed-in records and sessions use SQLite-backed Cloudflare D1. The browser stores guest discoveries with `localStorage`. The schema migration is in `drizzle/`. |

Reuse the Iteration 2 master DCD on page 2 and sequence diagrams on pages 3–10. Add the traceability notes beside their originals.

| Iteration 2 design area | Implementation cross-reference |
| --- | --- |
| Calculator modes | **[Implemented]** `lib/astro/calculator.ts`, `lib/astro/calculator-expression.ts`, and the Calculator page. |
| Discovery catalog, create/remove bookmark | **[Implemented]** `lib/astro/catalog.ts`, `lib/astro/catalog-validation.ts`, and `app/api/catalog/route.ts`. |
| Moon phases, upcoming events, observation session | **[Implemented]** `lib/astro/observing.ts` and `app/tonight/page.tsx` for lunar events and dated observation planning. |
| Site search, article details | **[Implemented]** `lib/astro/research.ts` and the Search page for overviews, research results, and source links. |
| Stellar object identification | **[Partial]** The Explorer supports selecting an image and manually picking a matching catalog object. Provider-driven classification and persistent upload storage were outside the release. |

The observation-write sequence is browser form → Worker validates the active account and patch → SQLite applies the allowed fields to that account's record → browser refreshes the displayed discovery.

## 5. Unit testing

Run `pnpm test:unit` for the isolated domain and validation suite. Node's built-in test runner executes these cases against the approved TypeScript modules. The tests use fixed dates, small fixtures, and mocked fetches where necessary.

| Unit test module | Cases | Coverage |
| --- | ---: | --- |
| `tests/calculator.test.mjs` | 24 | Precedence, angles, numeric limits, unsupported inputs, unit conversions, and astrophysics formulas. |
| `tests/catalog-validation.test.mjs` | 5 | Allowed actions and fields, calendar dates, note lengths, and valid statuses. |
| `tests/observing.test.mjs` | 8 | Compass boundaries, overhead chart geometry, valid observer ranges, target ordering, magnitude limits, and the eight-phase cycle. |
| `tests/astronomy-data.test.mjs` | 8 | Coordinate axes, unit formatting and carry, catalog lookup, and missing or malformed data. |
| **Total** | **45** | See the verification workflow for the result of the submitted revision. |

`pnpm test` additionally runs catalog-client, route, research, and bundled-data regression checks for 64 reported results. The route tests exercise the Worker handlers against an in-memory SQLite adapter. [Verification workflow](https://github.com/Zach-Hayton/astroguide/actions/workflows/verify.yml) · [Unit-test issue #15](https://github.com/Zach-Hayton/astroguide/issues/15)

## 6. README and quick user manual

The [README](../README.md) and [team setup guide](../TEAM_SETUP.md) describe the approved build and deployment workflow. Use Node 24 and pnpm 11.5.0.

```sh
pnpm install --frozen-lockfile
pnpm test:unit
pnpm test
pnpm exec tsc --noEmit
pnpm build:cloudflare
pnpm dev
```

**Figure 1. Hosted login.** Open the app's Log in page and enter the instructor demo account from the private handout. Insert a labeled screenshot of the sign-in screen with the password masked.

**Figure 2. Plan and reopen an observation.** Open Tonight, choose Waco and an observing time, select an above-horizon target, and choose Plan observation. Open My Catalogue → Planned, add a note, then reload to confirm persistence. Insert labeled screenshots of the plan and reopened record.

**Calculator check.** Choose Functional and enter `2^3^2` to see `512`. Enter `1/0` to see a validation error.

## 7. Contributions, Git analysis, timecards, and conclusion

For the final submission, pair Iteration 2's contribution matrix (pages 11–14) with the Git history. The table below groups the 103 reachable commits on `main` at commit `49ebb87` by GitHub author identity. It includes merges and combines alternate display names for the same author.

| Member or author | Commits |
| --- | ---: |
| Joshua Odjegba | 71 |
| Zach Hayton | 13 |
| Madison Quinter | 8 |
| Liza Nikitsenka | 3 |
| Diego Huerta | 1 |
| AstroGuide Builder | 7 |

Run `git shortlog -sn HEAD` from the submitted commit to refresh the name-based counts, and disclose any aliases you consolidate. Git commit counts describe activity in the repository. The contribution matrix covers research, design, documentation, and coordination done elsewhere. [GitHub Issues](https://github.com/Zach-Hayton/astroguide/issues) · [Final verification PR](https://github.com/Zach-Hayton/astroguide/pull/30)

**Timecards.** The team did not have individual timecards for Iterations 1–3. The contribution matrix records roles and work without estimated hours.

**Conclusion.** AstroGuide shows how a beginner can discover a target, choose a time, and retain an observation plan. Layer boundaries made it possible to verify the astronomy and catalog rules without requiring a browser or a live Cloudflare database. The next acceptance check is a browser walkthrough of the deployed login and observation flow.

**Technology references.** [React](https://react.dev/learn) · [TypeScript](https://www.typescriptlang.org/docs/) · [Vinext](https://github.com/cloudflare/vinext) · [Three.js](https://threejs.org/docs/) · [Astronomy Engine](https://github.com/cosinekitty/astronomy) · [Cloudflare D1](https://developers.cloudflare.com/d1/) · [Node.js test runner](https://nodejs.org/api/test.html)
