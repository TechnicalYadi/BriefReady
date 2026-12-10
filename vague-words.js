// BriefReady — fixed vague-word list.
// Part of the code, reviewable by anyone. A word is only ever flagged when
// it actually appears in the client's request; the list never invents a flag.
// Categories follow the ambiguity-detection research in build-research.md:
// vague quantifiers, temporal, subjective, weak verbs / conditionals,
// unclear scope, implicit assumptions.
//
// Each entry: { word, note } — `note` names the decision the word does not settle.
// Multi-word phrases come first so they match before their single words do.
(function (root) {
  'use strict';

  var VAGUE_WORDS = [
    // --- Multi-word phrases (match these first) ---
    { word: 'as soon as possible', note: 'no exact date is given' },
    { word: 'good quality', note: 'quality is not defined' },
    { word: 'if possible', note: 'it is not clear whether this is wanted or not' },
    { word: 'if you can', note: 'it is not clear whether this is wanted or not' },
    { word: 'and so on', note: 'the list is open-ended' },
    { word: 'something like', note: 'no exact thing is named' },
    { word: 'where appropriate', note: 'it is not clear where this applies' },
    { word: 'as usual', note: 'assumes a shared history that is not written down' },
    { word: 'of course', note: 'assumes something that is not written down' },
    { word: 'nice colours', note: 'no colour is named' },
    { word: 'nice colors', note: 'no colour is named' },

    // --- Temporal: sound urgent, give no date ---
    { word: 'ASAP', note: 'no exact date is given' },
    { word: 'soon', note: 'no exact date is given' },
    { word: 'quickly', note: 'no exact date is given' },
    { word: 'immediately', note: 'no exact date is given' },
    { word: 'urgent', note: 'no exact date is given' },
    { word: 'frequently', note: 'no number of times is given' },

    // --- Subjective: sound clear, decide nothing ---
    { word: 'modern', note: 'the style is not defined' },
    { word: 'professional', note: 'the standard is not defined' },
    { word: 'world-class', note: 'the standard is not defined' },
    { word: 'premium', note: 'the standard is not defined' },
    { word: 'elegant', note: 'the style is not defined' },
    { word: 'attractive', note: 'the look is not defined' },
    { word: 'nice', note: 'the standard is not defined' },
    { word: 'good', note: 'the standard is not defined' },
    { word: 'simple', note: 'simple for whom, and in what way, is not defined' },
    { word: 'user-friendly', note: 'easy for whom, and how, is not defined' },
    { word: 'fast', note: 'no speed is given' },
    { word: 'different', note: 'different from what is not defined' },
    { word: 'clean', note: 'the look is not defined' },
    { word: 'intuitive', note: 'the standard is not defined' },
    { word: 'proper', note: 'the standard is not defined' },
    { word: 'something', note: 'no exact thing is named' },
    { word: 'reasonable', note: 'no number is given' },
    { word: 'low', note: 'no number is given' },

    // --- Vague quantifiers ---
    { word: 'many', note: 'no number is given' },
    { word: 'few', note: 'no number is given' },
    { word: 'some', note: 'no number is given' },
    { word: 'several', note: 'no number is given' },
    { word: 'enough', note: 'no number is given' },

    // --- Weak verbs / conditionals ---
    { word: 'maybe', note: 'it is not clear whether this is wanted or not' },
    { word: 'might', note: 'it is not clear whether this is wanted or not' },
    { word: 'could', note: 'it is not clear whether this is wanted or not' },
    { word: 'possibly', note: 'it is not clear whether this is wanted or not' },

    // --- Unclear scope ---
    { word: 'etc', note: 'the list is open-ended' },
    { word: 'all', note: 'the full list is not named' },
    { word: 'relevant', note: 'which items count is not defined' },
    { word: 'applicable', note: 'which items count is not defined' },

    // --- Implicit assumptions ---
    { word: 'obviously', note: 'assumes something that is not written down' },
    { word: 'standard', note: 'which standard is not defined' }
  ];

  // Words that look vague but are NOT flagged on their own, because they
  // carry real meaning in a request (kept here so a reviewer can see the
  // choice was deliberate):
  //  - "should" — a firm requirement word in this tool ("Customers should
  //    order food online" states a feature), not a vague word.
  //  - "small" / "just a small task" — a scope risk, not a vague word.
  //    It is handled by the scope questions, not by this list.

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { VAGUE_WORDS: VAGUE_WORDS };
  } else {
    root.BriefReadyVagueWords = VAGUE_WORDS;
  }
})(typeof window !== 'undefined' ? window : globalThis);
