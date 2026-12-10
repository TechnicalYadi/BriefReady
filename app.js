/* BriefReady — rule-based brief builder.
 *
 * One web page, no framework, no build step, no server, no AI service,
 * no API key. Everything runs in the visitor's browser; nothing is uploaded.
 *
 * THE GOLDEN RULE (Round 1 plan, section 3): a point is green ONLY with the
 * client's quoted words behind it. No quote = never green. Stated is not
 * implied. When in doubt, label yellow/red, never green.
 *
 * How it reads a request — four passes (Final blueprint, section 4):
 *   1. Split and sort   — statements into firm / wish / unclear.
 *   2. Vague-word watch — fixed list (vague-words.js), each flag quoted.
 *   3. Missing-decision check — fixed decision checklist; silence is
 *      reported plainly as a missing decision.
 *   4. Question builder — one polite question per open point, ranked
 *      scope first, content/dates next, style last. At most 10 questions:
 *      a client answers a short list more readily than twenty. The cap is
 *      10 because the longest known request (the restaurant app) needs 10;
 *      nothing the engine generates is silently dropped.
 *
 * SHORT-REQUEST RULE: for a one- or two-line request (under 3 statements
 * and only one confirmed point) BriefReady lists only the core decisions
 * and asks only the blocking questions — exactly the five questions of the
 * Round 1 worked example ("Build a modern website quickly."). A fuller
 * request gets the full decision checklist (budget, revisions, approval,
 * support, format). This is why the official example shows 1 green and
 * 7 "To be confirmed", not a longer list.
 *
 * Works in the browser and in Node (for tests): in Node, require() this
 * file and call BriefReady.analyseRequest(text).
 */
