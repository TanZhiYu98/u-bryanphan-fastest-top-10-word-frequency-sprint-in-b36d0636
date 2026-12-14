# Top ten words by frequency

[![make.fun competition](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![Entry rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/TanZhiYu98/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard)
[![Result and reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/TanZhiYu98/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

The program counts lowercase ASCII words separated by spaces, tabs, CRs or LFs. It writes up to ten lines in descending frequency order. Ties go to the lexicographically smaller word, so `ab` precedes `aba`.

## Run

Use Node.js 22.23.4. Place one file named `<id>.in` in an input directory and create an empty output directory. For example, with `input/sample.in` in the current directory, this writes `output/sample.out`.

```sh
MAKEFUN_INPUT_DIR=./input MAKEFUN_OUTPUT_DIR=./output node main.ts
```

The default directories are `/input` and `/output`. The entry runs synchronously and uses only the Node standard library.

## Counting and ranking

The scanner reads the file into one buffer. For words up to three letters, each letter supplies a base-27 digit. Zero fills unused positions, so scanning the counters in index order visits shorter prefixes first.

Longer words stay in the buffer. A hash locates a slot in a linear probing table, and a match requires equal lengths and equal bytes throughout the word. The table doubles when more than half full.

A sorted list holds at most ten winners. Once it fills, the last count gives a lower bound for new candidates. For a tie at that boundary, the scanner can discard a word whose first letter already sorts after the last winner's.

## Tests

Run `node tests/check.mjs` for generated cases, including hash collisions, table growth and seeded comparisons with a full sort. Each case runs in two fresh processes and must produce identical bytes. Pass the unpacked kit directory as an argument to check the four public examples as well.
