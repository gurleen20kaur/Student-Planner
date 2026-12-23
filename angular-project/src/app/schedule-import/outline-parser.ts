import { addYears, subDays } from 'date-fns';
import { BlockType, DayOfWeek, NewBlock } from '../models/schedule-block.model';

export interface FoundDeadline {
  title: string;
  dueDate: Date;
  course?: string;
}

export interface ParsedOutline {
  course?: string;
  blocks: NewBlock[];
  deadlines: FoundDeadline[];
}

// shortcut: line-by-line regex heuristics for typical English syllabi, not a general document parser.
// Upgrade to an LLM/backend extractor if outlines in the wild are too varied.

const DAY_WORDS: [RegExp, DayOfWeek][] = [
  [/\b(sun|sunday|sundays)\b/i, 0],
  [/\b(mon|monday|mondays)\b/i, 1],
  [/\b(tue|tues|tuesday|tuesdays)\b/i, 2],
  [/\b(wed|weds|wednesday|wednesdays)\b/i, 3],
  [/\b(thu|thur|thurs|thursday|thursdays)\b/i, 4],
  [/\b(fri|friday|fridays)\b/i, 5],
  [/\b(sat|saturday|saturdays)\b/i, 6],
];
// Compact codes such as "MWF", "TTh", "TR" (R = Thursday). Case-sensitive on purpose.
const DAY_CODES = /\b((?:M|Tu|Th|T|W|R|F){2,5})\b/;
const CODE_DAYS: Record<string, DayOfWeek> = { M: 1, T: 2, Tu: 2, W: 3, R: 4, Th: 4, F: 5 };

const AMPM = String.raw`(a\.?m\.?|p\.?m\.?)`;
const TIME_RANGE = new RegExp(
  String.raw`\b(\d{1,2})(?:[:.](\d{2}))?\s*${AMPM}?\s*(?:-|–|—|to)\s*(\d{1,2})(?:[:.](\d{2}))?\s*${AMPM}?`,
  'i',
);

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = String.raw`(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?`;
const DATE_PATTERNS: { re: RegExp; read: (m: RegExpMatchArray) => [number | undefined, number, number] }[] = [
  // Jan 15, 2027 / January 15th
  { re: new RegExp(String.raw`\b${MONTH}\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s*(\d{4}))?`, 'i'), read: m => [num(m[3]), monthIndex(m[1]), +m[2]] },
  // 15 January 2027
  { re: new RegExp(String.raw`\b(\d{1,2})(?:st|nd|rd|th)?\s+${MONTH}\b(?:,?\s*(\d{4}))?`, 'i'), read: m => [num(m[3]), monthIndex(m[2]), +m[1]] },
  // 2027-01-15
  { re: /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/, read: m => [+m[1], +m[2] - 1, +m[3]] },
  // shortcut: numeric dates are read US-style (month/day); add a locale switch if outlines use day/month.
  { re: /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/, read: m => [m[3] ? fullYear(+m[3]) : undefined, +m[1] - 1, +m[2]] },
];

const DEADLINE_WORDS = /\b(assignments?|homework|hw\d*|due|quiz(?:zes)?|exams?|midterms?|finals?|projects?|essays?|reports?|presentations?|tests?|papers?|deadlines?|submissions?|labs?)\b/i;
const CLASS_KINDS = /\b(lecture|lab|laboratory|tutorial|seminar|discussion|recitation|workshop|class)s?\b/i;
const STUDY_KINDS = /\b(office hours|study|review session)\b/i;
const LOCATION = /\b(room|rm\.?|location|where|bldg\.?|building|hall)\s*[:#]?\s*([A-Za-z0-9][\w-]*(?:\s+[A-Za-z0-9][\w-]*){0,2})/i;
const COURSE_CODE = /\b([A-Z]{2,5})[ -]?(\d{3,4}[A-Z]?)\b/;

/** Pulls weekly class times and dated deadlines out of course-outline text. `today` resolves dates without a year. */
export function parseOutline(text: string, today = new Date()): ParsedOutline {
  const codeMatch = text.match(COURSE_CODE);
  const course = codeMatch ? `${codeMatch[1]} ${codeMatch[2]}` : undefined;
  const blocks: NewBlock[] = [];
  const deadlines: FoundDeadline[] = [];

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line) continue;

    const date = findDate(line, today);
    if (date) {
      if (DEADLINE_WORDS.test(line)) deadlines.push({ title: deadlineTitle(line, date.match), dueDate: date.value, course });
      continue; // a dated line is a one-off, never a weekly block
    }

    const range = findTimeRange(line);
    const days = range ? findDays(line.replace(range.match, ' ')) : [];
    if (!range || !days.length) continue;

    const kind = line.match(CLASS_KINDS)?.[1];
    const study = line.match(STUDY_KINDS)?.[1];
    const type: BlockType = !study ? 'class' : /office/i.test(study) ? 'other' : 'study';
    const label = capitalise(kind ?? study ?? 'Class');
    const title = course ? `${course} ${label}` : label;
    const location = findLocation(line);
    for (const dayOfWeek of days) {
      blocks.push({ title, type, dayOfWeek, start: range.start, end: range.end, location });
    }
  }

  return {
    course,
    blocks: unique(blocks, b => `${b.title}|${b.dayOfWeek}|${b.start}|${b.end}`),
    deadlines: unique(deadlines, d => `${d.title}|${d.dueDate.toDateString()}`),
  };
}

