/**
 * ClarityFlow — Deterministic Evidence-First Analysis Engine
 * ------------------------------------------------------------------
 * Pure client-side NLP/regex extraction with a strict Quote Verification
 * Guardrail. Never invents page counts, features, budgets, deadlines,
 * or owners. Every Confirmed or Unclear item carries an exact verbatim
 * substring quote from `original_request`.
 *
 * Extension point: `analyzeRequest` is intentionally decoupled from UI
 * state so an optional backend/Gemini API analyzer (`analyzeWithGemini`)
 * can be swapped in behind the same output contract & guardrail later.
 */

export const TBC = 'To be confirmed';

const createId = (prefix, idx) => `${prefix}-${idx}`;

/**
 * Returns the exact verbatim slice from `text` matching `phrase`
 * (case-insensitive), or `null` if not found.
 */
function findExactSlice(text, phrase, fromIndex = 0) {
  if (!text || !phrase) return null;
  const lowerText = text.toLowerCase();
  const lowerPhrase = phrase.toLowerCase();
  const index = lowerText.indexOf(lowerPhrase, fromIndex);
  if (index === -1) return null;
  return {
    quote: text.slice(index, index + phrase.length),
    start: index,
    end: index + phrase.length,
  };
}

/**
 * Runs a regex globally against `text` and returns exact character matches.
 */
function matchAllExact(text, regex) {
  const flags = regex.flags.includes('g') ? regex.flags : `${regex.flags}g`;
  const re = new RegExp(regex.source, flags);
  const results = [];
  let match;
  while ((match = re.exec(text)) !== null) {
    if (match[0].length === 0) {
      re.lastIndex += 1;
      continue;
    }
    const raw = match[0];
    const leadingTrim = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    const start = match.index + leadingTrim;
    results.push({
      quote: text.slice(start, start + trimmed.length),
      start,
      end: start + trimmed.length,
      groups: match.groups || {},
    });
  }
  return results;
}

/**
 * Deduplicates matches that overlap or point to the exact same span.
 */
function overlapsRange(ranges, start, end) {
  return ranges.some((r) => start < r.end && end > r.start);
}

/**
 * Strict Quote Verification Guardrail.
 * Ensures every `evidence` (and optional `secondary_evidence`) exists
 * verbatim inside `originalText` (case-insensitive check).
 */
export function verifyQuote(originalText, quote) {
  if (!originalText || typeof quote !== 'string' || !quote.trim()) {
    return { valid: false, canonicalQuote: null };
  }
  const found = findExactSlice(originalText, quote.trim());
  if (!found) {
    return { valid: false, canonicalQuote: null };
  }
  return { valid: true, canonicalQuote: found.quote };
}

export function enforceQuoteGuardrail(originalText, items) {
  const verified = [];
  let rejectedCount = 0;
  let checkedCount = 0;

  for (const item of items) {
    checkedCount += 1;
    const primary = verifyQuote(originalText, item.evidence);
    if (!primary.valid) {
      rejectedCount += 1;
      continue;
    }
    const updated = { ...item, evidence: primary.canonicalQuote, verified: true };

    if (item.secondary_evidence) {
      checkedCount += 1;
      const secondary = verifyQuote(originalText, item.secondary_evidence);
      if (!secondary.valid) {
        rejectedCount += 1;
        delete updated.secondary_evidence;
      } else {
        updated.secondary_evidence = secondary.canonicalQuote;
      }
    }

    verified.push(updated);
  }

  return {
    verified,
    stats: {
      checked: checkedCount,
      verified: checkedCount - rejectedCount,
      rejected: rejectedCount,
    },
  };
}

/**
 * Validates raw pasted client request before running extraction.
 */
export function validateRequestInput(rawText) {
  const trimmed = (rawText ?? '').trim();
  if (!trimmed) {
    return {
      valid: false,
      code: 'EMPTY',
      message:
        'Please paste a client request first before clicking Review Request. Your text box is currently empty.',
    };
  }

  const words = trimmed.split(/\s+/).filter((w) => /[a-zA-Z0-9\u00C0-\u024F\u0900-\u097F]/.test(w));
  if (trimmed.length < 8 || words.length < 2) {
    return {
      valid: false,
      code: 'TOO_SHORT',
      message:
        'That input is too short to analyze reliably. Please paste at least 2 words (8+ characters) from a client message — your current text has been kept.',
    };
  }

  return { valid: true, text: trimmed };
}

// ---------------------------------------------------------------------------
// Extraction Dictionaries
// ---------------------------------------------------------------------------

const DELIVERABLE_PATTERNS = [
  { regex: /\b(?:e-?commerce\s+(?:web)?site|online\s+(?:store|shop)|e-?commerce\s+store|web\s*store|storefront|shop(?:ping)?\s+site|shopify\s+store)\b/gi, label: 'Online store / e-commerce deliverable', kind: 'Deliverable' },
  { regex: /\b(?:portfolio\s+website|marketing\s+website|business\s+website|company\s+website|corporate\s+website|brochure\s+(?:web)?site|product\s+(?:web)?site|booking\s+(?:web)?site|docs\s+(?:web)?site|documentation\s+(?:web)?site|landing\s+pages?|web\s+app(?:lication)?|web\s+platform|wordpress\s+site|webflow\s+site|website|microsite|(?:member|client|web|customer)\s+portal)\b/gi, label: 'Website deliverable', kind: 'Deliverable' },
  { regex: /\b(?:mobile\s+app(?:lication)?|iOS\s+app|Android\s+app|desktop\s+app|SaaS\s+(?:platform|app)|internal\s+tool|admin\s+dashboard|dashboard|design\s+system|ui\s+kit|wireframes?|figma\s+mockups?|prototype|MVP)\b/gi, label: 'Application / product deliverable', kind: 'Deliverable' },
  { regex: /\b(?:redesign|rebrand|revamp|rebuild|refresh|migration)\b/gi, label: 'Engagement type', kind: 'Scope Type' },
];

const SCOPE_SIZE_PATTERNS = [
  { regex: /\b(?:around|about|approx(?:imately)?|roughly)\s+\d+\s*(?:-\s*\d+\s*|to\s+\d+\s*)?(?:pages?|screens?|products?)\b/gi, label: 'Approximate scope size' },
  { regex: /\b\d+\s*(?:-|–|to)\s*\d+\s*(?:pages?|screens?|products?)\b/gi, label: 'Explicit scope range' },
  { regex: /\b\d+\s*-\s*page(?:s)?\b/gi, label: 'Explicit page count' },
  { regex: /\b\d+\s+pages?\b/gi, label: 'Explicit page count' },
  { regex: /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(?:-\s*)?(?:pages?|screens?)\b/gi, label: 'Explicit page / screen count' },
  { regex: /\b\d+\s*(?:-\s*)?screens?\b/gi, label: 'Explicit screen count' },
  { regex: /\b(?:single|one)\s*-\s*page\b/gi, label: 'Single-page scope' },
  { regex: /\b\d+\s+products?\b/gi, label: 'Explicit product count' },
];

