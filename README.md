# class.devtechlabs.xyz — Classroom Teacher Tools

Free classroom tools by DevTech Labs (Muhammad Hamza): random group generator,
seating chart generator, and random student picker. Static site, no build step,
no external fonts/CDNs/images.

**Privacy differentiator:** one saved class list (plus keep-apart pairs) shared
across all three tools via `localStorage` only. Names are never uploaded; there
are no accounts and no analytics on names.

## Structure

```
index.html                        Homepage (hero, tools, saved-list editor, FAQ)
random-group-generator/index.html Groups: size/count modes, keep-apart, copy/print/projector
seating-chart-generator/index.html Seating: rows×cols, empty seats, teacher view, print/projector
random-name-picker/index.html     Picker: canvas wheel + list, no-repeat, remove winner, projector
about/ contact/ privacy-policy/ terms/   Trust pages
404.html robots.txt sitemap.xml favicon.svg vercel.json (cleanUrls + trailingSlash)
assets/styles.css                 Shared design system (violet+teal, print CSS, reduced motion)
assets/shared.js                  Shared list storage + pure logic (parse, shuffle, groups, seating, pool)
assets/groups.js seating.js picker.js home.js   Per-page UI (deferred)
```

Clean URLs are folder/`index.html` with root-relative links, so the folder can be
deployed as-is (Vercel or any static host). Canonical domain:
`https://class.devtechlabs.xyz/`.

## Local preview

```bash
cd sites/class && python3 -m http.server 8000
# open http://localhost:8000/
```

## Verification (28 Dec 2026)

- `node --check` passes on every JS file.
- Logic tests run in Node against `assets/shared.js` pure functions:
  12 names → groups of 3 = 4 groups of 3; 30 names size 4 → 8 groups (6×4 + 2×3);
  number-of-groups mode; keep-apart pairs respected across 500 generated results;
  seating 5×6 = 30 seats with empty-seat and unseated handling; teacher-view flip;
  name-picker no-repeat exhausts the list with no duplicates and auto-refills;
  remove-winner stays exhausted until reset; name parsing de-duplicates.
- Internal links and sitemap checked against the file tree.

## Notes for future pages

Planned next (per niche research): random pair generator, team generator,
tournament bracket, classroom timer, seating templates, group roles.
Ads, if ever added, must never appear in projector or print views.
