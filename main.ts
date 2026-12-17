// Fastest bulk IBAN checksum validator.
// Strategy: one pass over the raw input bytes, never decoding strings.
// Spaces are skipped and a-z is folded to A-Z as bytes arrive, so each
// line is judged in place. The first four significant characters are
// folded into a six-digit tail value (two letters become 10-35 each,
// then the two check digits); the rest of the line streams into a
// running remainder, and the tail is appended arithmetically at the
// end, which is exactly the IBAN rotate-left-by-four rule.
// Digits are consumed two at a time (most account parts are digits,
// and groups of four split evenly into pairs). The remainder is only
// reduced mod 97 once it passes 1e7: before a step it is at most 1e7,
// the step multiplies by at most 100, so it never leaves the 31-bit
// small-integer range where arithmetic is fastest, while divisions
// stay rare (about one per six digits instead of one per digit).
// A line that is already doomed (bad leading letters, a bad character,
// or a 35th significant character) is skipped with Buffer.indexOf,
// a native memchr, instead of walking its remaining bytes in JS.
// fs comes from process.getBuiltinModule rather than an import line:
// measured locally, the ESM loader path costs tens of milliseconds of
// startup per run, and startup counts in the timed CPU.
const { readFileSync, writeFileSync, readdirSync, mkdirSync } =
  process.getBuiltinModule('node:fs');

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir)[0];
const buf = readFileSync(inDir + '/' + name);
const n = buf.length;

// Output is about ten bytes per line and lines average far longer, so
// one input-sized buffer almost always suffices; it doubles if a file
// of empty lines (one byte in, eleven out) ever outgrows it.
let out = Buffer.allocUnsafe(n > 1024 ? n : 1024);
let o = 0;
let i = 0;

while (i < n) {
  if (o + 16 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2);
    out.copy(bigger, 0, 0, o);
    out = bigger;
  }
  // First significant character: must be an ASCII letter.
  while (i < n && buf[i] === 32) i++;
  if (i >= n) {
    // Trailing spaces with no newline: still one (empty) line.
    out[o++] = 88; out[o++] = 88; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    break;
  }
  let b = buf[i];
  if (b === 10) {
    i++;
    out[o++] = 88; out[o++] = 88; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  let c0 = b;
  if (b >= 97 && b <= 122) c0 = b - 32;
  else if (b < 65 || b > 90) {
    const j = buf.indexOf(10, i);
    i = j < 0 ? n : j + 1;
    out[o++] = 88; out[o++] = 88; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  i++;
  // Second significant character: also an ASCII letter, else XX.
  while (i < n && buf[i] === 32) i++;
  b = i < n ? buf[i] : 10;
  let c1 = b;
  if (b >= 97 && b <= 122) c1 = b - 32;
  else if (b < 65 || b > 90) {
    const j = buf.indexOf(10, i);
    i = j < 0 ? n : j + 1;
    out[o++] = 88; out[o++] = 88; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  i++;
  // Third and fourth: the check digits. From here the country code is
  // known, so failures answer with it instead of XX.
  while (i < n && buf[i] === 32) i++;
  b = i < n ? buf[i] : 10;
  if (b < 48 || b > 57) {
    const j = buf.indexOf(10, i);
    i = j < 0 ? n : j + 1;
    out[o++] = c0; out[o++] = c1; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  const d2 = b - 48;
  i++;
  while (i < n && buf[i] === 32) i++;
  b = i < n ? buf[i] : 10;
  if (b < 48 || b > 57) {
    const j = buf.indexOf(10, i);
    i = j < 0 ? n : j + 1;
    out[o++] = c0; out[o++] = c1; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  const tail = ((c0 - 55) * 100 + (c1 - 55)) * 100 + d2 * 10 + (b - 48);
  i++;
  // Stream the account part: digits scale the remainder by 10,
  // letters by 100 (they expand to two digits, 10-35).
  let rem = 0;
  let pos = 4;
  let bad = false;
  while (i < n) {
    b = buf[i];
    if (b >= 48 && b <= 57) {
      const b2 = buf[i + 1];
      if (b2 >= 48 && b2 <= 57) {
        rem = rem * 100 + (b - 48) * 10 + (b2 - 48);
        pos += 2; i += 2;
      } else {
        rem = rem * 10 + (b - 48);
        pos++; i++;
      }
      if (rem > 1e7) rem %= 97;
      if (pos > 34) { bad = true; break; }
    } else if (b >= 65 && b <= 90) {
      rem = rem * 100 + (b - 55);
      pos++; i++;
      if (rem > 1e7) rem %= 97;
      if (pos > 34) { bad = true; break; }
    } else if (b >= 97 && b <= 122) {
      rem = rem * 100 + (b - 87);
      pos++; i++;
      if (rem > 1e7) rem %= 97;
      if (pos > 34) { bad = true; break; }
    } else if (b === 32) {
      i++;
    } else if (b === 10) {
      i++;
      break;
    } else {
      bad = true;
      break;
    }
  }
  if (bad) {
    const j = buf.indexOf(10, i);
    i = j < 0 ? n : j + 1;
    out[o++] = c0; out[o++] = c1; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    continue;
  }
  // Append the rotated head: six more digits, then mod 97 must be 1.
  if (pos >= 15 && ((rem % 97) * 1000000 + tail) % 97 === 1) {
    out[o++] = c0; out[o++] = c1; out[o++] = 32;
    out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73;
    out[o++] = 68; out[o++] = 10;
  } else {
    out[o++] = c0; out[o++] = c1; out[o++] = 32;
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
  }
}

// The output directory normally exists; only pay for mkdir if the
// first write says it does not. Input is <id>.in, output <id>.out.
try {
  writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out.subarray(0, o));
} catch {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out.subarray(0, o));
}