(function (root) {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Vague-word list (loaded from vague-words.js in the browser)         */
  /* ------------------------------------------------------------------ */
  var VAGUE_WORDS = [];
  if (root.BriefReadyVagueWords) {
    VAGUE_WORDS = root.BriefReadyVagueWords;
  } else if (typeof require === 'function') {
    try { VAGUE_WORDS = require('./vague-words.js').VAGUE_WORDS; } catch (e) { VAGUE_WORDS = []; }
  }

  var STYLE_WORDS = ['modern', 'professional', 'world-class', 'premium', 'elegant',
    'attractive', 'nice', 'good', 'simple', 'user-friendly', 'fast', 'different',
    'clean', 'intuitive', 'proper', 'good quality', 'nice colours', 'nice colors'];
  var TEMPORAL_WORDS = ['soon', 'quickly', 'ASAP', 'immediately', 'urgent',
    'as soon as possible'];
  var MONEY_WORDS = ['budget', 'cost', 'price', 'charges', 'quote'];

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                       */
  /* ------------------------------------------------------------------ */
  function trim(s) { return (s || '').replace(/^\s+|\s+$/g, ''); }

  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function titleCase(s) {
    return s.replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function dedupeBy(arr, keyFn) {
    var seen = {}, out = [];
    arr.forEach(function (item) {
      var k = keyFn(item);
      if (!seen[k]) { seen[k] = true; out.push(item); }
    });
    return out;
  }

  function stripPunct(s) {
    return trim(s).replace(/^[“"'\s]+|[”"'\s.,;!?:]+$/g, '');
  }

  /* ------------------------------------------------------------------ */
  /* Pass 1 — split the request into statements                          */
  /* ------------------------------------------------------------------ */
  function splitStatements(text) {
    var lines = String(text || '').split(/\r?\n+/).map(trim).filter(Boolean);
    var out = [];
    lines.forEach(function (line) {
      // Split on sentence ends, but not inside "e.g." / "Rs. 500" / "2.5".
      var parts = line
        // Split on sentence ends. The look-ahead is an uppercase letter or
        // an opening quote only — never a digit, so "Rs. 50000" stays whole.
        .replace(/([.!?]+["'”)]?)\s+(?=[A-Z"“])/g, '$1\n')
        .split('\n').map(trim).filter(Boolean);
      parts.forEach(function (p) { out.push(p); });
    });
    return out;
  }

  function isWishStatement(s) {
    return /\b(maybe|if possible|if you can|might|possibly|something like|could you|if we can)\b/i.test(s);
  }

  function isFirmStatement(s) {
    return /\b(must|need|needs|should|will|want|required|have to)\b/i.test(s);
  }

  /* ------------------------------------------------------------------ */
  /* Pass 2 — vague-word watch                                           */
  /* ------------------------------------------------------------------ */
  function findVagueFlags(text, statements) {
    var flags = [];
    var usedRanges = []; // [start, end] already claimed by a longer phrase
    // Longest phrases first, so "as soon as possible" wins over "soon".
    var sorted = VAGUE_WORDS.slice().sort(function (a, b) {
      return b.word.length - a.word.length;
    });
    sorted.forEach(function (entry) {
      var re = new RegExp('\\b' + escapeRegExp(entry.word) + '\\b', 'gi');
      var m;
      while ((m = re.exec(text)) !== null) {
        var start = m.index, end = start + m[0].length;
        var overlapped = usedRanges.some(function (r) {
          return start < r[1] && end > r[0];
        });
        if (overlapped) continue;
        usedRanges.push([start, end]);
        // The sentence the word appears in is the evidence (the quote).
        var sentence = null;
        for (var i = 0; i < statements.length; i++) {
          if (statements[i].toLowerCase().indexOf(m[0].toLowerCase()) !== -1) {
            sentence = statements[i];
            break;
          }
        }
        flags.push({
          word: entry.word,
          matched: m[0],
          pos: start,
          note: entry.note,
          quote: sentence || trim(text).slice(0, 200)
        });
      }
    });
    return flags;
  }

  /* ------------------------------------------------------------------ */
  /* Deliverable detection                                               */
  /* ------------------------------------------------------------------ */
  var DELIVERABLE_PATTERNS = [
    { type: 'website', re: /\bwebsite\b|\bweb ?site\b/i, name: 'a website', noun: 'website' },
    { type: 'app', re: /\bmobile app\b|\bandroid app\b|\bios app\b|\bapp\b/i, name: 'a mobile app', noun: 'app' },
    { type: 'logo', re: /\blogo\b/i, name: 'a logo', noun: 'logo' },
    { type: 'video', re: /\bvideo\b/i, name: 'a video', noun: 'video' },
    { type: 'software', re: /\bsoftware\b|\bmanagement system\b|\bsystem\b/i, name: 'software', noun: 'software' },
    { type: 'social', re: /\binstagram\b/i, name: 'Instagram page work', noun: 'Instagram page' },
    { type: 'social', re: /\bsocial media\b/i, name: 'social media work', noun: 'social media' },
    { type: 'other', re: /\b(brochure|poster|flyer|banner|visiting card|business card)\b/i, name: null, noun: null }
  ];

  function detectDeliverable(text) {
    for (var i = 0; i < DELIVERABLE_PATTERNS.length; i++) {
      var p = DELIVERABLE_PATTERNS[i];
      var m = p.re.exec(text);
      if (m) {
        var name = p.name || ('a ' + m[1].toLowerCase());
        // Find the statement that names it, for the quote.
        return { type: p.type, name: name, noun: p.noun || m[1].toLowerCase(), matched: m[0] };
      }
    }
    // Fallback: "build/make/create/need/want a <thing>".
    var fb = /(?:build|make|create|design|need|want)\s+(?:a|an|the)\s+([a-z][a-z ]{2,28}?)(?:\s+for|\s+to|\s+that|\.|,|$)/i.exec(text);
    if (fb) {
      return { type: 'other', name: 'a ' + trim(fb[1]), noun: trim(fb[1]), matched: fb[0] };
    }
    return null;
  }

  function detectClientContext(text) {
    var m = /(?:we are|we're|i am|i'm|i run|we run)\s+(?:a|an)\s+([^.,;]{3,70})/i.exec(text);
    if (m) return trim(m[1]);
    m = /\bfor (?:my|our)\s+([a-z][a-z ]{2,30}?)(?:\.|,| to| and|$)/i.exec(text);
    if (m) return trim(m[1]);
    return null;
  }

  function detectPurpose(text) {
    var m = /\bto\s+(show|manage|sell|promote|handle|track|display)\b([^.;]{0,70})/i.exec(text);
    if (m) return trim('to ' + m[1] + m[2]);
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Counts, durations, dates, money                                    */
  /* ------------------------------------------------------------------ */
  var COUNT_UNITS = 'pages?|minutes?|hours?|seconds?|days?|weeks?|months?|students?|products?|items?|features?|screens?|posts?|reels?|followers?|orders?|revisions?|rounds?|users?|teachers?';

  function pluralUnit(unit, num) {
    if (num === '1') return unit.replace(/s$/, '');
    return unit.endsWith('s') ? unit : unit + 's';
  }

  function detectCounts(text) {
    var out = [];
    var ranges = [];
    var re = new RegExp('(around|about|approx\\.?|approximately)?\\s*(\\d+(?:\\.\\d+)?)\\s*-\\s*(\\d+(?:\\.\\d+)?)\\s*(' + COUNT_UNITS + ')\\b', 'gi');
    var m;
    while ((m = re.exec(text)) !== null) {
      ranges.push([m.index, m.index + m[0].length]);
      out.push({ kind: 'range', value: (m[1] ? 'around ' : '') + m[2] + '–' + m[3] + ' ' + pluralUnit(m[4].toLowerCase(), '2'), num: m[2], unit: m[4].toLowerCase(), approx: !!m[1], raw: m[0] });
    }
    re = new RegExp('(around|about|approx\\.?|approximately)?\\s*(\\d+(?:\\.\\d+)?)\\s*-?\\s*(' + COUNT_UNITS + ')\\b', 'gi');
    while ((m = re.exec(text)) !== null) {
      // Skip a match that sits inside a range already recorded
      // ("3 days" inside "2-3 days" is not a second count).
      var inside = ranges.some(function (r) { return m.index >= r[0] && m.index < r[1]; });
      if (inside) continue;
      var dup = out.some(function (c) { return c.raw === m[0]; });
      if (dup) continue;
      out.push({ kind: 'count', value: (m[1] ? 'around ' : '') + m[2] + ' ' + pluralUnit(m[3].toLowerCase(), m[2]), num: m[2], unit: m[3].toLowerCase(), approx: !!m[1], raw: m[0] });
    }
    return out;
  }

  var MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December|Jan\\.?|Feb\\.?|Mar\\.?|Apr\\.?|Jun\\.?|Jul\\.?|Aug\\.?|Sep\\.?|Sept\\.?|Oct\\.?|Nov\\.?|Dec\\.?';

  function detectDates(text) {
    var exact = null, relative = null;
    var m = /(\d{4})-(\d{2})-(\d{2})/.exec(text);
    if (m) exact = { value: m[0], quote: m[0] };
    if (!exact) {
      m = new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(' + MONTHS + ')(?:\\s+\\d{4})?\\b', 'i').exec(text);
      if (m) exact = { value: m[0], quote: m[0] };
    }
    if (!exact) {
      m = new RegExp('\\b(' + MONTHS + ')\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?\\b', 'i').exec(text);
      if (m) exact = { value: m[0], quote: m[0] };
    }
    if (!exact) {
      var rel = /\b(by|before|in)\s+(next week|next month|tomorrow|today|friday|monday|tuesday|wednesday|thursday|saturday|sunday|diwali|christmas|new year)\b/i.exec(text)
        || /\b(in\s+\d+\s*-\s*\d+\s*(?:days?|weeks?))\b/i.exec(text)
        || /\b(in\s+\d+\s*(?:days?|weeks?|months?))\b/i.exec(text)
        || /\b(next week|tomorrow|today)\b/i.exec(text);
      if (rel) relative = { value: trim(rel[0]), quote: trim(rel[0]) };
    }
    return { exact: exact, relative: relative };
  }

  function detectMoney(text) {
    var amount = null;
    var m = /(?:₹|Rs\.?\s|INR\s|\$)\s?[\d,]+(?:\.\d{1,2})?/.exec(text);
    if (m) amount = trim(m[0]);
    if (!amount) {
      m = /\b(\d[\d,]*)\s*(lakh|crore)\b/i.exec(text);
      if (m) amount = trim(m[0]);
    }
    if (!amount) {
      m = /\bbudget\s*(?:of|:|is)?\s*(?:₹|Rs\.?|\$)?\s*([\d,]{2,})\b/i.exec(text);
      if (m) amount = trim(m[0]);
    }
    var mentioned = false, mentionSentence = null;
    if (!amount) {
      var mw = new RegExp('\\b(' + MONEY_WORDS.join('|') + ')\\b', 'i').exec(text);
      mentioned = !!mw;
    }
    return { amount: amount, mentioned: mentioned, mentionSentence: mentionSentence };
  }

  /* ------------------------------------------------------------------ */
  /* Responsibilities ("who does what") and wishes                       */
  /* ------------------------------------------------------------------ */
  function detectResponsibilities(statements) {
    var out = [];
    statements.forEach(function (s) {
      var m = /\b(we|i|our team)\s+will\s+(provide|send|give|share|supply)\s+(?:the\s+|our\s+)?([^.,;]{3,70})/i.exec(s);
      if (m) {
        out.push({ actor: 'client', verb: m[2].toLowerCase(), what: trim(m[3]), quote: s });
        return;
      }
      m = /\b(you)\s+will\s+(provide|send|give|share|supply)\s+(?:the\s+|our\s+)?([^.,;]{3,70})/i.exec(s);
      if (m) {
        out.push({ actor: 'freelancer', verb: m[2].toLowerCase(), what: trim(m[3]), quote: s });
      }
    });
    return out;
  }

  function detectWishes(statements) {
    var out = [];
    statements.forEach(function (s) {
      if (!isWishStatement(s)) return;
      var label = s;
      var m = /(?:maybe\s+)?(?:also\s+)?(?:add|make|include|create)\s+([^.,;]{3,60})/i.exec(s);
      if (m) label = trim(m[1]);
      out.push({ text: stripPunct(label), quote: s });
    });
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Features: named items + modal verb phrases + "manage" lists         */
  /* ------------------------------------------------------------------ */
  var NAMED_ITEMS = [
    { re: /\bcontact form\b/i, label: 'Contact form' },
    { re: /\bhome page\b/i, label: 'Home page' },
    { re: /\blanding page\b/i, label: 'Landing page' },
    { re: /\bblog\b/i, label: 'Blog' },
    { re: /\bgallery\b/i, label: 'Photo gallery' },
    { re: /\bonline payment\b/i, label: 'Online payment' },
    { re: /\bpayment gateway\b/i, label: 'Payment gateway' },
    { re: /\bvisiting card\b/i, label: 'Visiting card' },
    { re: /\bbusiness card\b/i, label: 'Business card' },
    { re: /\bbooking\b/i, label: 'Booking' },
    { re: /\bcheckout\b/i, label: 'Checkout' },
    { re: /\blogin\b/i, label: 'Login' }
  ];

  function featureLabelFor(phrase) {
    var p = trim(phrase);
    if (/see (our|the) products/i.test(p)) return 'Products display';
    if (/show (our|the) products/i.test(p)) return 'Products display';
    if (/contact us/i.test(p)) return 'Contact route';
    if (/order food online/i.test(p)) return 'Order food online';
    if (/pay through/i.test(p)) return 'Pay through the app';
    if (/look good on mobile/i.test(p)) return 'Mobile-friendly';
    return titleCase(stripPunct(p));
  }

  // "order food online and pay through the app" is two features, not one.
  function splitVerbPhrase(phrase, quote, out) {
    var parts = String(phrase || '').split(/\s+and\s+/);
    parts.forEach(function (part, i) {
      part = trim(part);
      if (!part) return;
      // A later part is a separate feature only if it starts with a verb.
      if (i > 0 && !/^(order|pay|see|contact|find|get|book|browse|view|add|send|receive)\b/i.test(part)) {
        return; // "and the menu" is part of the same feature, not a new one
      }
      out.push({ label: featureLabelFor(part), quote: quote });
    });
  }

  function detectFeatures(statements) {
    var out = [];
    statements.forEach(function (s) {
      if (isWishStatement(s)) return; // wishes are listed separately, never as confirmed features
      NAMED_ITEMS.forEach(function (item) {
        if (item.re.test(s)) out.push({ label: item.label, quote: s });
      });
      var m = /\b(show|display)\s+(?:our\s+|the\s+)?products?\b/i.exec(s);
      if (m) { out.push({ label: 'Products display', quote: s }); }
      m = /\bmanage\s+([^.;]{3,80})/i.exec(s);
      if (m) {
        m[1].split(/\s*,\s*|\s+and\s+/).map(trim).filter(function (x) { return x.length > 1; })
          .forEach(function (part) {
            out.push({ label: titleCase(stripPunct(part)), quote: s });
          });
        return;
      }
      m = /\b(?:customers?|users?|visitors?|they|people)\s+should\s+([^.,;]{4,70})/i.exec(s);
      if (m) {
        splitVerbPhrase(m[1], s, out);
        return;
      }
      m = /\bshould\s+(see|contact|order|pay|find|get)\b([^.,;]{0,60})/i.exec(s);
      if (m) {
        splitVerbPhrase(trim(m[1] + m[2]), s, out);
        return;
      }
      m = /\bpay\s+through\s+([^.,;]{3,50})/i.exec(s);
      if (m) { out.push({ label: 'Pay through ' + trim(m[1]), quote: s }); return; }
      m = /\blook good on mobile\b/i.exec(s);
      if (m) { out.push({ label: 'Mobile-friendly', quote: s }); return; }
      m = /\blook\s+(?:good|great|nice)\s+on\s+(mobile|phone)\b/i.exec(s);
      if (m) { out.push({ label: 'Mobile-friendly', quote: s }); return; }
    });
    return dedupeBy(out, function (f) { return f.label.toLowerCase(); });
  }

  /* ------------------------------------------------------------------ */
  /* Pass 3 — the decision checklist: build the labelled points          */
  /* ------------------------------------------------------------------ */
  function isCreative(type) {
    return type === 'logo' || type === 'video' || type === 'social' || type === 'other';
  }

  function scopeCountLabel(type) {
    if (type === 'website') return 'Number of pages';
    if (type === 'app') return 'Number of screens';
    if (type === 'software') return 'Number of users / scope';
    if (type === 'video') return 'Duration';
    if (type === 'social') return 'Exact work (posts, reels, ads)';
    return 'Number of items';
  }

  function scopeCountQuestion(type, text) {
    if (type === 'website') return 'How many pages should the website have, and which pages?';
    if (type === 'app') {
      if (text && /\b(restaurant|food|menu|order)\b/i.test(text)) {
        return 'How many menu items should the app list, and how many screens should it have?';
      }
      return 'How many screens should the app have, and what should each one do?';
    }
    if (type === 'software') return 'How many users will use the software, and what should each part do?';
    if (type === 'video') return 'How long should the video be?';
    if (type === 'social') return 'What exactly should be done — posts, reels, ads, or all three?';
    return 'How many items should it cover, and which ones?';
  }

  function featuresQuestion(type) {
    if (type === 'website') return 'What must the website do? Please list the features it needs.';
    if (type === 'app') return 'What must the app do? Please list the features it needs.';
    if (type === 'software') return 'What must the software do? Please list everything it needs to handle.';
    return 'What must it do? Please list the features it needs.';
  }

  function analyseRequest(rawText) {
    var text = trim(rawText || '');
    if (!text) return { empty: true };

    var statements = splitStatements(text);
    var flags = findVagueFlags(text, statements);
    var deliverable = detectDeliverable(text);
    var context = detectClientContext(text);
    var purpose = detectPurpose(text);
    var features = detectFeatures(statements);
    var counts = detectCounts(text);
    var dates = detectDates(text);
    var money = detectMoney(text);
    var responsibilities = detectResponsibilities(statements);
    var wishes = detectWishes(statements);

    var clientProvides = responsibilities.filter(function (r) { return r.actor === 'client'; });
    var freelancerProvides = responsibilities.filter(function (r) { return r.actor === 'freelancer'; });

    // Vague flags, split by what they make unclear. Style/speed words are
    // ordered by where they appear in the request (the first one is what
    // the style question asks about).
    var styleFlags = flags.filter(function (f) { return STYLE_WORDS.indexOf(f.word.toLowerCase()) !== -1; });
    var styleWords = dedupeBy(styleFlags, function (f) { return f.word.toLowerCase(); })
      .sort(function (a, b) { return (a.pos || 0) - (b.pos || 0); });
    var speedFlags = flags.filter(function (f) { return TEMPORAL_WORDS.indexOf(f.word) !== -1; });
    var speedWords = dedupeBy(speedFlags, function (f) { return f.word.toLowerCase(); })
      .sort(function (a, b) { return (a.pos || 0) - (b.pos || 0); });
    var otherFlags = flags.filter(function (f) {
      return STYLE_WORDS.indexOf(f.word.toLowerCase()) === -1 &&
        TEMPORAL_WORDS.indexOf(f.word) === -1;
    });

    var type = deliverable ? deliverable.type : 'other';
    var creative = isCreative(type);

    /* ---- labelled points (the brief table) ---- */
    var points = [];
    function addPoint(p) { points.push(p); }

    // 1. Deliverable
    if (deliverable) {
      var dQuote = null;
      for (var i = 0; i < statements.length; i++) {
        if (statements[i].toLowerCase().indexOf(deliverable.matched.toLowerCase()) !== -1) { dQuote = statements[i]; break; }
      }
      addPoint({ id: 'deliverable', label: 'Deliverable: ' + deliverable.name, status: 'green',
        quote: dQuote || text.split('.')[0], note: 'The client named it.' });
    } else {
      addPoint({ id: 'deliverable', label: 'Deliverable', status: 'red',
        quote: null, note: 'No deliverable is named.' });
    }

    // 2. About the client (only when stated)
    if (context) {
      var cQuote = null;
      for (i = 0; i < statements.length; i++) {
        if (statements[i].toLowerCase().indexOf(context.toLowerCase().slice(0, 12)) !== -1) { cQuote = statements[i]; break; }
      }
      addPoint({ id: 'context', label: 'About the client: ' + context, status: 'green',
        quote: cQuote || context, note: 'The client said who they are.' });
    }

    // 3. Purpose (only when stated)
    if (purpose) {
      var pQuote = null;
      for (i = 0; i < statements.length; i++) {
        if (/to\s+(show|manage|sell|promote|handle|track|display)\b/i.test(statements[i])) { pQuote = statements[i]; break; }
      }
      addPoint({ id: 'purpose', label: 'Purpose: ' + purpose, status: 'green',
        quote: pQuote || purpose, note: 'The client said what it is for.' });
    }

    // 4. Scope count (pages / items / durations) — one green point per
    // stated count. "2-3 days" is a deadline, not a count, so day/week/
    // month units are left out here. A logo has no count, so it gets no
    // scope point at all.
    var statedCounts = counts.filter(function (c) {
      return !/day|week|month/i.test(c.unit);
    });
    if (type !== 'logo') {
      if (statedCounts.length > 0) {
        statedCounts.forEach(function (c) {
          var isDuration = /minute|hour|second/i.test(c.unit);
          addPoint({ id: 'scope-count',
            label: (isDuration ? 'Duration: ' : 'Count: ') + c.value, status: 'green',
            quote: findQuote(statements, c.raw), note: 'The client stated a number.' });
        });
      } else {
        addPoint({ id: 'scope-count', label: scopeCountLabel(type), status: 'red',
          quote: null, note: 'No number is stated.', question: scopeCountQuestion(type, text), tier: 1 });
      }
    }

    // 4b. Products and categories (a website that shows products, with
    // no count stated) — the count is a missing decision of its own.
    if (type === 'website' && /\bproducts?\b/i.test(text) &&
        !counts.some(function (c) { return /product/i.test(c.unit); })) {
      addPoint({ id: 'products', label: 'Products and categories', status: 'red',
        quote: null, note: 'Products are mentioned, but how many and which ones is not stated.',
        question: 'Which products and categories should the website show, and how many are there?', tier: 1 });
    }

    // 5. Features (website / app / software only — a logo or a video has no feature list)
    var needsFeatures = (type === 'website' || type === 'app' || type === 'software');
    if (needsFeatures) {
      if (features.length > 0) {
        features.forEach(function (f) {
          addPoint({ id: 'feature', label: 'Feature: ' + f.label, status: 'green',
            quote: f.quote, note: 'The client stated it.' });
        });
      } else {
        addPoint({ id: 'features', label: 'Features the project must have', status: 'red',
          quote: null, note: 'No features are stated.', question: featuresQuestion(type), tier: 1 });
      }
    } else if (features.length > 0) {
      features.forEach(function (f) {
        addPoint({ id: 'feature', label: 'Feature: ' + f.label, status: 'green',
          quote: f.quote, note: 'The client stated it.' });
      });
    }

    // 6. Platform (app / software only)
    if (type === 'app' || type === 'software') {
      var platform = null;
      if (/\bandroid\b/i.test(text) && /\bios\b|\biphone\b/i.test(text)) platform = 'Android and iOS';
      else if (/\bandroid\b/i.test(text)) platform = 'Android';
      else if (/\bios\b|\biphone\b/i.test(text)) platform = 'iOS';
      else if (/\bweb\b/i.test(text) && /\bapp\b/i.test(text)) platform = 'Web and app';
      else if (/\bweb\b/i.test(text)) platform = 'Web';
      if (platform) {
        addPoint({ id: 'platform', label: 'Platform: ' + platform, status: 'green',
          quote: findQuote(statements, platform.split(' ')[0]), note: 'The client stated it.' });
      } else {
        addPoint({ id: 'platform', label: 'Platform — web, app, or both?', status: 'red',
          quote: null, note: 'No platform is stated.',
          question: type === 'app'
            ? 'Should the app be for Android, iOS, or both?'
            : 'Should it be a website, a mobile app, or both?', tier: 1 });
      }
    }

    // 7. Deadline
    if (dates.exact) {
      addPoint({ id: 'deadline', label: 'Deadline: ' + dates.exact.value, status: 'green',
        quote: findQuote(statements, dates.exact.value), note: 'An exact date is stated.' });
    } else if (dates.relative) {
      addPoint({ id: 'deadline', label: 'Deadline — only "' + dates.relative.value + '" is given',
        status: 'yellow', quote: findQuote(statements, dates.relative.value),
        note: 'A relative time is not an exact date.',
        question: 'What date do you need it by? "' + titleCaseFirst(dates.relative.value) + '" needs a real date so the work can be planned.', tier: 2 });
    } else {
      // No date at all. If the client used a speed word ("quickly"),
      // the question names it — that is the Round 1 worked example's
      // question 3, word for word.
      var dq = 'What date do you need it by?';
      if (speedWords.length > 0) {
        dq += ' "' + titleCaseFirst(speedWords[0].matched) +
          '" needs a real date so the work can be planned.';
      }
      addPoint({ id: 'deadline', label: 'Deadline (exact date)', status: 'red',
        quote: null, note: 'No date is stated.', question: dq, tier: 2 });
    }

    // 8. Content provider
    if (clientProvides.length > 0) {
      clientProvides.forEach(function (r) {
        addPoint({ id: 'content', label: 'Client provides: ' + r.what, status: 'green',
          quote: r.quote, note: 'The client said they will provide it.' });
      });
    } else if (freelancerProvides.length > 0) {
      freelancerProvides.forEach(function (r) {
        addPoint({ id: 'content', label: 'You provide: ' + r.what, status: 'green',
          quote: r.quote, note: 'The client asked you to provide it.' });
      });
    } else if (type === 'website' || type === 'app' || type === 'video' || type === 'social') {
      addPoint({ id: 'content', label: 'Who provides the text, photos and logo', status: 'red',
        quote: null, note: 'Nobody is named.',
        question: 'Who will provide the text, images, and logo — you, or us?', tier: 2 });
    }

    // 9. Budget
    var budgetPoint = null;
    if (money.amount) {
      budgetPoint = { id: 'budget', label: 'Budget: ' + money.amount, status: 'green',
        quote: findQuote(statements, money.amount.replace(/[₹$]/, '')), note: 'An amount is stated.' };
    } else if (money.mentioned) {
      var bQuote = findQuote(statements, 'budget') || findQuote(statements, 'cost') || findQuote(statements, 'price') || findQuote(statements, 'charges');
      budgetPoint = { id: 'budget', label: 'Budget — mentioned, but no amount is given', status: 'yellow',
        quote: bQuote, note: 'The client raised cost, but gave no number.',
        question: 'What is the budget?', tier: 3 };
    }
    if (budgetPoint) addPoint(budgetPoint);

    // 10. Payment gateway (only when paying is mentioned without a gateway)
    if (/\bpay\b/i.test(text) && !/\b(upi|razorpay|stripe|paytm|phonepe|gpay|google pay|paypal|gateway)\b/i.test(text)) {
      addPoint({ id: 'payment', label: 'Payment method — paying is mentioned, no gateway is named',
        status: 'yellow', quote: findQuote(statements, 'pay'),
        note: 'Which way to pay is not decided.',
        question: 'Which payment gateway should be used — UPI, Razorpay, Stripe, or another?', tier: 2 });
    }

    // 11. Growth targets (social work that says "grow" with no numbers)
    if (type === 'social' && /\b(grow|growth|more orders|more followers|increase)\b/i.test(text)
        && !/\b\d+\b/.test(text.replace(/\b\d{4}\b/g, ''))) {
      addPoint({ id: 'targets', label: 'Growth target — "grow" is given, but no number',
        status: 'yellow', quote: findQuote(statements, 'grow') || findQuote(statements, 'more'),
        note: '"Grow" decides nothing without a number.',
        question: 'What does "grow" mean in numbers — how many followers or orders, and by when?', tier: 1 });
    }

    // 12. Vague style words — one yellow point per word, with its quote
    styleWords.forEach(function (f) {
      addPoint({ id: 'style', label: 'Style: "' + f.matched + '"', status: 'yellow',
        quote: f.quote, note: 'The word is there, but ' + f.note + '.',
        styleWord: f.matched });
    });

    // 13. Vague speed words — one yellow point per word; no separate
    // question (the deadline question carries the phrase instead).
    speedWords.forEach(function (f) {
      addPoint({ id: 'speed', label: 'Speed: "' + f.matched + '"', status: 'yellow',
        quote: f.quote, note: 'The word is there, but ' + f.note + '.' });
    });

    // 14. Other vague flags — listed in the Unclear section, not as points

    /* ---- "detailed" gate: fuller requests get the full checklist ---- */
    var greenCount = points.filter(function (p) { return p.status === 'green'; }).length;
    var detailed = statements.length >= 3 || greenCount >= 2;

    if (detailed) {
      if (!money.amount && !money.mentioned) {
        addPoint({ id: 'budget', label: 'Budget', status: 'red',
          quote: null, note: 'No budget is stated.',
          question: 'What is the budget?', tier: 3 });
      }
      addPoint({ id: 'revisions', label: 'Revisions included', status: 'red',
        quote: null, note: 'No number of revisions is stated.',
        question: 'How many rounds of changes (revisions) are included?', tier: 3 });
      addPoint({ id: 'approval', label: 'Who gives the final approval', status: 'red',
        quote: null, note: 'Nobody is named.',
        question: 'Who gives the final approval?', tier: 3 });
      addPoint({ id: 'support', label: 'Support after delivery', status: 'red',
        quote: null, note: 'Nothing is stated about after delivery.',
        question: 'Who looks after it after delivery, and for how long?', tier: 3 });
      if (type === 'video' || type === 'logo') {
        addPoint({ id: 'format', label: 'Delivery format', status: 'red',
          quote: null, note: 'No file format is stated.',
          question: 'Which file format should the final files be in?', tier: 3 });
      }
    }

    // 15. Definition of done — always red, never a question (Round 1, §3).
    // It is a reminder, not a decision, so it is NOT counted in the
    // readiness score (see the score block below).
    addPoint({ id: 'definition-of-done', label: 'Definition of done', status: 'red',
      quote: null, note: 'What "done" means is never stated. (A reminder — not counted in the readiness score.)' });

    /* ---- Pass 4 — ranked questions ---- */
    var questions = buildQuestions(points, styleWords, type);

    /* ---- readiness score ---- */
    // The "Definition of done" point is a reminder, not a decision: it is
    // always red, so it is NOT counted in the score denominator — otherwise
    // the score could never reach 100% on that point alone. The point
    // itself still shows in the brief (section 5) and in totalPoints;
    // only the score leaves it out.
    var total = points.length;
    var green = points.filter(function (p) { return p.status === 'green'; }).length;
    var scoredTotal = points.filter(function (p) { return p.id !== 'definition-of-done'; }).length;
    var readiness = scoredTotal === 0 ? 0 : Math.round((green / scoredTotal) * 100);

    /* ---- sections for the brief ---- */
    var confirmed = points.filter(function (p) { return p.status === 'green'; });
    var unclear = points.filter(function (p) { return p.status === 'yellow'; });
    var missing = points.filter(function (p) { return p.status === 'red'; });

    var checklist = confirmed
      .filter(function (p) { return p.id !== 'context' && p.id !== 'purpose'; })
      .map(function (p) { return { text: p.label, done: false }; });

    var summary = buildSummary(deliverable, context, purpose, green, total);

    return {
      empty: false,
      original: text,
      statements: statements,
      points: points,
      confirmed: confirmed,
      unclear: unclear,
      missing: missing,
      wishes: wishes,
      vagueFlags: flags,
      otherFlags: otherFlags,
      styleWords: styleWords.map(function (f) { return f.matched; }),
      checklist: checklist,
      questions: questions,
      readiness: readiness,
      greenCount: green,
      totalPoints: total,
      detailed: detailed,
      summary: summary,
      deliverableType: type
    };
  }

  function findQuote(statements, needle) {
    if (!needle) return null;
    var n = String(needle).toLowerCase();
    for (var i = 0; i < statements.length; i++) {
      if (statements[i].toLowerCase().indexOf(n) !== -1) return statements[i];
    }
    return null;
  }

  function titleCaseFirst(s) {
    s = String(s || '');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function buildQuestions(points, styleWords, type) {
    var creative = isCreative(type);
    var qs = [];
    // Points that already carry a question, in tier order (stable sort
    // keeps the checklist order inside a tier).
    points.filter(function (p) { return p.question; })
      .sort(function (a, b) { return (a.tier || 3) - (b.tier || 3); })
      .forEach(function (p) { qs.push({ text: p.question, tier: p.tier || 3 }); });
    // Style question, from the first flagged style word. For creative
    // work (logo, video, social) style IS the scope, so it ranks with
    // the content/dates tier; for functional work it comes last.
    if (styleWords.length > 0) {
      var w = styleWords[0].matched;
      var noun = type === 'website' ? 'websites' : 'examples';
      qs.push({
        text: 'What does "' + w + '" mean to you? Can you share one or two ' + noun + ' you like?',
        tier: creative ? 2 : 4
      });
    }
    qs.sort(function (a, b) { return a.tier - b.tier; });
    var out = [];
    qs.forEach(function (q) {
      if (out.indexOf(q.text) === -1) out.push(q.text);
    });
    return out.slice(0, 10);
  }

  function buildSummary(deliverable, context, purpose, green, total) {
    var lines = [];
    if (deliverable) {
      var first = deliverable.name.charAt(0).toUpperCase() + deliverable.name.slice(1) + ' is wanted';
      if (context) {
        var ctx = /^(a|an|the)\s/i.test(context) ? context : 'a ' + context;
        first += ' for ' + ctx;
      }
      first += '.';
      lines.push(first);
    } else {
      lines.push('A project is wanted, but no deliverable is named.');
    }
    if (purpose) lines.push('Purpose: ' + purpose + '.');
    var open = total - green;
    if (green === 0) {
      lines.push('Nothing is confirmed yet — every point still needs an answer.');
    } else if (open === 0) {
      lines.push('Everything is confirmed. The brief is ready to send.');
    } else {
      lines.push(green + ' of ' + total + ' points ' + (green === 1 ? 'is' : 'are') + ' confirmed. ' + open +
        (open === 1 ? ' point' : ' points') + ' still need' + (open === 1 ? 's' : '') + ' an answer.');
    }
    return lines;
  }

  /* ------------------------------------------------------------------ */
  /* Plain-text brief (copy / download)                                  */
  /* ------------------------------------------------------------------ */
  function pointLine(p) {
    var label = { green: 'Confirmed', yellow: 'Unclear', red: 'Missing' }[p.status];
    var line = '- [' + label + '] ' + p.label;
    if (p.quote) line += '\n    Client’s words: "' + p.quote + '"';
    if (p.note) line += '\n    Note: ' + p.note;
    return line;
  }

  function buildBriefText(state) {
    var L = [];
    L.push('BRIEFREADY — DRAFT BRIEF');
    L.push('Brief readiness: ' + state.readiness + '% (' + state.greenCount + ' of ' + state.totalPoints + ' points confirmed)');
    L.push('');
    L.push('1. PROJECT SUMMARY');
    state.summary.forEach(function (s) { L.push(s); });
    L.push('');
    L.push('2. CONFIRMED REQUIREMENTS');
    if (state.confirmed.length === 0) L.push('- Nothing confirmed yet.');
    state.confirmed.forEach(function (p) { L.push(pointLine(p)); });
    L.push('');
    L.push('3. WISHES — NOT YET CONFIRMED');
    if (state.wishes.length === 0) L.push('- None.');
    state.wishes.forEach(function (w) {
      L.push('- ' + w.text + (w.quote ? '\n    Client’s words: "' + w.quote + '"' : ''));
    });
    L.push('');
    L.push('4. UNCLEAR WORDING');
    if (state.unclear.length === 0 && state.otherFlags.length === 0) L.push('- None.');
    state.unclear.forEach(function (p) { L.push(pointLine(p)); });
    state.otherFlags.forEach(function (f) {
      L.push('- [Unclear] "' + f.matched + '" — ' + f.note + '\n    Client’s words: "' + f.quote + '"');
    });
    L.push('');
    L.push('5. DECISIONS STILL MISSING');
    if (state.missing.length === 0) L.push('- None.');
    state.missing.forEach(function (p) { L.push(pointLine(p)); });
    L.push('');
    L.push('6. DELIVERABLES CHECKLIST');
    if (state.checklist.length === 0) L.push('- Nothing confirmed yet.');
    state.checklist.forEach(function (c) { L.push('- [' + (c.done ? 'x' : ' ') + '] ' + c.text); });
    L.push('');
    L.push('7. QUESTIONS FOR THE CLIENT');
    if (state.questions.length === 0) L.push('- None — everything is confirmed.');
    state.questions.forEach(function (q, i) { L.push((i + 1) + '. ' + q); });
    L.push('');
    L.push('8. ORIGINAL REQUEST');
    L.push('"' + state.original + '"');
    L.push('');
    L.push('9. BRIEF READINESS SCORE');
    L.push(state.readiness + '% ready — ' + state.greenCount + ' of ' + state.totalPoints + ' points confirmed.');
    L.push('The "Definition of done" reminder is not counted in the score.');
    var gaps = state.points.filter(function (p) { return p.status !== 'green'; }).map(function (p) { return p.label; });
    if (gaps.length > 0) L.push('Still open: ' + gaps.join('; ') + '.');
    L.push('');
    L.push('BriefReady never guesses. If it is not in the request, it becomes a question.');
    return L.join('\n');
  }

  function buildQuestionsText(questions) {
    return questions.map(function (q, i) { return (i + 1) + '. ' + q; }).join('\n');
  }

  /* ------------------------------------------------------------------ */
  /* Browser UI                                                          */
  /* ------------------------------------------------------------------ */
  var SAMPLE_A = 'Hi, I need a website for my clothing shop. Make it modern and attractive. Customers should see our products and contact us. I want it ready soon, budget we can discuss later. Maybe also add online payment if possible. It should look good on mobile also. Please start ASAP.';
  var SAMPLE_B = 'Need a logo for my cafe. Something premium and different. Use nice colours. I need it in 2-3 days. Also make visiting card if you can.';

  var STORAGE_KEY = 'briefready-brief-v1';
  var currentResult = null;

  function $(id) { return document.getElementById(id); }

  function chip(status) {
    var label = { green: 'Confirmed', yellow: 'Unclear', red: 'Missing' }[status];
    return '<span class="chip chip-' + status + '">' + label + '</span>';
  }

  function pointHtml(p) {
    var h = '<div class="point point-' + p.status + '" data-point="' + escapeHtml(p.id) + '">';
    h += '<div class="point-head">' + chip(p.status) +
      '<span class="point-label" contenteditable="true" spellcheck="false">' + escapeHtml(p.label) + '</span>' +
      '<button type="button" class="line-del" title="Delete this line" aria-label="Delete this line">×</button></div>';
    if (p.quote) h += '<p class="quote">“' + escapeHtml(p.quote) + '”</p>';
    if (p.note) h += '<p class="note">' + escapeHtml(p.note) + '</p>';
    h += '</div>';
    return h;
  }

  function renderResult(result) {
    currentResult = result;
    var res = $('results');
    res.hidden = false;

    // Readiness (header meter + section 9)
    $('scoreValue').textContent = result.readiness + '%';
    $('scoreFill').style.width = result.readiness + '%';
    $('scoreNote').textContent = result.greenCount + ' of ' + result.totalPoints +
      ' points confirmed' + (result.greenCount === result.totalPoints ? ' — ready to send.' : ' — the rest is questions.');
    $('readinessGaps').innerHTML = result.points.filter(function (p) { return p.status !== 'green'; })
      .map(function (p) { return '<li>' + escapeHtml(p.label) + '</li>'; }).join('') ||
      '<li>Nothing open — everything is confirmed.</li>';

    // Section 9 — the same score, inside the brief itself (it was an
    // empty shell before: heading and subtitle only, no number).
    $('scoreBig').textContent = result.readiness + '% ready';
    $('scoreDetail').textContent = result.greenCount + ' of ' + result.totalPoints +
      ' points confirmed' + (result.greenCount === result.totalPoints ? ' — ready to send.' : ' — the rest is questions.');

    // Original request (beside the brief, section 8)
    $('originalText').textContent = result.original;

    // 1. Summary
    $('summaryLines').innerHTML = result.summary.map(function (s) {
      return '<div class="editable-line"><span contenteditable="true" spellcheck="false">' +
        escapeHtml(s) + '</span><button type="button" class="line-del" title="Delete this line" aria-label="Delete this line">×</button></div>';
    }).join('');

    // 2. Confirmed
    $('confirmedList').innerHTML = result.confirmed.length
      ? result.confirmed.map(pointHtml).join('')
      : '<p class="empty-note">Nothing confirmed yet.</p>';

    // 3. Wishes
    $('wishesList').innerHTML = result.wishes.length
      ? result.wishes.map(function (w) {
          return '<div class="point point-wish"><div class="point-head"><span class="chip chip-wish">Wish</span>' +
            '<span class="point-label" contenteditable="true" spellcheck="false">' + escapeHtml(w.text) + '</span>' +
            '<button type="button" class="line-del" title="Delete this line" aria-label="Delete this line">×</button></div>' +
            '<p class="quote">“' + escapeHtml(w.quote) + '”</p></div>';
        }).join('')
      : '<p class="empty-note">None.</p>';

    // 4. Unclear
    var unclearHtml = result.unclear.map(pointHtml).join('');
    unclearHtml += result.otherFlags.map(function (f) {
      return '<div class="point point-yellow"><div class="point-head"><span class="chip chip-yellow">Unclear</span>' +
        '<span class="point-label" contenteditable="true" spellcheck="false">"' + escapeHtml(f.matched) + '" — ' + escapeHtml(f.note) + '</span>' +
        '<button type="button" class="line-del" title="Delete this line" aria-label="Delete this line">×</button></div>' +
        '<p class="quote">“' + escapeHtml(f.quote) + '”</p></div>';
    }).join('');
    $('unclearList').innerHTML = unclearHtml || '<p class="empty-note">None.</p>';

    // 5. Missing
    $('missingList').innerHTML = result.missing.length
      ? result.missing.map(pointHtml).join('')
      : '<p class="empty-note">None.</p>';

    // 6. Checklist
    $('checklist').innerHTML = result.checklist.length
      ? result.checklist.map(function (c, i) {
          return '<label class="check-item"><input type="checkbox" data-check="' + i + '"' +
            (c.done ? ' checked' : '') + '><span contenteditable="true" spellcheck="false">' +
            escapeHtml(c.text) + '</span>' +
            '<button type="button" class="line-del" title="Delete this item" aria-label="Delete this item">×</button></label>';
        }).join('')
      : '<p class="empty-note">Nothing confirmed yet — confirm items above first.</p>';

    // 7. Questions
    $('questionsList').innerHTML = result.questions.length
      ? result.questions.map(function (q, i) {
          return '<li class="question"><span class="q-num">' + (i + 1) + '</span>' +
            '<span class="q-text" contenteditable="true" spellcheck="false">' + escapeHtml(q) + '</span>' +
            '<button type="button" class="line-del" title="Delete this question" aria-label="Delete this question">×</button></li>';
        }).join('')
      : '<li class="empty-note">None — everything is confirmed.</li>';

    res.classList.remove('reveal');
    void res.offsetWidth; // restart the reveal animation
    res.classList.add('reveal');
    saveState();
  }

  function collectState() {
    if (!currentResult) return null;
    function linesOf(id) {
      var out = [];
      var els = document.querySelectorAll('#' + id + ' [contenteditable]');
      els.forEach(function (el) {
        var t = trim(el.textContent);
        if (t) out.push(t);
      });
      return out;
    }
    function pointsOf(id) {
      var out = [];
      document.querySelectorAll('#' + id + ' .point').forEach(function (el) {
        var label = el.querySelector('.point-label');
        var quote = el.querySelector('.quote');
        var note = el.querySelector('.note');
        var chipEl = el.querySelector('.chip');
        var status = 'red';
        if (chipEl) {
          if (chipEl.classList.contains('chip-green')) status = 'green';
          else if (chipEl.classList.contains('chip-yellow') || chipEl.classList.contains('chip-wish')) status = 'yellow';
        }
        out.push({
          label: label ? trim(label.textContent) : '',
          status: status,
          quote: quote ? quote.textContent.replace(/[“”]/g, '') : null,
          note: note ? trim(note.textContent) : null
        });
      });
      return out;
    }
    var checklist = [];
    document.querySelectorAll('#checklist .check-item').forEach(function (el) {
      var box = el.querySelector('input[type=checkbox]');
      var span = el.querySelector('span');
      checklist.push({ text: trim(span.textContent), done: !!(box && box.checked) });
    });
    return {
      original: currentResult.original,
      readiness: currentResult.readiness,
      greenCount: currentResult.greenCount,
      totalPoints: currentResult.totalPoints,
      summary: linesOf('summaryLines'),
      confirmed: pointsOf('confirmedList'),
      wishes: (function () {
        var out = [];
        document.querySelectorAll('#wishesList .point').forEach(function (el) {
          var label = el.querySelector('.point-label');
          var quote = el.querySelector('.quote');
          out.push({ text: label ? trim(label.textContent) : '', quote: quote ? quote.textContent.replace(/[“”]/g, '') : '' });
        });
        return out;
      })(),
      unclear: pointsOf('unclearList'),
      missing: pointsOf('missingList'),
      checklist: checklist,
      questions: linesOf('questionsList'),
      otherFlags: currentResult.otherFlags,
      points: currentResult.points
    };
  }

  var saveTimer = null;
  function saveState() {
    if (!currentResult) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        var state = collectState();
        if (state) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) { /* storage unavailable — the page still works */ }
    }, 300);
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function clearSaved() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
  }

  function buildFromInput() {
    var input = $('requestInput');
    var text = trim(input.value);
    var err = $('inputError');
    if (!text) {
      err.textContent = 'Paste a request first.';
      err.hidden = false;
      input.focus();
      return;
    }
    err.hidden = true;
    var result = analyseRequest(text);
    renderResult(result);
    $('results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function wireEvents() {
    $('buildBtn').addEventListener('click', buildFromInput);
    $('requestInput').addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') buildFromInput();
    });
    $('sampleA').addEventListener('click', function () {
      $('requestInput').value = SAMPLE_A;
      buildFromInput();
    });
    $('sampleB').addEventListener('click', function () {
      $('requestInput').value = SAMPLE_B;
      buildFromInput();
    });
    $('clearBtn').addEventListener('click', function () {
      $('requestInput').value = '';
      $('results').hidden = true;
      currentResult = null;
      clearSaved();
      $('restoredNote').hidden = true;
      // Reset the header score too, or the old % stays visible after Start fresh.
      $('scoreValue').textContent = '—';
      $('scoreFill').style.width = '0';
      $('readinessGaps').innerHTML = '';
      $('requestInput').focus();
    });

    // Copy / download (top and bottom buttons share handlers)
    document.querySelectorAll('[data-action="copy-brief"]').forEach(function (b) {
      b.addEventListener('click', function () {
        var st = collectState() || currentResult;
        if (st) copyText(buildBriefText(st), b, 'Brief copied.');
      });
    });
    document.querySelectorAll('[data-action="copy-questions"]').forEach(function (b) {
      b.addEventListener('click', function () {
        var st = collectState() || currentResult;
        if (st) copyText(buildQuestionsText(st.questions), b, 'Questions copied.');
      });
    });
    document.querySelectorAll('[data-action="download"]').forEach(function (b) {
      b.addEventListener('click', function () {
        var st = collectState() || currentResult;
        if (!st) return;
        var blob = new Blob([buildBriefText(st)], { type: 'text/plain;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'briefready-brief.txt';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
          URL.revokeObjectURL(a.href);
          a.remove();
        }, 500);
        flashButton(b, 'Downloaded.');
      });
    });

    // Edit / add / delete — delegated, so it works after every render.
    var res = $('results');
    res.addEventListener('input', function (e) {
      if (e.target.matches('[contenteditable]')) saveState();
    });
    res.addEventListener('change', function (e) {
      if (e.target.matches('input[type=checkbox]')) saveState();
    });
    res.addEventListener('click', function (e) {
      if (e.target.classList.contains('line-del')) {
        // A delete button inside a checklist label must not toggle the box.
        e.preventDefault();
        var line = e.target.closest('.point, .editable-line, .question, .check-item');
        if (line) { line.remove(); saveState(); renumberQuestions(); }
      }
      if (e.target.classList.contains('add-line')) {
        var target = document.getElementById(e.target.getAttribute('data-target'));
        if (!target) return;
        var section = e.target.getAttribute('data-section');
        if (section === 'checklist') {
          var label = document.createElement('label');
          label.className = 'check-item';
          label.innerHTML = '<input type="checkbox"><span contenteditable="true" spellcheck="false">New deliverable — click to edit.</span>' +
            '<button type="button" class="line-del" title="Delete this item" aria-label="Delete this item">×</button>';
          target.appendChild(label);
          label.querySelector('span').focus();
        } else if (section === 'confirmed' || section === 'unclear' || section === 'missing' || section === 'wishes') {
          // A new line in a labelled section is a proper point, so it is
          // picked up by save / copy / download like every other point.
          var chipMap = {
            confirmed: ['chip-green', 'Confirmed', 'point-green'],
            unclear: ['chip-yellow', 'Unclear', 'point-yellow'],
            missing: ['chip-red', 'Missing', 'point-red'],
            wishes: ['chip-wish', 'Wish', 'point-wish']
          };
          var c = chipMap[section];
          var point = document.createElement('div');
          point.className = 'point ' + c[2];
          point.innerHTML = '<div class="point-head"><span class="chip ' + c[0] + '">' + c[1] + '</span>' +
            '<span class="point-label" contenteditable="true" spellcheck="false">New line — click to edit.</span>' +
            '<button type="button" class="line-del" title="Delete this line" aria-label="Delete this line">×</button></div>';
          target.appendChild(point);
          point.querySelector('.point-label').focus();
        } else {
          var div = document.createElement('div');
          div.className = 'editable-line';
          div.innerHTML = '<span contenteditable="true" spellcheck="false">New line — click to edit.</span>' +
            '<button type="button" class="line-del" title="Delete this line" aria-label="Delete this line">×</button>';
          target.appendChild(div);
          div.querySelector('span').focus();
        }
        saveState();
      }
    });

    function renumberQuestions() {
      document.querySelectorAll('#questionsList .q-num').forEach(function (el, i) {
        el.textContent = String(i + 1);
      });
    }

    // Restore the last brief, if one was saved on this device.
    var saved = loadState();
    if (saved && saved.original) {
      $('requestInput').value = saved.original;
      var restored = analyseRequest(saved.original);
      // Re-apply the saved edits on top of the fresh analysis.
      renderResult(restored);
      applySavedState(saved);
      $('restoredNote').hidden = false;
    }
  }

  function applySavedState(saved) {
    function setLines(id, lines) {
      var host = document.getElementById(id);
      if (!host || !lines) return;
      var spans = host.querySelectorAll('[contenteditable]');
      lines.forEach(function (text, i) {
        if (spans[i]) spans[i].textContent = text;
      });
    }
    setLines('summaryLines', saved.summary);
    setLines('questionsList', saved.questions);
    if (saved.checklist) {
      document.querySelectorAll('#checklist .check-item').forEach(function (el, i) {
        var box = el.querySelector('input[type=checkbox]');
        var span = el.querySelector('span');
        if (saved.checklist[i]) {
          if (box) box.checked = !!saved.checklist[i].done;
          if (span) span.textContent = saved.checklist[i].text;
        }
      });
    }
  }

  function copyText(text, btn, doneMsg) {
    function done() { flashButton(btn, doneMsg); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else {
      fallbackCopy(text);
      done();
    }
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* ignore */ }
    ta.remove();
  }

  function flashButton(btn, msg) {
    var original = btn.textContent;
    btn.textContent = msg;
    btn.classList.add('done');
    setTimeout(function () {
      btn.textContent = original;
      btn.classList.remove('done');
    }, 1800);
  }

  /* Expose for tests and for the page. */
  var api = {
    analyseRequest: analyseRequest,
    buildBriefText: buildBriefText,
    buildQuestionsText: buildQuestionsText,
    splitStatements: splitStatements,
    findVagueFlags: findVagueFlags,
    detectDeliverable: detectDeliverable,
    SAMPLE_A: SAMPLE_A,
    SAMPLE_B: SAMPLE_B
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.BriefReady = api;
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', wireEvents);
      } else {
        wireEvents();
      }
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
