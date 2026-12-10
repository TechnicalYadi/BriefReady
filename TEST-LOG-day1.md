# BriefReady — Day 1 test log (Thu 10 Dec 2026)

Built fresh inside the Round 2 window (10 Dec 10:00 IST onwards). No
pre-written product code was reused. All results below are from real runs,
not hand-edited. Test commands:

```
node tests/run-tests.js      # extractor + edge cases
node tests/wiring-check.js   # HTML/JS wiring, English-only, dropped extras
python3 -m http.server 8137  # local serve, checked with curl
```

## Results summary

| Check | Result |
|---|---|
| Extractor + edge-case assertions (`tests/run-tests.js`) | **461 passed, 0 failed** |
| Static wiring assertions (`tests/wiring-check.js`) | **60 passed, 0 failed** |
| `node --check` on `app.js` and `vague-words.js` | clean |
| HTML well-formedness (`html.parser`) | no errors |
| Local serve (`python3 -m http.server`) + curl | `index.html`, `styles.css`, `app.js`, `vague-words.js` all HTTP 200; page contains all key UI strings |
| Copy/download text builder (9 sections, verbatim original) | all 9 sections present, original quoted verbatim |
| Very long request (8,400 chars) | analysed in 3 ms |

**Not verified here:** no headless browser exists on this VM, so there was
no real-browser render or click-through test. Verified instead by the checks
above. A real-browser check is still needed (show it in the user's browser
in the evening, per the build plan).

## Official example — exact match (Round 1 PDF §3)

Input: `Build a modern website quickly.`

- 1 green point: **Deliverable: a website** (quote: the full sentence)
- 7 To Be Confirmed — exactly as the PDF: style "modern" (yellow), speed
  "quickly" (yellow), pages, features, content provider, deadline,
  definition of done (red)
- Readiness **13%** (1 of 8)
- Exactly the **5 questions, word for word** as in the PDF:
  1. How many pages should the website have, and which pages?
  2. What must the website do? Please list the features it needs.
  3. What date do you need it by? "Quickly" needs a real date so the work can be planned.
  4. Who will provide the text, images, and logo — you, or us?
  5. What does "modern" mean to you? Can you share one or two websites you like?

## Blueprint samples (§14) — all expected findings met

- **Sample A (website):** Products display, Contact route and Mobile-friendly
  confirmed; online payment is a **wish**, not confirmed; "modern",
  "attractive", "soon", "ASAP" flagged; budget unclear (no amount invented);
  deadline + budget questions asked. Readiness 26% (5/19).
- **Sample B (logo):** logo confirmed; visiting card is a **wish**, not
  confirmed; "premium", "different", "nice colours" flagged; deadline yellow
  ("in 2-3 days" is not an exact date); style, format and budget questions
  asked. Readiness 17% (2/12).

## The 5 test requests (realistic invented examples — NOT real client messages)

| # | Request | Readiness | Labels right? | Anything invented? | Questions vs expected |
|---|---|---|---|---|---|
| 1 | Textile website | 24% (4/17) | Yes — website, purpose, products display confirmed; professional / world-class / modern / ASAP flagged | No — no green budget, no green deadline | Pages, products/categories, deadline, content, budget, approval all asked. Style dropped by the 7-question cap (expected list has no style question either). |
| 2 | Restaurant app | 25% (4/16) | Yes — app, order online, pay through app confirmed; user-friendly / fast flagged; "before Diwali" is yellow, not a date | No — no green platform, budget or deadline | Platform, menu items, gateway, deadline, content, budget asked; adds revisions as 7th. Style dropped by cap. |
| 3 | Wedding video | 25% (3/12) | Yes — 1-minute duration + photos/song responsibility confirmed; premium / elegant flagged; "by next week" is yellow | No — no green budget or deadline | Date, style, budget, revisions, format asked; **adds** approval + support (a freelancer would ask who approves; the support question matters less for a one-off video — see quirks). |
| 4 | Boutique Instagram | 15% (2/13) | Yes — Instagram work + boutique confirmed; attractive / professional / "budget is low" flagged | No — "low" is flagged, never turned into an amount | Exact work, grow-in-numbers, date, content, budget asked; adds style + revisions. |
| 5 | School software | 44% (7/16) | Yes — software, purpose, 500 students, admissions / fees / attendance confirmed; simple / soon / reasonable flagged | No — no green budget, deadline or platform | Platform, deadline, budget, support asked. **Missing vs expected: data-migration and teacher-training questions.** Those need project-type templates (Round 3); the generic engine cannot know a school has old data to move. |

Golden-rule check passed on every case: every green point carries a quote,
and every quote appears word-for-word in the original request. No red point
carries a quote. No budget amount was ever invented (all 5 requests state
no amount, and none got a green budget).

## Edge cases