function findDays(line: string): DayOfWeek[] {
  const days = new Set<DayOfWeek>();
  for (const [re, day] of DAY_WORDS) if (re.test(line)) days.add(day);
  if (!days.size) {
    const code = line.match(DAY_CODES)?.[1];
    for (const part of code?.match(/Tu|Th|[MTWRF]/g) ?? []) days.add(CODE_DAYS[part]);
  }
  return [...days].sort();
}

function findTimeRange(line: string): { start: string; end: string; match: string } | null {
  const m = line.match(TIME_RANGE);
  if (!m) return null;
  const [, h1, m1, ap1, h2, m2, ap2] = m;
  // Need minutes or am/pm somewhere, otherwise "3-4" or "10-12" (weeks, pages) would count as times.
  if (!m1 && !m2 && !ap1 && !ap2) return null;
  let a = +h1, b = +h2;
  if (a > 23 || b > 23) return null;
  const pm = (s?: string) => !!s && /^p/i.test(s);
  const am = (s?: string) => !!s && /^a/i.test(s);
  if (pm(ap2) && b < 12) b += 12;
  if (pm(ap1) && a < 12) a += 12;
  if (am(ap1) && a === 12) a = 0;
  if (am(ap2) && b === 12) b = 0;
  // "11-12:30pm" → 11am, "1-2:20pm" → 1pm: an unmarked start takes the end's half of the day if that keeps it first.
  if (!ap1 && pm(ap2) && a < 12 && a + 12 < b) a += 12;
  // shortcut: unmarked 1–7 o'clock is assumed afternoon (classes rarely start before 8am); wrong for early labs.
  if (!ap1 && !ap2) {
    if (a >= 1 && a <= 7) a += 12;
    if ((b >= 1 && b <= 7) || (b < a && b < 12)) b += 12;
  }
  const start = hhmm(a, m1), end = hhmm(b, m2);
  return end > start ? { start, end, match: m[0] } : null;
}

function findDate(line: string, today: Date): { value: Date; match: string } | null {
  for (const { re, read } of DATE_PATTERNS) {
    const m = line.match(re);
    if (!m) continue;
    const [year, month, day] = read(m);
    if (month < 0 || month > 11 || day < 1 || day > 31) continue;
    let value = new Date(year ?? today.getFullYear(), month, day);
    if (value.getMonth() !== month) continue; // e.g. Feb 30
    // No year given: a date long past is next year's (an outline read in December listing January deadlines).
    if (year === undefined && value < subDays(today, 60)) value = addYears(value, 1);
    return { value, match: m[0] };
  }
  return null;
}

function deadlineTitle(line: string, dateText: string): string {
  const title = line
    .replace(dateText, ' ')
    .replace(/\b(due( on| by| date)?|deadline)\b:?/gi, ' ')
    .replace(/\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day)?\b,?/gi, ' ')
    .replace(TIME_RANGE, ' ')
    .replace(/\b(at\s+)?\d{1,2}(:\d{2})?\s*(a\.?m\.?|p\.?m\.?)/gi, ' ')
    .replace(/\b\d{1,3}(\.\d+)?\s?%/g, ' ') // grade weights from assessment tables
    .replace(/^[\s•*\-–—:|,.()]+|[\s\-–—:|,.(]+$/g, '')
    .replace(/\s*[(]\s*[)]\s*/g, ' ')
    .replace(/(\s*[|–—,-]\s*){2,}/g, ' – ') // separators left touching after the date was cut out
    .replace(/\s+/g, ' ')
    .trim();
  const text = title || capitalise(line.match(DEADLINE_WORDS)?.[1] ?? 'Deadline');
  return text.length > 80 ? text.slice(0, 79) + '…' : text;
}

function findLocation(line: string): string | undefined {
  const m = line.match(LOCATION);
  if (!m) return undefined;
  const keyword = m[1].toLowerCase();
  return keyword === 'location' || keyword === 'where' ? m[2] : `${capitalise(m[1].replace('.', ''))} ${m[2]}`;
}

const num = (s?: string) => (s ? +s : undefined);
const fullYear = (y: number) => (y < 100 ? 2000 + y : y);
const monthIndex = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase());
const hhmm = (h: number, m?: string) => `${String(h).padStart(2, '0')}:${m ?? '00'}`;
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

function unique<T>(items: T[], key: (t: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter(i => !seen.has(key(i)) && !!seen.add(key(i)));
}
