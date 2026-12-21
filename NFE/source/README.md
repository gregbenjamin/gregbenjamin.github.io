# NFE 6.0 — Net Future Expectations

A stage-adaptive, uncertainty-aware framework for assessing private and public companies, packaged as a browser app, an installable mobile web app and a desktop app. All three share one tested JavaScript core.

- **Live app and paper:** https://gregbenjamin.github.io/NFE/
- **Paper:** Greg Benjamin, B.A. Economics, San José State University. *Net Future Expectations (NFE) 6.0* (December 2026).
- **Financial modelling tool:** Yobie Benjamin and Greg Benjamin. The application implements the framework specified in Greg Benjamin's paper; its tests lock every number the paper reports.

## One-command build

```bash
npm install
npm run build            # tests → web app (dist/) → single-file offline HTML
npm run paper            # … plus paper tables, figures, DOCX and PDF (needs pandoc, XeLaTeX, Python matplotlib)
npm run build:desktop    # … plus a desktop installer for this OS (release/)
npm run serve            # serve dist/ at http://localhost:8080 (enables offline install)
npm start                # run the desktop app from source
```

Every build regenerates the paper's numbers from the engine and runs the full test suite first. Any failing test stops the build. Tagging a commit `v*` builds Windows, macOS and Linux installers on GitHub Actions. Every push to `main` redeploys the website.

## Layout

| Path | Contents |
|:--|:--|
| `src/core/nfe-core.js` | Scoring engine: stage score, weights, transforms, components, risk, market shift, Monte Carlo, Shapley, levers |
| `src/core/public.js` | Public-company layer: controversy overlay, reverse DCF, scenarios, concentration |
| `src/core/validate.js` | AUC with bootstrap interval, Brier score, logistic calibration, ECE, net benefit, CSV parsing |
| `src/core/profiles.js` | Metric catalogue, industry profiles, risk taxonomy |
| `src/core/cases.js` | Worked examples (Snowflake, Figma, Theranos, AI-native, NVIDIA) with sources and notes |
| `src/web/` | App UI (PWA) |
| `electron/` | Desktop shell |
| `paper/nfe6.md` | Paper source; `{{…}}` placeholders are filled from `paper/generated/` |
| `scripts/` | Build, table generator, figure generator, paper renderer, site assembler, static server |
| `test/` | `node --test` suites, including regression locks on every number in the paper |

## Mobile

Electron does not run on iOS or Android. On a phone, open the web app and choose **Add to Home Screen** (iOS) or **Install app** (Android). It then works offline like a native app.

## Disclaimer

The default anchors are priors that have not yet been validated on outcome data. NFE is decision support, not a valuation, a share-price forecast or investment advice.

## License

MIT © 2026 Yobie Benjamin and Greg Benjamin