const FEATURE_PATTERNS = [
  { regex: /\bcontact\s+forms?\b/gi, label: 'Contact form feature' },
  { regex: /\bblog(?:\s+section)?\b/gi, label: 'Blog feature' },
  { regex: /\bpayment(?:s|\s+gateway|\s+integration)?|\bstripe\b|\brazorpay\b|\bpaypal\b|\bUPI\b/gi, label: 'Payments integration' },
  { regex: /\bcheckout(?:\s+flow)?\b/gi, label: 'Checkout flow' },
  { regex: /\bshopping\s+cart|\bcart\b/gi, label: 'Shopping cart' },
  { regex: /\buser\s+(?:login|auth(?:entication)?|accounts?)|\blogin\b|\bsign[\s-]?up\b|\bSSO\b|\bOAuth\b/gi, label: 'User authentication' },
  { regex: /\bsearch(?:\s+bar|\s+filter)?|\bfilters?\b/gi, label: 'Search / filtering' },
  { regex: /\bbooking(?:\s+system)?|\breservations?\b|\bappointments?\b|\bcalendar\s+sync\b/gi, label: 'Booking / scheduling' },
  { regex: /\bnewsletter(?:\s+signup)?|\blead\s+capture\b/gi, label: 'Newsletter / lead capture' },
  { regex: /\bimage\s+gallery|\bgallery\b|\bcase\s+studies\b/gi, label: 'Gallery / case studies' },
  { regex: /\banalytics\b|\breporting\b|\bdashboard\s+charts?\b/gi, label: 'Analytics / reporting' },
  { regex: /\badmin\s+panel|\bCMS\b/gi, label: 'Admin panel / CMS' },
  { regex: /\b(?:email\s+)?(?:notifications?|alerts?)\b/gi, label: 'Notifications / alerts' },
  { regex: /\bchat(?:\s+widget|\s+support)?|\bwhatsapp\s+button\b/gi, label: 'Chat / messaging' },
  { regex: /\bAPI\s+integration|\bCRM\s+sync\b/gi, label: 'API / CRM integration' },
  { regex: /\bSEO\b/gi, label: 'SEO requirement' },
  { regex: /\bmulti[\s-]?language|\blocalization\b/gi, label: 'Multi-language support' },
  { regex: /\bdark\s+mode\b/gi, label: 'Dark mode feature' },
  { regex: /\bsubscriptions?\b|\bpricing\s+page\b|\binvoic(?:e|es|ing)\b/gi, label: 'Billing / pricing feature' },
  { regex: /\btestimonials?\b|\bFAQ\b|\breviews?\b|\bwishlist\b|\bcoupons?\b/gi, label: 'Conversion / store feature' },
  { regex: /\bshipping\b|\binventory\b/gi, label: 'Fulfillment / inventory' },
  { regex: /\bexport\s+(?:CSV|PDF)\b|\brole[\s-]?based\s+access\b|\bRBAC\b|\bonboarding\b/gi, label: 'Workflow / access feature' },
];

const CONSTRAINT_PATTERNS = [
  { regex: /\b(?:no\s+backend|frontend[\s-]?only|static\s+site|headless)\b/gi, label: 'Technical architecture constraint' },
  { regex: /\b(?:WordPress|Shopify|Webflow|Wix|Squarespace|React|Next\.js|Vue|Flutter|React\s+Native|Figma)\b/gi, label: 'Platform / tool constraint' },
  { regex: /\b(?:mobile[\s-]?first|responsive|WCAG|accessibility|GDPR|HIPAA)\b/gi, label: 'Quality / compliance constraint' },
];

