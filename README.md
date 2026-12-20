# CadenceLock

Try typing the same phrase twice, once normally and once with a long pause in the middle. The green bars show where your timing changed. The blue bars show the average gap between those keys during setup.

![An unlock attempt with a 92.4% rhythm match and the nine gaps plotted side by side](docs/verify.png)

## Try it locally

Run `python -m http.server 8743 --bind 127.0.0.1` from this folder and open [localhost](http://127.0.0.1:8743/). The page uses plain HTML, CSS and JavaScript. It needs localhost or HTTPS for the browser's Web Crypto API.

Use a physical keyboard and a made-up phrase of 2 to 48 characters. Press Enter after each take. You can correct a typo with Backspace. Submitting a different phrase resets setup to take one. After three matching takes in a row, `averageProfile` averages the first gap across the three takes, then the second gap and so on.

![The first of three takes with an empty timing graph](docs/enroll.png)

The profile in localStorage contains the average gaps, a random salt and a SHA-256 digest of the salt and phrase. Reset profile removes it. The five most recent attempts stay on screen until you reload. This is a timing experiment. Anyone with access to the browser can change the stored data, so don't use a real password.

## What happens after five letters, two Backspaces and Shift?

In [app.js](app.js), `handleKey` records `performance.now()` once per printable key. Typing `abcde` gives me five timestamps. Each Backspace removes the last character and calls `times.pop()`. Now I have `abc` and three timestamps. Shift alone adds nothing. Shift + F gives me `abcF`, four timestamps and three gaps.

The next gap includes time spent correcting the mistake. The field always adds characters at the end. Holding a key doesn't add repeats. Paste and drop are blocked during both setup and verification. Escape or Clear empties the text and timings together.

## What score does 300 ms get against 200 ms?

In strict mode, [compareRhythm](score.js) gives that gap **50%**. I'm 100 ms off a 200 ms target, so the score is `1 - 100 / 200 = 0.5`. Each gap bottoms out at zero. I use a 1 ms minimum divisor for timestamps that land on the same clock tick. I average the gap scores and round the percentage to one decimal place. Different gap counts score zero.

At the default 25% tolerance, I need at least 75% overall. At 50% tolerance, a 50% score passes if the phrase is right. The slider changes the cutoff for the next attempt. It leaves the score alone. In the first screenshot, the wrong phrase scored 82.3% and still failed.

Normalized mode multiplies each typed gap by the saved mean divided by the typed mean before scoring. For example, typing 150 and 300 ms against 100 and 200 ms gives 100% normalized and 50% strict. A single gap has no pattern to compare, so I use strict scoring for it. I also skip scaling if either mean is zero. The chart always shows raw times.

## Which pause should I try again?

When I get the phrase right but miss the cutoff, the chart highlights the gap with the largest relative timing error in the selected mode. In this run I paused for 861 ms between keys four and five. My usual gap was 234 ms.

![Gap four highlighted after a slow attempt](docs/gaps.png)

Click any pair of bars, or Tab to the chart and use the arrow keys. Home and End jump to the first and last gaps. To start fresh, select the entire phrase and type over it. The old timestamps go away with the text.

## Checks

Run `node --test score.test.cjs` to check the timing math. Node is only needed for the tests. Try two matching takes and a different third one. Setup should go back to take one. A two-character profile has just one gap, so only Strict is available. In the browser, try refreshing after setup, entering a different phrase, changing the tolerance and switching modes. A sixth unlock attempt should replace the oldest one.