| Case | Result |
|---|---|
| Empty paste / whitespace only | Returns `empty: true`; UI shows "Paste a request first." |
| Very long request (8,400 chars, 60 repeated sentences) | 3 ms, deliverable still found, no crash |
| No vague words (5-page website, exact dates, Rs. 50000 budget) | 0 vague flags; 5 pages, budget amount and exact deadline green; readiness 60% (6/10); 3 questions |
| Fully clear request (pages, content, budget, dates, approval, revisions all stated) | Readiness 67% (8/12); 3 questions left (revisions/approval/support were stated in words the patterns did not catch — see quirks) |
| Hyphenated durations ("2-hour", "30-second", "1-minute") | All three caught as green duration points (the practice catch is fixed); readiness 33% (4/12) |
| "Budget is low" | No green budget amount, "low" flagged as vague |

## Bugs found by the tests and fixed in the code (never by editing a result)

1. Sentence splitter broke "Rs. 50000" in two (look-ahead allowed digits),
   so the green budget point lost its quote — caught by the golden-rule
   check. Splitter now only splits before an uppercase letter or quote.
2. Count labels were singular ("5 page", "2 hour") — display values now
   pluralised ("5 pages", "2 hours"; "1 minute" stays singular).
3. "manage admissions, fees and attendance" yielded only "Admissions" —
   the manage pattern stopped at the first comma. Now captures the full
   list; the purpose line had the same truncation ("to manage admissions").
4. Only the first duration/count became a point ("2-hour" hid "30-second"
   and "1-minute") — now one green point per stated count.
5. Logo requests got a meaningless "Number of items" red point — logo type
   now has no scope-count point at all.
6. The style question used the longest vague word first ("nice colours")
   instead of the first in the text ("premium") — flags now carry their
   text position; the question uses the first one in the text.
7. The style question said "websites" for non-website work ("...share one
   or two websites you like?" for school software) — now "examples" except
   for websites.
8. The scope question for a restaurant app never mentioned menu items —
   food/restaurant apps now get a menu-flavoured scope question.
9. Summary grammar: "for clothing shop" → "for a clothing shop";
   "1 of 8 points are confirmed" → "is confirmed".

## Known quirks (recorded, not hidden)

- "good" in "look good on mobile" is flagged vague while the same sentence
  is green as Mobile-friendly. The word is on the required vague list, so
  the flag is honest — one sentence can carry both a confirmed feature and
  an undefined word.
- "Who looks after it after delivery?" is asked for every fuller request,
  including one-off work (video) where it matters less.
- The "fully clear" test request still leaves revisions/approval/support
  red: "Two rounds of revisions are included" and "Our manager Ritu will
  give the final approval" are phrased in ways the patterns do not catch.
  The brief stays editable so the user fixes these by hand — this is the
  documented honest limit, not a silent invention.
- The checklist is a snapshot at build time; editing a confirmed line does
  not re-derive it (checklist items are editable directly instead).
- Readiness counts every point equally; a request with many small red
  points scores low even when the core is clear.

## Files built (Day 1)

```
hidden_files/briefready/
  index.html            — one page: paste box, samples, 9-section brief
  styles.css            — navy + gold, serif headings, subtle animation, dark mode
  app.js                — 4-pass rule-based extractor + brief builder + UI
  vague-words.js        — fixed vague-word list (reviewable)
  README.md             — what it does, the golden rule, deploy steps
  .nojekyll             — empty, for GitHub Pages fallback
  tests/run-tests.js    — 461 extractor + edge-case assertions
  tests/wiring-check.js — 60 static wiring assertions
  TEST-LOG-day1.md      — this file
```

## Evening addendum — 2026-12-10, fixes 1–3 (before 19:00 IST finalize)

Three checklist gaps fixed; design, animation and hosting untouched.

1. **Section 9 was an empty shell.** It now renders the score inside the
   brief itself: big "28% ready" + "5 of 19 points confirmed — the rest is
   questions." (Sample A), "14% ready" / "1 of 8 points confirmed"
   (official example). Same numbers also in the copy/download text.
   Verified in a real browser (Playwright + system Chrome).
2. **Readiness denominator.** The always-red "Definition of done" reminder
   is no longer counted in the score, so the score can move on that point
   alone. New honest numbers (old in brackets):
   official 14% (13%), Sample A 28% (26%), Sample B 18% (17%);
   test requests 25% / 27% / 27% / 17% / 47%. The printed fraction still
   counts all points ("5 of 19"), only the % leaves DoD out.
   Honest ceiling: 100% is still unreachable in practice for real inputs,
   because the "detailed" gate adds always-red revisions / approval /
   support points and the extractor has no stated-form detection for them.
   Sample A ceiling rises 79% -> 83%; the "Everything is confirmed" line
   still cannot appear for any real input. Do not claim 100% is reachable.
3. **Question cap 7 -> 10.** Sample A now asks 9 questions, including the
   support question ("Who looks after it after delivery, and for how long?")
   that the cap used to drop. Longest known request (restaurant app) needs
   10, so nothing the engine generates is silently dropped. Official
   example still asks exactly 5.

Tests after the fixes: run-tests.js **476 passed / 0 failed** (was 461;
new checks pin the 14% / 28% / 18% scores, the DoD exclusion rule, the
9-question Sample A list and the support question); wiring-check.js
**62 passed / 0 failed** (was 60; two new ids scoreBig / scoreDetail).
Real-browser smoke test: section 9, panel, question counts and copy text
all match the unit-test numbers.