const OWNER_PATTERNS = [
  {
    regex: /\b(?:I|we|our\s+team|the\s+client|marketing\s+team|brand\s+team|content\s+team|client)\s+(?:will|can|'ll|are\s+going\s+to|is\s+going\s+to)\s+(?:provide|supply|share|send(?:\s+over)?|deliver|write|handle|prepare|own)\s+(?:(?!\band\s+(?:final\s+)?(?:sign[\s-]?off|approval|approved|approver)\b)[^.;,\n])+/gi,
    label: 'Content / asset owner',
    field: 'content_owner',
  },
  {
    regex: /\b[A-Z][a-z]+\s+(?:will|is|'s)\s+(?:provide|supply|share|sending|handling|writing|delivering)\s+(?:all\s+|the\s+)?(?:copy|text|images|photos|assets|content|logos?|branding)(?:(?!\band\s+(?:final\s+)?(?:sign[\s-]?off|approval|approved|approver)\b)[^.;,\n])*/g,
    label: 'Content / asset owner',
    field: 'content_owner',
  },
  {
    regex: /\b(?:copy(?:writing)?|content|assets|photos|images)\s+(?:provided|supplied|owned|handled|from)\s+(?:by\s+)?[^.;,\n]+/gi,
    label: 'Content / asset owner',
    field: 'content_owner',
  },
  {
    regex: /\b(?:[A-Z][a-z]+|I|we|our\s+(?:CTO|CEO|founder|manager|lead|team)|stakeholders?)\s+(?:will|to|'ll|must|can)\s+(?:approve|sign\s*off|review\s+and\s+approve)\b[^.;,\n]*/g,
    label: 'Final approver',
    field: 'final_approver',
  },
  {
    regex: /\b[A-Z][a-z]+\s+signs\s*off\b[^.;,\n]*/g,
    label: 'Final approver',
    field: 'final_approver',
  },
  {
    regex: /\b(?:final\s+sign[\s-]?off|approval|approved)\s+(?:from|by)\s+[^.;,\n]+/gi,
    label: 'Final approver',
    field: 'final_approver',
  },
  {
    regex: /\b(?:needs|requires)\s+(?:[A-Z][a-z]+(?:'s)?|CEO|CTO|founder|manager|stakeholder)\s+approval\b/gi,
    label: 'Final approver',
    field: 'final_approver',
  },
  {
    regex: /\b(?:approver|decision[\s-]?maker)\s*:\s*[^.;,\n]+/gi,
    label: 'Final approver',
    field: 'final_approver',
  },
];

const TITLE_PATTERNS = [
  {
    regex: /\bproject\s+(?:title|name)\s*:\s*[^.;\n]+/gi,
    label: 'Explicit project title',
  },
  {
    regex: /\b(?:called|named|titled)\s+["“]([^"”]+)["”]/gi,
    label: 'Explicit project title',
  },
];

const ACCEPTANCE_PATTERNS = [
  {
    regex: /\b(?:acceptance\s+criteria|definition\s+of\s+done|success\s+(?:metrics?|looks?\s+like))\s*[:=-]?\s*[^.\n]+/gi,
    label: 'Acceptance criteria',
  },
  {
    regex: /\bdone\s+when\s+[^.;\n]+/gi,
    label: 'Acceptance criteria',
  },
  {
    regex: /\b(?:passes?\s+WCAG|lighthouse\s+score\s*(?:>|>=|of)?\s*\d+|loads?\s+(?:in\s+)?under\s+\d+\s*(?:s|sec|seconds?)|zero\s+critical\s+bugs|must\s+pass\s+[^.;,\n]+QA)\b/gi,
    label: 'Acceptance criteria',
  },
];

// Explicit budgets: supports symbols, codes, ranges, natural qualifiers ("around", "up to", "between"), and lakhs/k
const EXPLICIT_BUDGET_REGEX =
  /(?:\b(?:budget(?:\s+is|\s+around|\s+of)?|spend(?:\s+about|\s+up\s+to)?|up\s+to|cap(?:\s+at)?|max(?:imum)?|under|no\s+more\s+than|between|roughly|around|approx(?:imately)?)\s*[:=-]?\s*)?(?:(?:₹|\$|€|£)\s?\d[\d,]*(?:\.\d+)?(?:\s*(?:k|K|m|M|lakhs?|crores?|cr))?(?:\s*(?:-|–|to|and)\s*(?:₹|\$|€|£)?\s?\d[\d,]*(?:\.\d+)?(?:\s*(?:k|K|m|M|lakhs?|crores?|cr))?)?|\b(?:INR|Rs\.?|USD|EUR|GBP)\s?\d[\d,]*(?:\.\d+)?(?:\s*(?:k|K|m|M|lakhs?))?(?:\s*(?:-|–|to|and)\s*(?:INR|Rs\.?|USD|EUR|GBP)?\s?\d[\d,]*(?:\.\d+)?(?:\s*(?:k|K|m|M|lakhs?))?)?|\b\d+(?:\.\d+)?\s*(?:k|K)\s*(?:rupees|dollars|euros|pounds|INR|USD|EUR|GBP)\b|\b\d+(?:\.\d+)?\s*lakhs?\b|\b\d[\d,]*(?:\.\d+)?\s*(?:-|–|to)\s*\d[\d,]*(?:\.\d+)?\s*(?:k|K|INR|USD|EUR|GBP|rupees|dollars)\b)|\bbudget\s*[:=-]\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:rupees|dollars|euros|pounds|k|K|lakhs?))?\b/gi;

// Explicit deadlines: concrete calendar dates & natural launch wording
const EXPLICIT_DATE_REGEX =
  /\b(?:(?:deadline|due(?:\s+date)?|launch(?:\s+date)?|go\s+live(?:\s+on)?|ship\s+by|ready\s+(?:by|before)|by|before|target(?:\s+date|\s+launch(?:\s+is)?)?)\s*[:=-]?\s*)?(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)(?:\s+\d{4})?|(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4}|end\s+of\s+Q[1-4]\s+\d{4})\b/gi;

// Vague / subjective / unquantified terms to flag as Unclear
const VAGUE_TERMS = [
  {
    regex: /\bvery\s+low\s+budget\b/gi,
    category: 'Vague Budget',
    severity: 'high',
    reason: 'Gives no numeric budget ceiling or range, so scope cannot be sized accurately.',
    clarification: 'Ask for an explicit numeric budget range or cap (and currency).',
    question: 'What exact budget range (and currency) have you allocated for this project?',
    missingField: 'Budget',
  },
  {
    regex: /\blow\s+budget\b/gi,
    category: 'Vague Budget',
    severity: 'high',
    reason: 'Subjective cost phrasing without a dollar/rupee figure creates pricing misalignment.',
    clarification: 'Replace with a concrete budget range or maximum cap.',
    question: 'Could you share a concrete budget range so we can recommend the right scope?',
    missingField: 'Budget',
  },
  {
    regex: /\bas\s+soon\s+as\s+possible\b/gi,
    category: 'Vague Timeline',
    severity: 'high',
    reason: 'Conveys urgency without defining a calendar date, milestone, or hard launch event.',
    clarification: 'Confirm an exact target launch date and any fixed external deadlines.',
    question: 'What exact calendar date are you targeting for launch, and is there a fixed event driving it?',
    missingField: 'Exact Deadline / Milestones',
  },
  {
    regex: /\bASAP\b/gi,
    category: 'Vague Timeline',
    severity: 'high',
    reason: 'Expresses urgency without specifying a calendar date, review cycle, or delivery milestone.',
    clarification: 'Pin down a concrete deadline and whether a phased MVP launch is acceptable.',
    question: 'By "ASAP", what specific target date are you aiming for, and would you prefer a phased launch?',
    missingField: 'Exact Deadline / Milestones',
  },
  {
    regex: /\bmodern\b/gi,
    category: 'Subjective Design',
    severity: 'medium',
    reason: '"Modern" means different things to different stakeholders (minimalist, editorial, bold, dark-mode, motion-heavy).',
    clarification: 'Share 2–3 reference websites or brand guidelines that represent the intended aesthetic.',
    question: 'Could you share 2–3 reference sites or examples that capture the "modern" look you have in mind?',
  },
  {
    regex: /\bquickly\b/gi,
    category: 'Vague Timeline',
    severity: 'high',
    reason: '"Quickly" could mean 3 days, 2 weeks, or 1 month — making scheduling and capacity planning impossible.',
    clarification: 'Confirm a target delivery date or week, plus expected client review turnaround.',
    question: 'What specific delivery date or timeline matches what you mean by "quickly"?',
    missingField: 'Exact Deadline / Milestones',
  },
  {
    regex: /\bfast\b/gi,
    category: 'Ambiguous Requirement',
    severity: 'medium',
    reason: 'Unclear whether "fast" refers to delivery timeline, page load performance (e.g., Core Web Vitals), or response speed.',
    clarification: 'Specify whether this is a deadline target or a measurable performance metric.',
    question: 'Does "fast" refer to a rapid delivery schedule, page-load performance targets, or both?',
  },
  {
    regex: /\bsoon\b/gi,
    category: 'Vague Timeline',
    severity: 'high',
    reason: '"Soon" has no objective date and risks mismatched expectations on launch and handoff.',
    clarification: 'Define an exact target launch date and intermediate milestone dates.',
    question: 'What exact date or week are you hoping to launch when you say "soon"?',
    missingField: 'Exact Deadline / Milestones',
  },
  {
    regex: /\bsimple\b/gi,
    category: 'Subjective Scope',
    severity: 'medium',
    reason: '"Simple" could mean minimal visual styling, fewer pages, or limited backend functionality.',
    clarification: 'Clarify whether simplicity refers to visual minimalism, reduced features, or easy editing.',
    question: 'When you say "simple", do you mean a minimal visual design, a small number of screens/features, or easy day-to-day editing?',
  },
  {
    regex: /\bclean\b/gi,
    category: 'Subjective Design',
    severity: 'low',
    reason: 'Visual preference without measurable design tokens, whitespace rules, or reference examples.',
    clarification: 'Provide visual references or existing brand style guides.',
    question: 'Are there 1–2 examples of "clean" designs that match the style you want?',
  },
  {
    regex: /\bfresh\b/gi,
    category: 'Subjective Design',
    severity: 'medium',
    reason: '"Fresh" is open-ended — unclear whether it requires a new visual identity, layout overhaul, or updated typography/colors.',
    clarification: 'List what feels outdated today and what must stay consistent with your current brand.',
    question: 'Which parts of the current experience feel outdated, and what brand elements must remain unchanged?',
  },
  {
    regex: /\bluxury\b/gi,
    category: 'Subjective Positioning',
    severity: 'medium',
    reason: '"Luxury" implies bespoke art direction, premium imagery, micro-interactions, and strict QA — which heavily impacts effort.',
    clarification: 'Share 2–3 luxury brand benchmarks and confirm who supplies high-resolution photography.',
    question: 'Which luxury brands match the look and feel you expect, and will bespoke photography/assets be provided?',
  },
  {
    regex: /\bpremium\b/gi,
    category: 'Subjective Positioning',
    severity: 'medium',
    reason: 'High-expectation quality descriptor that raises design and QA scope without concrete criteria.',
    clarification: 'Define the specific visual, interactive, or content standards expected.',
    question: 'What specific qualities or reference sites define a "premium" result for your team?',
  },
  {
    regex: /\buser-friendly\b|\buser\s+friendly\b/gi,
    category: 'Subjective UX',
    severity: 'medium',
    reason: 'Every product aims to be user-friendly; without target users or key tasks, usability cannot be tested.',
    clarification: 'Identify core user personas, top friction points today, and measurable UX tasks.',
    question: 'Who are the primary users, and which specific tasks or pain points must the redesign make easier?',
  },
  {
    regex: /\bcheap\b/gi,
    category: 'Vague Budget',
    severity: 'high',
    reason: 'Indicates cost sensitivity without giving a realistic numeric budget or acceptable scope trade-offs.',
    clarification: 'Confirm the maximum budget and which features can be deferred to phase 2.',
    question: 'What is your maximum budget cap, and which features are strictly must-have for launch?',
    missingField: 'Budget',
  },
  {
    regex: /\bnice\b/gi,
    category: 'Subjective Design',
    severity: 'low',
    reason: 'Non-specific aesthetic adjective that cannot guide layout, typography, or imagery decisions.',
    clarification: 'Ask for concrete adjectives or visual references.',
    question: 'Could you share a couple of examples of sites or apps that have the "nice" look you prefer?',
  },
  {
    regex: /\bgood\b/gi,
    category: 'Subjective Quality',
    severity: 'low',
    reason: 'Vague quality standard with no measurable acceptance criterion.',
    clarification: 'Convert into observable outcomes or test criteria.',
    question: 'What concrete outcomes would make this project feel like a success to you?',
  },
  {
    regex: /\baffordable\b/gi,
    category: 'Vague Budget',
    severity: 'medium',
    reason: 'Budget expectation varies sharply by client without a concrete figure.',
    clarification: 'Confirm a target budget band.',
    question: 'What budget range do you consider affordable for this scope?',
    missingField: 'Budget',
  },
];

// Soft/ambiguous relative timeline markers (not concrete dates)
const SOFT_TIMELINE_REGEX =
  /\b(?:next\s+month|next\s+week|next\s+quarter|this\s+week|tomorrow|today|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|in\s+a\s+few\s+(?:days|weeks)|end\s+of\s+(?:the\s+)?month|end\s+of\s+(?:the\s+)?week|sometime\s+soon|eventually|no\s+rush|Q[1-4]|later\s+this\s+year)\b/gi;

// ---------------------------------------------------------------------------
// Core Analyzer
// ---------------------------------------------------------------------------

/**
 * Deterministically analyzes raw client text into the exact ClarityFlow schema.
 * Pure, synchronous, zero network calls, zero fabricated details.
 */
export function analyzeRequest(rawText) {
  const validation = validateRequestInput(rawText);
  if (!validation.valid) {
    return {
      error: {
        code: validation.code,
        message: validation.message,
      },
    };
  }

  const text = validation.text;
  const confirmed = [];
  const unclear = [];
  const usedConfirmedRanges = [];
  const usedUnclearRanges = [];

  const coverage = {
    projectTitle: false,
    pageCount: false,
    coreFeatures: false,
    exactDeadline: false,
    budget: false,
    contentOwner: false,
    finalApprover: false,
    acceptanceCriteria: false,
  };

  // 1. Explicit Project Title
  for (const pat of TITLE_PATTERNS) {
    for (const m of matchAllExact(text, pat.regex)) {
      if (overlapsRange(usedConfirmedRanges, m.start, m.end)) continue;
      confirmed.push({
        id: createId('conf', confirmed.length + 1),
        category: pat.label,
        statement: `Project title stated: "${m.quote}"`,
        evidence: m.quote,
        field: 'project_title',
        source: 'extracted',
      });
      usedConfirmedRanges.push({ start: m.start, end: m.end });
      coverage.projectTitle = true;
    }
  }

  // 2. Deliverables & Engagement Type (e.g., "portfolio website", "online store", "website", "mobile app", "Redesign")
  for (const pat of DELIVERABLE_PATTERNS) {
    for (const m of matchAllExact(text, pat.regex)) {
      if (overlapsRange(usedConfirmedRanges, m.start, m.end)) continue;
      const cleanQuote = m.quote;
      confirmed.push({
        id: createId('conf', confirmed.length + 1),
        category: pat.kind,
        statement:
          pat.kind === 'Deliverable'
            ? `Build/deliver: ${cleanQuote}`
            : `Engagement type: ${cleanQuote}`,
        evidence: cleanQuote,
        field: 'deliverable',
        source: 'extracted',
      });
      usedConfirmedRanges.push({ start: m.start, end: m.end });
    }
  }

  // 3. Scope size / page count
  for (const pat of SCOPE_SIZE_PATTERNS) {
    for (const m of matchAllExact(text, pat.regex)) {
      if (overlapsRange(usedConfirmedRanges, m.start, m.end)) continue;
      confirmed.push({
        id: createId('conf', confirmed.length + 1),
        category: 'Scope Size',
        statement: `Scope size stated: ${m.quote}`,
        evidence: m.quote,
        field: 'page_count',
        source: 'extracted',
      });
      usedConfirmedRanges.push({ start: m.start, end: m.end });
      coverage.pageCount = true;
    }
  }

  // 4. Core Features
  for (const pat of FEATURE_PATTERNS) {
    for (const m of matchAllExact(text, pat.regex)) {
      if (overlapsRange(usedConfirmedRanges, m.start, m.end)) continue;
      confirmed.push({
        id: createId('conf', confirmed.length + 1),
        category: 'Feature',
        statement: `Feature requested: ${m.quote}`,
        evidence: m.quote,
        field: 'feature',
        source: 'extracted',
      });
      usedConfirmedRanges.push({ start: m.start, end: m.end });
      coverage.coreFeatures = true;
    }
  }

  // 5. Technical / Quality Constraints
  for (const pat of CONSTRAINT_PATTERNS) {
    for (const m of matchAllExact(text, pat.regex)) {
      if (overlapsRange(usedConfirmedRanges, m.start, m.end)) continue;
      confirmed.push({
        id: createId('conf', confirmed.length + 1),
        category: 'Constraint',
        statement: `Constraint noted: ${m.quote}`,
        evidence: m.quote,
        field: 'constraint',
        source: 'extracted',
      });
      usedConfirmedRanges.push({ start: m.start, end: m.end });
    }
  }

  // 6. Explicit Budget (with numeric value & currency)
  for (const m of matchAllExact(text, EXPLICIT_BUDGET_REGEX)) {
    if (overlapsRange(usedConfirmedRanges, m.start, m.end)) continue;
    confirmed.push({
      id: createId('conf', confirmed.length + 1),
      category: 'Budget',
      statement: `Stated budget: ${m.quote.replace(/^budget\s*[:=-]?\s*/i, '')}`,
      evidence: m.quote,
      field: 'budget',
      source: 'extracted',
    });
    usedConfirmedRanges.push({ start: m.start, end: m.end });
    coverage.budget = true;
  }

  // 7. Explicit Deadlines (concrete calendar dates)
  for (const m of matchAllExact(text, EXPLICIT_DATE_REGEX)) {
    if (overlapsRange(usedConfirmedRanges, m.start, m.end)) continue;
    confirmed.push({
      id: createId('conf', confirmed.length + 1),
      category: 'Deadline',
      statement: `Target date stated: ${m.quote.replace(/^(?:deadline|due(?:\s+date)?|launch(?:\s+date)?|target(?:\s+date)?)\s*[:=-]?\s*/i, '')}`,
      evidence: m.quote,
      field: 'deadline',
      source: 'extracted',
    });
    usedConfirmedRanges.push({ start: m.start, end: m.end });
    coverage.exactDeadline = true;
  }

  // 8. Owners & Approvers
  for (const pat of OWNER_PATTERNS) {
    for (const m of matchAllExact(text, pat.regex)) {
      if (overlapsRange(usedConfirmedRanges, m.start, m.end)) continue;
      confirmed.push({
        id: createId('conf', confirmed.length + 1),
        category: pat.label,
        statement: `${pat.label}: ${m.quote}`,
        evidence: m.quote,
        field: pat.field,
        source: 'extracted',
      });
      usedConfirmedRanges.push({ start: m.start, end: m.end });
      if (pat.field === 'content_owner') coverage.contentOwner = true;
      if (pat.field === 'final_approver') coverage.finalApprover = true;
    }
  }

  // 9. Acceptance Criteria
  for (const pat of ACCEPTANCE_PATTERNS) {
    for (const m of matchAllExact(text, pat.regex)) {
      if (overlapsRange(usedConfirmedRanges, m.start, m.end)) continue;
      confirmed.push({
        id: createId('conf', confirmed.length + 1),
        category: 'Acceptance Criteria',
        statement: `Success / acceptance criteria: ${m.quote}`,
        evidence: m.quote,
        field: 'acceptance_criteria',
        source: 'extracted',
      });
      usedConfirmedRanges.push({ start: m.start, end: m.end });
      coverage.acceptanceCriteria = true;
    }
  }

  // 10. Vague / Subjective Phrases -> Unclear
  for (const term of VAGUE_TERMS) {
    for (const m of matchAllExact(text, term.regex)) {
      if (overlapsRange(usedUnclearRanges, m.start, m.end)) continue;
      if (overlapsRange(usedConfirmedRanges, m.start, m.end)) continue;
      unclear.push({
        id: createId('unc', unclear.length + 1),
        category: term.category,
        phrase: m.quote,
        evidence: m.quote,
        severity: term.severity,
        reason: term.reason,
        clarification: term.clarification,
        note: '',
        suggestedQuestion: term.question,
        isConflict: false,
      });
      usedUnclearRanges.push({ start: m.start, end: m.end });
    }
  }

  // 11. Relative / Soft Timeline Mentions (e.g., "Friday", "next month") -> Unclear
  const softTimelines = [];
  for (const m of matchAllExact(text, SOFT_TIMELINE_REGEX)) {
    if (overlapsRange(usedConfirmedRanges, m.start, m.end)) continue;
    if (overlapsRange(usedUnclearRanges, m.start, m.end)) continue;
    softTimelines.push(m);
    unclear.push({
      id: createId('unc', unclear.length + 1),
      category: 'Vague Timeline',
      phrase: m.quote,
      evidence: m.quote,
      severity: 'high',
      reason: `"${m.quote}" is a relative date with no fixed calendar date or year, which risks missed handoffs.`,
      clarification: 'Replace with an exact DD Month YYYY launch date and key review milestones.',
      note: '',
      suggestedQuestion: `What exact calendar date should we lock in for "${m.quote}"?`,
      isConflict: false,
    });
    usedUnclearRanges.push({ start: m.start, end: m.end });
  }

  // 12. Conflict Detection -> Flagged high-priority Unclear items for human review
  const lowCostMatch = matchAllExact(text, /\b(?:very\s+low\s+budget|low\s+budget|cheap|minimal\s+budget|tiny\s+budget|shoe\s*string)\b/gi)[0];
  const luxuryMatch = matchAllExact(text, /\b(?:luxury|high[\s-]?end|bespoke|ultra[\s-]?premium|premium)\b/gi)[0];
  if (lowCostMatch && luxuryMatch) {
    unclear.unshift({
      id: createId('conflic', unclear.length + 1),
      category: 'Conflict',
      phrase: `${lowCostMatch.quote} ↔ ${luxuryMatch.quote}`,
      evidence: lowCostMatch.quote,
      secondary_evidence: luxuryMatch.quote,
      severity: 'high',
      reason: `Tension between "${lowCostMatch.quote}" and "${luxuryMatch.quote}": bespoke visual craft and luxury QA typically conflict with a heavily constrained budget.`,
      clarification: 'Align with the client on priority: trim scope for budget, or increase budget for luxury execution.',
      note: '',
      suggestedQuestion: `You mentioned both "${lowCostMatch.quote}" and "${luxuryMatch.quote}" — should we prioritize a leaner MVP scope within budget, or adjust the budget for a more bespoke build?`,
      isConflict: true,
    });
  }

  // Conflicting timelines (e.g., Friday or maybe next month, or ASAP + next month)
  const asapMatch = matchAllExact(text, /\b(?:ASAP|as\s+soon\s+as\s+possible|urgently|immediately|quickly)\b/gi)[0];
  if (softTimelines.length >= 2) {
    const first = softTimelines[0];
    const second = softTimelines[softTimelines.length - 1];
    unclear.unshift({
      id: createId('conflic', unclear.length + 1),
      category: 'Conflict',
      phrase: `${first.quote} ↔ ${second.quote}`,
      evidence: first.quote,
      secondary_evidence: second.quote,
      severity: 'high',
      reason: `Conflicting delivery timelines detected ("${first.quote}" vs "${second.quote}"). Scheduling and resource planning cannot proceed until one date is confirmed.`,
      clarification: 'Lock a single realistic launch date and document whether an earlier milestone is a soft preview.',
      note: '',
      suggestedQuestion: `The request mentions both "${first.quote}" and "${second.quote}" — which exact date is the real launch deadline?`,
      isConflict: true,
    });
  } else if (asapMatch && softTimelines.length === 1) {
    unclear.unshift({
      id: createId('conflic', unclear.length + 1),
      category: 'Conflict',
      phrase: `${asapMatch.quote} ↔ ${softTimelines[0].quote}`,
      evidence: asapMatch.quote,
      secondary_evidence: softTimelines[0].quote,
      severity: 'high',
      reason: `Mixed urgency signals: "${asapMatch.quote}" implies immediate delivery while "${softTimelines[0].quote}" suggests a later window.`,
      clarification: 'Clarify whether the team needs an urgent first draft now or final launch on the later date.',
      note: '',
      suggestedQuestion: `You asked for "${asapMatch.quote}" alongside "${softTimelines[0].quote}" — what is the single firm target date?`,
      isConflict: true,
    });
  }

  // Speed vs low budget conflict
  if (asapMatch && lowCostMatch) {
    unclear.unshift({
      id: createId('conflic', unclear.length + 1),
      category: 'Conflict',
      phrase: `${asapMatch.quote} ↔ ${lowCostMatch.quote}`,
      evidence: asapMatch.quote,
      secondary_evidence: lowCostMatch.quote,
      severity: 'high',
      reason: `Accelerated delivery ("${asapMatch.quote}") combined with "${lowCostMatch.quote}" typically requires reducing feature scope or using off-the-shelf templates.`,
      clarification: 'Confirm which constraint dominates the iron triangle: timeline, cost, or custom scope.',
      note: '',
      suggestedQuestion: `Given both "${asapMatch.quote}" and "${lowCostMatch.quote}", which matters most if trade-offs are needed: launch speed, cost cap, or custom features?`,
      isConflict: true,
    });
  }

  // 13. Quote Verification Guardrail — guarantee ZERO fabricated quotes
  const confirmedGuard = enforceQuoteGuardrail(text, confirmed);
  const unclearGuard = enforceQuoteGuardrail(text, unclear);
  const verifiedConfirmed = confirmedGuard.verified;
  const verifiedUnclear = unclearGuard.verified;

  // 14. Missing Mandatory Brief Decisions (exact 8 required fields)
  const missingDefs = [
    {
      key: 'projectTitle',
      field: 'Project Title',
      priority: 'Medium',
      covered: coverage.projectTitle,
      why: 'No formal project name was stated. Needed to label proposals, invoices, and sign-offs accurately.',
      question: 'What official project title or name should we use on the brief and deliverables?',
    },
    {
      key: 'pageCount',
      field: 'Page Count / Scope Size',
      priority: 'High',
      covered: coverage.pageCount,
      why: 'Without an explicit count of pages, screens, or items, effort and timeline cannot be estimated.',
      question: 'How many pages, screens, or core sections should be included in the initial scope?',
    },
    {
      key: 'coreFeatures',
      field: 'Core Features',
      priority: 'High',
      covered: coverage.coreFeatures,
      why: 'No concrete functionality (e.g., forms, login, payments, CMS) was specified in the request.',
      question: 'Which core features or integrations are must-have for launch (and what can wait for phase 2)?',
    },
    {
      key: 'exactDeadline',
      field: 'Exact Deadline / Milestones',
      priority: 'High',
      covered: coverage.exactDeadline,
      why: 'No concrete calendar launch date or milestone schedule was stated.',
      question: 'What is the exact target launch date, and are there interim review milestones we must hit?',
    },
    {
      key: 'budget',
      field: 'Budget',
      priority: 'High',
      covered: coverage.budget,
      why: 'No numeric budget amount or range was provided.',
      question: 'What budget range (with currency) has been approved for this project?',
    },
    {
      key: 'contentOwner',
      field: 'Content Owner',
      priority: 'Medium',
      covered: coverage.contentOwner,
      why: 'Unclear who will write copy, supply images/logos, or deliver brand assets before build starts.',
      question: 'Who will provide the final copy, images, and brand assets — and when will they be ready?',
    },
    {
      key: 'finalApprover',
      field: 'Final Approver',
      priority: 'Medium',
      covered: coverage.finalApprover,
      why: 'Without a single named decision-maker, design reviews and sign-offs often stall.',
      question: 'Who is the final approver responsible for reviewing feedback and signing off each milestone?',
    },
    {
      key: 'acceptanceCriteria',
      field: 'Acceptance Criteria',
      priority: 'Low',
      covered: coverage.acceptanceCriteria,
      why: 'No measurable Definition of Done was given (e.g., device targets, performance, test scenarios).',
      question: 'What acceptance criteria or checks will confirm the deliverable is ready for final launch?',
    },
  ];

  const missing = missingDefs
    .filter((d) => !d.covered)
    .map((d, idx) => ({
      id: createId('miss', idx + 1),
      field: d.field,
      priority: d.priority,
      evidence: null,
      status: TBC,
      why: d.why,
      answer: '',
      suggestedQuestion: d.question,
    }));

  // 15. Deliverables Checklist (traceable to confirmed quotes OR marked To be confirmed)
  const deliverables = buildDeliverables(verifiedConfirmed, missing);

  // 16. Draft Brief (strictly grounded in confirmed items; unresolved = "To be confirmed")
  const draft_brief = buildDraftBrief(verifiedConfirmed, verifiedUnclear, missing);

  // 17. Prioritized Client Questions linked back to Unclear or Missing items
  const client_questions = buildClientQuestions(verifiedUnclear, missing);

  return {
    original_request: text,
    confirmed: verifiedConfirmed,
    unclear: verifiedUnclear,
    missing,
    deliverables,
    draft_brief,
    client_questions,
    meta: {
      engine: 'deterministic-rules-v1',
      analyzedAt: new Date().toISOString(),
      guardrailStats: {
        checked: confirmedGuard.stats.checked + unclearGuard.stats.checked,
        verified: confirmedGuard.stats.verified + unclearGuard.stats.verified,
        rejected: confirmedGuard.stats.rejected + unclearGuard.stats.rejected,
      },
    },
  };
}

function buildDeliverables(confirmed, missing) {
  const items = [];
  let idx = 1;

  const primaryDeliverables = confirmed.filter(
    (c) => c.field === 'deliverable' || c.field === 'feature' || c.field === 'page_count'
  );

  for (const c of primaryDeliverables) {
    items.push({
      id: createId('deliv', idx++),
      title: c.statement.replace(/^(?:Build\/deliver|Feature requested|Scope size stated):\s*/i, ''),
      checked: false,
      status: 'confirmed',
      evidence: c.evidence,
      source: 'extracted',
    });
  }

  // Add explicit TBC placeholders for missing structural deliverables (no assumptions!)
  const missingPage = missing.find((m) => m.field === 'Page Count / Scope Size');
  if (missingPage) {
    items.push({
      id: createId('deliv', idx++),
      title: `Page / screen breakdown — ${TBC}`,
      checked: false,
      status: 'tbc',
      evidence: null,
      source: 'missing',
    });
  }

  const missingFeatures = missing.find((m) => m.field === 'Core Features');
  if (missingFeatures) {
    items.push({
      id: createId('deliv', idx++),
      title: `Core functional features — ${TBC}`,
      checked: false,
      status: 'tbc',
      evidence: null,
      source: 'missing',
    });
  }

  const missingContent = missing.find((m) => m.field === 'Content Owner');
  if (missingContent) {
    items.push({
      id: createId('deliv', idx++),
      title: `Content, copy & media handoff — ${TBC}`,
      checked: false,
      status: 'tbc',
      evidence: null,
      source: 'missing',
    });
  }

  const missingApproval = missing.find((m) => m.field === 'Final Approver');
  if (missingApproval) {
    items.push({
      id: createId('deliv', idx++),
      title: `Final QA & stakeholder sign-off — ${TBC}`,
      checked: false,
      status: 'tbc',
      evidence: null,
      source: 'missing',
    });
  }

  return items;
}

export function buildDraftBrief(confirmed, unclear, missing) {
  const titleItem = confirmed.find((c) => c.field === 'project_title');
  const deliverableItems = confirmed.filter((c) => c.field === 'deliverable');
  const pageCountItems = confirmed.filter((c) => c.field === 'page_count');
  const featureItems = confirmed.filter((c) => c.field === 'feature');
  const constraintItems = confirmed.filter((c) => c.field === 'constraint');
  const deadlineItems = confirmed.filter((c) => c.field === 'deadline');
  const budgetItems = confirmed.filter((c) => c.field === 'budget');
  const ownerItems = confirmed.filter(
    (c) => c.field === 'content_owner' || c.field === 'final_approver'
  );
  const acceptanceItems = confirmed.filter((c) => c.field === 'acceptance_criteria');

  const scopeParts = [
    ...pageCountItems.map((i) => `Scope size: ${i.evidence}`),
    ...deliverableItems.map((i) => `Deliverable: ${i.evidence}`),
    ...featureItems.map((i) => `Feature: ${i.evidence}`),
  ];

  const constraintParts = [
    ...deadlineItems.map((i) => `Deadline: ${i.evidence.replace(/^deadline\s*[:=-]?\s*/i, '')}`),
    ...budgetItems.map((i) => `Budget: ${i.evidence.replace(/^budget\s*[:=-]?\s*/i, '')}`),
    ...constraintItems.map((i) => `Constraint: ${i.evidence}`),
  ];

  const respParts = ownerItems.map((i) => `${i.category}: ${i.evidence}`);
  if (!confirmed.some((c) => c.field === 'content_owner')) {
    respParts.push(`Content Owner: ${TBC}`);
  }
  if (!confirmed.some((c) => c.field === 'final_approver')) {
    respParts.push(`Final Approver: ${TBC}`);
  }

  const openDecisionsList = [
    ...unclear.map((u) =>
      u.isConflict
        ? `Conflict — ${u.phrase}: ${TBC}`
        : `Clarify "${u.evidence}" (${u.category}): ${u.note?.trim() ? u.note.trim() : TBC}`
    ),
    ...missing
      .filter((m) => !m.answer?.trim())
      .map((m) => `${m.field}: ${TBC}`),
  ];

  return {
    project_title: titleItem ? titleItem.evidence : TBC,
    project_objective: deliverableItems.length
      ? `Deliver ${deliverableItems.map((d) => `"${d.evidence}"`).join(' / ')} — business goals & target audience: ${TBC}.`
      : TBC,
    confirmed_scope: scopeParts.length ? scopeParts.join('\n• ').replace(/^/, '• ') : TBC,
    constraints_and_dates: constraintParts.length
      ? constraintParts.join('\n• ').replace(/^/, '• ')
      : TBC,
    responsibilities: respParts.join('\n• ').replace(/^/, '• '),
    acceptance_criteria: acceptanceItems.length
      ? acceptanceItems.map((a) => `• ${a.evidence}`).join('\n')
      : TBC,
    open_decisions: openDecisionsList.length
      ? openDecisionsList.map((d) => `• ${d}`).join('\n')
      : 'None — all tracked brief fields are confirmed.',
  };
}

function buildClientQuestions(unclear, missing) {
  const priorityRank = { High: 0, Medium: 1, Low: 2 };
  const questions = [];
  const seenTexts = new Set();

  // Conflicts first (always High priority)
  for (const u of unclear.filter((item) => item.isConflict)) {
    const text = u.suggestedQuestion;
    if (!text || seenTexts.has(text.toLowerCase())) continue;
    seenTexts.add(text.toLowerCase());
    questions.push({
      id: createId('q', questions.length + 1),
      priority: 'High',
      question: text,
      linkedType: 'Conflict',
      linkedLabel: u.phrase,
      linkedEvidence: u.evidence,
      linkedId: u.id,
      included: true,
    });
  }

  // Missing decisions next (High/Medium/Low)
  for (const m of missing) {
    const text = m.suggestedQuestion;
    if (!text || seenTexts.has(text.toLowerCase())) continue;
    seenTexts.add(text.toLowerCase());
    questions.push({
      id: createId('q', questions.length + 1),
      priority: m.priority,
      question: text,
      linkedType: 'Missing',
      linkedLabel: m.field,
      linkedEvidence: null,
      linkedId: m.id,
      included: true,
    });
  }

  // Non-conflict unclear phrases (deduplicate if the missing field already covers it clearly)
  for (const u of unclear.filter((item) => !item.isConflict)) {
    // Avoid asking the exact same vague timeline/budget question twice if a conflict or missing field already covers it strongly
    const isDuplicateTimeline =
      u.category === 'Vague Timeline' &&
      questions.some((q) => q.linkedType === 'Conflict' && q.linkedLabel.includes(u.evidence));
    if (isDuplicateTimeline) continue;

    const text = u.suggestedQuestion;
    if (!text || seenTexts.has(text.toLowerCase())) continue;
    seenTexts.add(text.toLowerCase());

    const mappedPriority =
      u.severity === 'high' ? 'High' : u.severity === 'medium' ? 'Medium' : 'Low';
    questions.push({
      id: createId('q', questions.length + 1),
      priority: mappedPriority,
      question: text,
      linkedType: 'Unclear',
      linkedLabel: `"${u.evidence}" (${u.category})`,
      linkedEvidence: u.evidence,
      linkedId: u.id,
      included: true,
    });
  }

  // Sort High → Medium → Low while preserving logical grouping
  questions.sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);

  // Re-index ids cleanly
  return questions.map((q, idx) => ({ ...q, order: idx + 1 }));
}

/**
 * Strict Quote Verification & Demotion Guardrail for AI-extracted items.
 *
 * Every AI claim MUST carry a verbatim substring quote present inside
 * `originalText`. Any claim whose quote cannot be verified verbatim is
 * automatically DEMOTED from `confirmed` into `unclear` with
 * `demotedFromAi: true` and `evidence: null` so it is never displayed as
 * Confirmed or falsely highlighted in the source text.
 */
export function verifyAndDemoteAiItems(originalText, aiConfirmed = [], aiUnclear = []) {
  const verifiedConfirmed = [];
  const verifiedUnclear = [];
  const demoted = [];
  let checked = 0;
  let verified = 0;
  let rejected = 0;

  for (const raw of Array.isArray(aiConfirmed) ? aiConfirmed : []) {
    checked += 1;
    const check = verifyQuote(originalText, raw?.evidence);
    if (check.valid) {
      verified += 1;
      verifiedConfirmed.push({
        id: raw.id || createId('ai-conf', verifiedConfirmed.length + 1),
        category: raw.category || 'AI Finding',
        statement: raw.statement || check.canonicalQuote,
        evidence: check.canonicalQuote,
        field: raw.field || 'feature',
        source: 'ai-verified',
        verified: true,
      });
    } else {
      rejected += 1;
      const demotedItem = {
        id: createId('ai-demoted', demoted.length + 1),
        category: 'Unverified AI Claim',
        phrase: raw?.statement || raw?.evidence || 'Unverified AI suggestion',
        evidence: null,
        claimedQuote: raw?.evidence || '(no quote provided)',
        severity: 'high',
        reason:
          'AI suggested this requirement, but its quote could not be matched verbatim in the original client request. Automatically demoted for human review instead of shown as Confirmed.',
        clarification: 'Confirm directly against the client message before adding to scope.',
        note: '',
        suggestedQuestion: `Could you confirm whether "${raw?.statement || 'this requirement'}" is part of the scope?`,
        isConflict: false,
        demotedFromAi: true,
        source: 'ai-demoted',
      };
      demoted.push(demotedItem);
      verifiedUnclear.push(demotedItem);
    }
  }

  for (const raw of Array.isArray(aiUnclear) ? aiUnclear : []) {
    checked += 1;
    const check = verifyQuote(originalText, raw?.evidence);
    if (check.valid) {
      verified += 1;
      verifiedUnclear.push({
        id: raw.id || createId('ai-unc', verifiedUnclear.length + 1),
        category: raw.category || 'AI Ambiguity',
        phrase: raw.phrase || check.canonicalQuote,
        evidence: check.canonicalQuote,
        severity: raw.severity || 'medium',
        reason: raw.reason || 'Flagged by AI Assist as ambiguous or subjective.',
        clarification: raw.clarification || 'Clarify exact expectation with the client.',
        note: '',
        suggestedQuestion:
          raw.suggestedQuestion || `Could you clarify what you mean by "${check.canonicalQuote}"?`,
        isConflict: Boolean(raw.isConflict),
        source: 'ai-verified',
        verified: true,
      });
    } else {
      rejected += 1;
      const demotedItem = {
        id: createId('ai-demoted', demoted.length + 1),
        category: 'Unverified AI Flag',
        phrase: raw?.phrase || raw?.evidence || 'Unverified AI ambiguity flag',
        evidence: null,
        claimedQuote: raw?.evidence || '(no quote provided)',
        severity: 'medium',
        reason:
          'AI flagged an ambiguity, but its quoted phrase does not appear verbatim in the source text. Review manually before sending questions.',
        clarification: 'Verify whether this concern actually appears in the original request.',
        note: '',
        suggestedQuestion: raw?.suggestedQuestion || '',
        isConflict: false,
        demotedFromAi: true,
        source: 'ai-demoted',
      };
      demoted.push(demotedItem);
      verifiedUnclear.push(demotedItem);
    }
  }

  return {
    confirmed: verifiedConfirmed,
    unclear: verifiedUnclear,
    demoted,
    stats: { checked, verified, rejected, demoted: demoted.length },
  };
}

function extractJsonObject(rawText) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('AI response did not contain a valid JSON object.');
  }
  return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
}

