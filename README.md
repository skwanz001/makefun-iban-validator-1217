# Fastest Bulk IBAN Checksum Validator in Node

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/skwanz001/makefun-iban-validator-1217/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/skwanz001/makefun-iban-validator-1217/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Entry for the make.fun bounty
[u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9).

`main.ts` validates each input line as an IBAN in one pass over the raw
bytes: spaces are skipped, a-z is folded to A-Z, digits are consumed two
at a time, and the mod-97 remainder is reduced only when it passes 1e7,
keeping every intermediate in the small-integer range. Doomed lines are
skipped with a native `Buffer.indexOf` scan for the next newline.
Node.js standard library only, no dependencies.
