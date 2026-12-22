// Fastest Phone Normalizer: one pass over the input bytes, no per-line
// strings or regular expressions. Each line is scanned once; its digits
// are kept in a small scratch array, the calling code is resolved with a
// single table lookup keyed by the first three digits, and the answer
// bytes are written straight into the output buffer.
//
// The table below is the 46 calling codes of the task: code, whether the
// country has the trunk prefix 0, and the national number lengths it
// allows. It is expanded once into a 1000-entry lookup indexed by the
// first three digits after any international prefix, so a one-digit code
// fills 100 slots, a two-digit code fills 10, and a three-digit code
// fills one. Each slot packs the code length, the trunk flag, a bitmask
// of allowed national lengths, and a flag for Italy (+39), whose national
// number may begin with 0. A zero slot means no calling code fits.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const COUNTRIES = [
  [1, 0, [10]],
  [20, 1, [8, 9, 10]], [27, 1, [9]], [30, 0, [10]], [31, 1, [9]],
  [32, 1, [8, 9]], [33, 1, [9]], [34, 0, [9]], [39, 0, [6, 7, 8, 9, 10, 11]],
  [40, 1, [9]], [41, 1, [9]], [44, 1, [9, 10]], [45, 0, [8]],
  [46, 1, [7, 8, 9]], [47, 0, [8]], [48, 0, [9]],
  [49, 1, [6, 7, 8, 9, 10, 11]], [51, 1, [8, 9]], [52, 0, [10]],
  [55, 1, [10, 11]], [56, 0, [9]], [60, 1, [8, 9, 10]], [61, 1, [9]],
  [64, 1, [8, 9, 10]], [65, 0, [8]], [66, 1, [8, 9]], [81, 1, [9, 10]],
  [82, 1, [8, 9, 10]], [84, 1, [9, 10]], [86, 1, [10, 11]], [90, 1, [10]],
  [91, 1, [10]], [92, 1, [9, 10]], [94, 1, [9]],
  [212, 1, [9]], [234, 1, [8, 10]], [254, 1, [9]], [351, 0, [9]],
  [353, 1, [7, 8, 9]], [380, 1, [9]], [420, 0, [9]], [852, 0, [8]],
  [886, 1, [8, 9]], [966, 1, [9]], [971, 1, [8, 9]], [972, 1, [8, 9]],
];

const lookup = new Int32Array(1000);
for (const [code, trunk, lengths] of COUNTRIES) {
  const codeLength = code < 10 ? 1 : code < 100 ? 2 : 3;
  let lengthMask = 0;
  for (const length of lengths) lengthMask |= 1 << length;
  let info = codeLength | (trunk << 2) | (lengthMask << 3);
  if (code === 39) info |= 1 << 15; // Italy keeps a leading 0.
  const span = codeLength === 1 ? 100 : codeLength === 2 ? 10 : 1;
  const firstSlot = code * span;
  for (let slot = firstSlot; slot < firstSlot + span; slot++) {
    lookup[slot] = info;
  }
}

const inputName = readdirSync('/input')[0];
const input = readFileSync('/input/' + inputName);
const inputLength = input.length;

// Answers are shorter than the input as a whole, but a file of empty or
// one-character lines grows (each becomes "INVALID\n"), so start with
// the input size plus a margin and double if a line ever needs the room.
let output = Buffer.allocUnsafe(inputLength + 131072);
let outPos = 0;

const digits = new Uint8Array(64); // ASCII digits of the current line
let i = 0;