function buildAiExtractionPrompt(clientRequest) {
  return [
    'You are ClarityFlow, a strict evidence-first project brief extractor.',
    'Analyze the client request below and return ONLY valid JSON matching this schema:',
    '{',
    '  "confirmed": [{ "category": "Deliverable|Scope Size|Feature|Constraint|Budget|Deadline|Content / asset owner|Final approver|Acceptance Criteria|Explicit project title", "field": "deliverable|page_count|feature|constraint|budget|deadline|content_owner|final_approver|acceptance_criteria|project_title", "statement": "short factual statement", "evidence": "EXACT verbatim substring from the request" }],',
    '  "unclear": [{ "category": "Subjective Design|Vague Timeline|Vague Budget|Subjective Scope|Conflict|Ambiguous Requirement", "phrase": "flagged phrase", "evidence": "EXACT verbatim substring from the request", "severity": "high|medium|low", "reason": "why it is ambiguous", "clarification": "what to ask", "suggestedQuestion": "polite question for client", "isConflict": false }]',
    '}',
    'RULES:',
    '- NEVER invent page counts, features, budgets, deadlines, or owners.',
    '- Every "evidence" string MUST be copied character-for-character from the client request.',
    '- Do NOT paraphrase quotes. If no quote supports a claim, omit it.',
    '',
    'CLIENT REQUEST:',
    clientRequest,
  ].join('\n');
}

