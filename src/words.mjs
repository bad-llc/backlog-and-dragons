// Builds a matcher from a comma separated list. Each entry matches as a whole
// word with its usual endings: log finds logs, logged and logging, not catalog.
// A trailing * takes any ending, for stems such as migrat*. A space in an entry
// also matches a hyphen. Digits and underscores separate words, as in auth_v2.
function forms(entry) {
  const word = entry.replaceAll(" ", "[\\s-]+");
  if (word.endsWith("*")) return word.slice(0, -1) + "\\p{L}*";
  if (word.endsWith("e")) return word.slice(0, -1) + "(?:e[sd]?|ers?|ing)";
  if (/[^aeiou]y$/.test(word))
    return word.slice(0, -1) + "(?:y|ying|ie[sd]|iers?)";
  // The last letter may double, as in scanner.
  return word + `(?:e?s|${word.at(-1)}?(?:ed|ers?|ing))?`;
}
export function words(list) {
  const any = list.split(/,\s*/).map(forms).join("|");
  return new RegExp(`(?<!\\p{L})(?:${any})(?!\\p{L})`, "iu");
}
