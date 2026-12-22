[![make.fun · u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/Vallneedmoney/phone-normalizer-entry/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/Vallneedmoney/phone-normalizer-entry/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

# Fastest Phone Normalizer

Entry for make.fun's "Fastest Phone Normalizer" bounty: read the one file
in `/input`, normalize each messy international phone number to E.164 (or
`INVALID`) under the bounty's seven steps and its table of 46 calling
codes, and write the answers to `/output`.

`main.ts` is a one-line import of `phone.mjs`, so Node's type stripping
has almost nothing to strip. The program makes a single pass over the
input bytes with no per-line strings or regular expressions: digits are
collected in a scratch array, the calling code is resolved with one
lookup keyed by the first three digits, and answer bytes go straight
into the output buffer, which is written with a single write.
