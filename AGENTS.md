
## Project rules

- All app data lives in the browser through `src/lib/orar/store.ts` (localStorage, zod-validated), because the user wants no accounts and no backend.
- The scheduler in `src/lib/orar/solver.ts` stays a pure function run in a Web Worker, so it is testable and never blocks the page.
- Hard rules (student gaps, double booking, availability, labs) are enforced in the solver and covered by `src/test/solver.test.ts`, because they define a valid timetable.
- PDFs are drawn from data with jsPDF and the fonts in `public/fonts`, so Romanian diacritics render and nothing is screenshotted.
- Keep dependencies few and code readable in plain VS Code without extensions, because the user maintains it there.