/**
 * Hybrid NLP + Optional AI Extraction with mandatory Quote Verification Guardrail.
 *
 * Always runs deterministic rules first. When `enabled` + `apiKey` are provided,
 * calls the user-configured provider directly from the browser (key stored only
 * in localStorage, never hardcoded) and pipes EVERY AI-returned item through
 * `verifyAndDemoteAiItems`. If the AI call fails, falls back cleanly to the
 * deterministic result with an `aiWarning` message.
 */
export async function analyzeWithAiAssist(
  rawText,
  { enabled = false, provider = 'gemini', apiKey = '', model = '' } = {}
) {
  const baseline = analyzeRequest(rawText);
  if (baseline.error) return baseline;

  const trimmedKey = (apiKey || '').trim();
  if (!enabled || !trimmedKey) {
    return baseline;
  }

  try {
    const prompt = buildAiExtractionPrompt(baseline.original_request);
    let rawAiOutput = '';

    if (provider === 'openai') {
      const targetModel = model.trim() || 'gpt-4o-mini';
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${trimmedKey}`,
        },
        body: JSON.stringify({
          model: targetModel,
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (!resp.ok) {
        throw new Error(`OpenAI request failed (${resp.status}).`);
      }
      const data = await resp.json();
      rawAiOutput = data?.choices?.[0]?.message?.content || '';
    } else {
      const targetModel = model.trim() || 'gemini-2.0-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        targetModel
      )}:generateContent?key=${encodeURIComponent(trimmedKey)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (!resp.ok) {
        throw new Error(`Gemini request failed (${resp.status}).`);
      }
      const data = await resp.json();
      rawAiOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }

    const parsed = extractJsonObject(rawAiOutput);
    const aiChecked = verifyAndDemoteAiItems(
      baseline.original_request,
      parsed.confirmed,
      parsed.unclear
    );

    // Merge verified AI confirmed items (deduped by normalized quote)
    const seenConfQuotes = new Set(
      baseline.confirmed.map((c) => (c.evidence || '').toLowerCase().trim())
    );
    const mergedConfirmed = [...baseline.confirmed];
    for (const item of aiChecked.confirmed) {
      const key = item.evidence.toLowerCase().trim();
      if (!seenConfQuotes.has(key)) {
        seenConfQuotes.add(key);
        mergedConfirmed.push(item);
      }
    }

    // Merge verified + demoted AI unclear items (deduped by quote/phrase)
    const seenUncKeys = new Set(
      baseline.unclear.map((u) => (u.evidence || u.phrase || '').toLowerCase().trim())
    );
    const mergedUnclear = [...baseline.unclear];
    for (const item of aiChecked.unclear) {
      const key = (item.evidence || item.phrase || '').toLowerCase().trim();
      if (item.demotedFromAi || !seenUncKeys.has(key)) {
        seenUncKeys.add(key);
        mergedUnclear.push(item);
      }
    }

    // Recompute missing fields covered by newly verified AI items
    const fieldByLabel = {
      'Project Title': 'project_title',
      'Page Count / Scope Size': 'page_count',
      'Core Features': 'feature',
      'Exact Deadline / Milestones': 'deadline',
      Budget: 'budget',
      'Content Owner': 'content_owner',
      'Final Approver': 'final_approver',
      'Acceptance Criteria': 'acceptance_criteria',
    };
    const mergedMissing = baseline.missing.filter((m) => {
      const fieldKey = fieldByLabel[m.field];
      return !mergedConfirmed.some((c) => c.field === fieldKey);
    });

    const combinedGuard = {
      checked: baseline.meta.guardrailStats.checked + aiChecked.stats.checked,
      verified: baseline.meta.guardrailStats.verified + aiChecked.stats.verified,
      rejected: baseline.meta.guardrailStats.rejected + aiChecked.stats.rejected,
      demoted: aiChecked.stats.demoted,
    };

    return {
      ...baseline,
      confirmed: mergedConfirmed,
      unclear: mergedUnclear,
      missing: mergedMissing,
      deliverables: buildDeliverables(mergedConfirmed, mergedMissing),
      draft_brief: buildDraftBrief(mergedConfirmed, mergedUnclear, mergedMissing),
      client_questions: buildClientQuestions(mergedUnclear, mergedMissing),
      meta: {
        ...baseline.meta,
        engine: `hybrid-rules+${provider}`,
        aiUsed: true,
        aiProvider: provider,
        guardrailStats: combinedGuard,
      },
    };
  } catch (err) {
    return {
      ...baseline,
      meta: {
        ...baseline.meta,
        aiUsed: false,
        aiWarning: `AI Assist unavailable (${err?.message || 'network/key error'}). Used offline deterministic engine instead.`,
      },
    };
  }
}

/**
 * Legacy helper alias retained for backwards compatibility.
 */
export async function analyzeWithOptionalGemini(rawText, options = {}) {
  return analyzeWithAiAssist(rawText, { enabled: true, provider: 'gemini', ...options });
}
