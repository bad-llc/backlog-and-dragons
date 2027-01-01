// Age and Done rules. The clock is never read: ages count from a fixed date.
const DAY = 86400000;
const stamp =
  /^(\d{4}-\d\d-\d\d)(?:T(\d\d:\d\d(?::\d\d(?:\.\d+)?)?)(Z|[+-]\d\d:?\d\d)?)?$/;
// Trackers put dropped work in the done category too.
const dropped =
  /cancel|won'?t|will not|reject|declin|duplicate|abandon|obsolete/i;
const finished = /^(done|closed|resolved|completed?)$/i;

// Whole UTC days since 1970. A time without an offset counts as UTC, so the
// machine's own time zone never changes a card.
function day(value, name) {
  const [, date, time = "00:00", zone = "Z"] =
    (typeof value === "string" && stamp.exec(value)) || [];
  const at = Date.parse(
    date + "T" + time + zone.replace(/^([+-]\d\d)(\d\d)$/, "$1:$2"),
  );
  const plain = Date.parse(date + "T00:00Z");
  if (
    !date ||
    Number.isNaN(at) ||
    Number.isNaN(plain) ||
    new Date(plain).toISOString().slice(0, 10) !== date
  )
    throw Error("Invalid " + name);
  return Math.floor(at / DAY);
}
const created = ({ fields }, i) =>
  fields.created == null
    ? null
    : day(fields.created, "created date on issue number " + (i + 1));

// The date ages are measured from: the given one, else the newest created
// date in the deck. Undefined when no issue has one.
export function referenceDate({ issues }, asOf) {
  if (asOf !== undefined) {
    if (!/^\d{4}-\d\d-\d\d$/.test(asOf))
      throw Error("Use an as-of date like 2026-01-31");
    day(asOf, "as-of date");
    return asOf;
  }
  let newest = null;
  issues.forEach((issue, i) => {
    const d = created(issue, i);
    if (d !== null && (newest === null || d > newest)) newest = d;
  });
  return newest === null
    ? undefined
    : new Date(newest * DAY).toISOString().slice(0, 10);
}
export function ageInDays(issue, asOf, i = 0) {
  const d = created(issue, i);
  return d === null || asOf === undefined
    ? 0
    : Math.max(0, day(asOf, "as-of date") - d);
}
// The category decides. The name is used when there is no category, and to
// keep cancelled work from counting as finished.
export function isDone(status) {
  const name = status?.name ?? "";
  const category = status?.statusCategory?.key;
  if (dropped.test(name)) return false;
  return category ? category === "done" : finished.test(name);
}
// floor: lowest rank the age allows. triumph: Done against the odds.
export function signals(issue, { asOf, hard, i }) {
  const age = ageInDays(issue, asOf, i);
  return {
    floor: age >= 365 ? 2 : age >= 180 ? 1 : 0,
    triumph: isDone(issue.fields.status) && (hard || age >= 365),
  };
}