lineLoop:
while (i < inputLength) {
  let digitCount = 0;
  let plus = 0;
  let bad = 0;

  // Scan the number part. Digits are collected, noise is skipped, one
  // leading + is remembered, and anything else either starts the
  // extension tail (a letter or #) or makes the line invalid.
  while (i < inputLength) {
    const byte = input[i++];
    if (byte >= 48 && byte <= 57) { // 0-9
      digits[digitCount++] = byte;
      continue;
    }
    if (byte === 10) break; // LF: end of the line
    if (byte === 32 || byte === 9 || byte === 45 || byte === 46 ||
        byte === 47 || byte === 40 || byte === 41) {
      continue; // space, tab, hyphen, dot, slash, brackets: noise
    }
    if (byte === 43) { // +
      if (plus || digitCount) bad = 1; // a second +, or a digit before it
      plus = 1;
      continue;
    }
    if (byte === 13) continue; // the CR of a CR LF line end
    if ((byte >= 65 && byte <= 90) || (byte >= 97 && byte <= 122) ||
        byte === 35) {
      // The first letter or # starts the tail, which must be exactly an
      // extension: a marker (x, ext, ext., extension or #, any case),
      // optional blanks, 1 to 6 digits, optional blanks, end of line.
      // Letter comparisons use | 32, which folds upper case to lower
      // case and matches no other byte for a letter target.
      let tailOk = 1;
      const first = byte | 32;
      if (byte === 35 || first === 120) {
        // "#" or "x": the marker is already consumed.
      } else if (first === 101) { // e: must continue "xt"
        if ((input[i] | 32) !== 120 || (input[i + 1] | 32) !== 116) {
          tailOk = 0;
        } else {
          i += 2;
          const after = input[i];
          if (after === 46) {
            i++; // "ext."
          } else if ((after >= 65 && after <= 90) ||
                     (after >= 97 && after <= 122)) {
            // A letter after "ext" only fits "extension".
            if ((input[i] | 32) !== 101 || (input[i + 1] | 32) !== 110 ||
                (input[i + 2] | 32) !== 115 || (input[i + 3] | 32) !== 105 ||
                (input[i + 4] | 32) !== 111 || (input[i + 5] | 32) !== 110) {
              tailOk = 0;
            } else {
              i += 6;
            }
          }
          // Anything else leaves "ext" as the marker; the blank and
          // digit checks below judge what follows.
        }
      } else {
        tailOk = 0; // no marker starts with this letter
      }
      if (tailOk) {
        while (input[i] === 32 || input[i] === 9) i++;
        let extensionDigits = 0;
        while (input[i] >= 48 && input[i] <= 57) {
          extensionDigits++;
          i++;
        }
        if (extensionDigits === 0 || extensionDigits > 6) {
          tailOk = 0;
        } else {
          while (input[i] === 32 || input[i] === 9) i++;
          if (input[i] === 13) i++; // CR of a CR LF line end
          if (i < inputLength && input[i] !== 10) tailOk = 0;
        }
      }
      if (!tailOk) bad = 1;
      while (i < inputLength && input[i] !== 10) i++;
      if (i < inputLength) i++; // consume the LF
      break;
    }
    bad = 1; // any other character
  }

  if (outPos + 32 > output.length) {
    const bigger = Buffer.allocUnsafe(output.length * 2);
    output.copy(bigger);
    output = bigger;
  }

  // The international prefix: the first case that fits applies.
  let start = -1; // index in digits where the calling code begins
  if (!bad && digitCount > 0) {
    if (plus) {
      start = 0;
    } else if (digitCount >= 2 && digits[0] === 48 && digits[1] === 48) {
      start = 2; // 00
    } else if (digitCount >= 3 && digits[0] === 48 && digits[1] === 49 &&
               digits[2] === 49) {
      start = 3; // 011
    } else if (digits[0] === 48) {
      start = -1; // a trunk 0 naming no country
    } else if (digitCount === 10 && digits[0] >= 50) {
      // Ten digits beginning 2-9 with no prefix: North American.
      output[outPos++] = 43; // +
      output[outPos++] = 49; // 1
      for (let k = 0; k < 10; k++) output[outPos++] = digits[k];
      output[outPos++] = 10;
      continue lineLoop;
    } else {
      start = 0; // a calling code and national number, as if + stood there
    }
  }

  let valid = 0;
  let codeLength = 0;
  let nationalStart = 0;
  if (start >= 0) {
    const remaining = digitCount - start;
    // The shortest answer is a two-digit code with a six-digit national
    // number; the longest is a three-digit code, a trunk 0 and eleven
    // digits. Outside that band no table row can fit.
    if (remaining >= 8 && remaining <= 15) {
      const key = (digits[start] - 48) * 100 +
                  (digits[start + 1] - 48) * 10 +
                  (digits[start + 2] - 48);
      const info = lookup[key];
      if (info) {
        codeLength = info & 3;
        nationalStart = start + codeLength;
        // Drop exactly one trunk 0 where the table gives one.
        if ((info & 4) && digits[nationalStart] === 48) nationalStart++;
        const nationalLength = digitCount - nationalStart;
        if (nationalLength >= 6 && nationalLength <= 11 &&
            ((info >> (nationalLength + 3)) & 1)) {
          const firstNational = digits[nationalStart];
          if ((firstNational !== 48 || (info & (1 << 15))) &&
              (codeLength !== 1 || firstNational >= 50)) {
            valid = 1;
          }
        }
      }
    }
  }

  if (valid) {
    output[outPos++] = 43; // +
    for (let k = start; k < start + codeLength; k++) {
      output[outPos++] = digits[k];
    }
    for (let k = nationalStart; k < digitCount; k++) {
      output[outPos++] = digits[k];
    }
    output[outPos++] = 10;
  } else {
    output[outPos++] = 73; // I
    output[outPos++] = 78; // N
    output[outPos++] = 86; // V
    output[outPos++] = 65; // A
    output[outPos++] = 76; // L
    output[outPos++] = 73; // I
    output[outPos++] = 68; // D
    output[outPos++] = 10;
  }
}

writeFileSync('/output/' + inputName.slice(0, -3) + '.out',
              output.subarray(0, outPos));
