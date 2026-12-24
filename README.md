# Learning Passport

**[Open it](https://amogh-code.github.io/learning-passport/)** · [Product](https://amogh-code.github.io/learning-passport/product.html) · [About](https://amogh-code.github.io/learning-passport/about.html) · [How it's made](https://amogh-code.github.io/learning-passport/made.html) · [Straight to the passport](https://amogh-code.github.io/learning-passport/play.html)

![A cherry red cover with a passport that fills itself: a sum is solved, three dots fill, and a rubber stamp comes down](shots/page.jpg)

A passport you fill by showing what you can do. Press a stamp, solve fresh challenges until you are three ahead, and the ink is yours. The stamp holds the whole test, so anyone can run it again.

Six territories: maths, Python, chess, paper folding, playing by ear and the world map. Six levels each. A wrong answer plays the solution as a picture.

## The rule

A right answer moves you one up, a wrong one moves you one down. Someone who solves 3 in 4 is three times likelier to get one right than someone who solves 1 in 4, so every step is a factor of three. Three ahead is 27 to 1. This is Wald's sequential test in its simplest form.

## What is in a stamp

The seed, your answers, your times and an Ed25519 signature. Never a score. To check a stamp, the page makes the same challenges again, marks the answers again and works the level out for itself. It fits in one QR code, and the same signature covers an Open Badges 3.0 file.

A stamp earned alone has a striped number. For a solid one, somebody opens your stamp on their device and you do it again in front of them, with challenges their device picks on the spot.

## What was checked

| Check | Result |
|---|---|
| Programs run in the small Python here and in CPython | 9,000, no differences |
| Chess move generator against the published counts | 4 positions, all match |
| Single changed bytes in a real stamp | none pass |
| QR codes read back by another QR reader (jsQR) | 300 of 300 |
| Badge signature checked by a separate Python program | holds, and a changed badge is refused |
| Simulated bluffers who solve 1 in 4, one level | 3.3% get the stamp |
| Simulated people finding their level | within one level 86% to 99% of the time, more often too high than too low |

Not checked: the levels on real people (only chess uses real ratings), and whether a stamp predicts anything outside these six skills.

## Run it

No build step and no packages to install.

```
npm start           # http://localhost:8080
npm test            # 20 tests of the engine
npm run simulate    # the simulated people above
npm run test:pages  # every page at eight screen sizes, every toy by mouse, touch and keyboard (needs Playwright)
npm run pictures    # takes every screenshot again by playing the real thing (needs Playwright)
npm run version     # run before publishing, so returning visitors get the new files
```

`index`, `product`, `about` and `made` are the pages around it, and `play.html` is the passport itself. `src/core` is the engine, `src/tracks` the six territories, `src/ui` the passport, `src/site` the four pages.

## Credits

[Lichess puzzles](https://huggingface.co/datasets/Lichess/chess-puzzles) (CC0). [Natural Earth](https://www.naturalearthdata.com/) outlines (public domain). [noble-ed25519 and noble-hashes](https://github.com/paulmillr/noble-ed25519) (MIT). Fonts: Sofia Sans, Sofia Sans Extra Condensed, Red Hat Mono and B612 Mono (SIL Open Font License). Code is MIT.

Not connected to UNICEF's programme called The Learning Passport.
