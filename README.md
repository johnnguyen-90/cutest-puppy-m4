# Cutest Puppy — drawn entirely with code

[![Draw the Cutest Puppy](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8?utm_source=github&utm_medium=readme&utm_campaign=u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)
[![Rank](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/johnnguyen-90/cutest-puppy-m4/rank.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)
[![Reward](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/johnnguyen-90/cutest-puppy-m4/reward.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8?utm_source=github&utm_medium=readme&utm_campaign=u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)

Entry for the make.fun bounty [Draw the Cutest Puppy](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8).

`main.ts` is a small procedural painter: it draws one cartoon puppy —
oversized glossy eyes, floppy caramel ears, a pink bow, tongue out,
blush cheeks — from signed-distance shapes into a pixel buffer and
encodes the result as a PNG using only the Node standard library.
No image assets, no copied artwork; the same program always draws the
same picture.

Run it with Node 22+:

```
node main.ts            # writes /output/entry.png (1024x1024)
```

Set `MAKEFUN_OUTPUT_DIR` to write somewhere else. The program re-reads
the file it wrote and verifies the PNG signature, dimensions and the
1 MiB cap before exiting.
