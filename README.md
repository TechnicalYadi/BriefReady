# BriefReady

**Vague request in, clean brief out. Nothing is invented.**

BriefReady turns a vague freelancer project request into a clear, editable
draft brief. It shows what is confirmed, what is unclear, and what is still
missing — with the client's own words quoted as proof. It never invents a
requirement the client did not write.

Built for the TryHackingMe BuildX hackathon, Round 2 (10–13 Dec 2026),
team Yadwinder Singh (solo). The code was written inside the event window.

## How to use it

1. Open the live link (or open `index.html` — no build step, no server needed).
2. Paste a client request, or click **Try a sample — website / logo**.
3. Press **Build my brief**.
4. Read the brief, edit any line, tick off the deliverables checklist.
5. **Copy brief**, **Copy questions**, or **Download brief** — one click each.

## The golden rule

A point is green (**Confirmed**) ONLY with the client's quoted words behind
it. No quote = never green. Stated is not implied. When in doubt, a point is
yellow (**Unclear**) or red (**Missing**), never green.

## How it reads a request (four passes, all rule-based)

1. **Split and sort** — statements into firm requirements, wishes
   ("maybe", "if possible"), or unclear, by signal words.
2. **Vague-word watch** — a fixed list in `vague-words.js` (modern, simple,
   quickly, soon, ASAP, nice, good, professional, and similar). Every flag
   quotes the client's exact line.
3. **Missing-decision check** — a fixed checklist (pages/items, features,
   platform, deadline, content provider, budget, revisions, approval,
   support, format). Silence is reported plainly as a missing decision.
4. **Question builder** — one polite question per open point, ranked scope
   first, content/dates next, style last. At most 7 questions: a client
   answers a short list more readily than twenty.

For a one- or two-line request, BriefReady asks only the blocking questions
(exactly the five questions of the Round 1 worked example,
"Build a modern website quickly."). A fuller request gets the full decision
checklist (budget, revisions, approval, support, format).

## What the brief contains (nine sections)

1. Project summary · 2. Confirmed requirements · 3. Wishes — not yet
   confirmed · 4. Unclear wording · 5. Decisions still missing ·
   6. Deliverables checklist · 7. Questions for the client ·
   8. Original request (quoted unchanged, always visible beside the brief) ·
   9. Brief readiness score (percentage + the gaps listed beside it).

## Technology

- Static HTML + CSS + JavaScript. One page, no framework, no build step.
- Rule-based extractor: fixed patterns for dates, counts, named items and
  responsibilities. **No AI service, no API key, no server, no database.**
- Everything runs in the visitor's browser; nothing is uploaded. Briefs are
  saved in `localStorage` on the user's device only. No accounts, no login.
- Total cost: zero.

## Deploy (Cloudflare Pages, free)

1. Push this folder to a public GitHub repository (branch `main`,
   `index.html` at the repository root).
2. Cloudflare dashboard → **Workers & Pages** → **Create application** →
   **Pages** → **Import an existing Git repository** → select the repo.
3. Build settings: production branch `main`, build command `exit 0`,
   build output directory `/`, framework preset **None**.
4. **Save and Deploy.** The site goes live at `<project>.pages.dev`.
   Every push to `main` redeploys automatically.

Fallback: GitHub Pages (Settings → Pages → Deploy from a branch → `main`,
root). All asset paths are relative (`./styles.css`), so the page also works
under a subpath. The empty `.nojekyll` file stops Jekyll processing.

## Tests

Run the extractor tests (Node, no dependencies):

```
node tests/run-tests.js
```

They check the official example exactly against the Round 1 plan
(1 green, 7 "To be confirmed", the exact 5 questions), both blueprint
samples, the 5 test requests, and edge cases (empty paste, very long
request, no vague words, fully clear request, hyphenated durations).
Every green point is also checked to carry a quote that really appears in
the request. See `TEST-LOG-day1.md` for the Day 1 results.

The 5 test requests are **realistic invented examples, not real past client
messages** — the submission says so honestly.

## Honest limits

- The rule-based engine catches wording patterns; it does not understand
  like a person. A requirement in very unusual words may land under
  "To be confirmed" — that is by design. The user promotes it by hand.
- Trade-specific questions (e.g. data migration or teacher training for
  school software) need the project-type templates planned for Round 3.
- The checklist is built from confirmed lines at build time; editing a
  confirmed line does not re-derive the checklist (checklist items are
  editable directly instead).
- "Who looks after it after delivery?" is asked for every fuller request,
  including one-off work like a video, where it matters less.
