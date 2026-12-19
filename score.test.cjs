const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");

const source = readFileSync(__dirname + "/score.js", "utf8");
const { intervals, averageProfile, compareRhythm } = runInNewContext(
  source + "\n({intervals, averageProfile, compareRhythm})",
);

const similarity = (...args) => compareRhythm(...args).score;

test("five timestamps make four gaps", () => {
  assert.deepEqual(intervals([0, 150, 250, 350, 525]), [150, 100, 100, 175]);
  assert.deepEqual(intervals([]), []);
});

test("each position has its own average", () => {
  assert.deepEqual(
    averageProfile([
      [100, 210],
      [110, 200],
      [120, 190],
    ]),
    [110, 200],
  );
});

test("the brief's 200 ms to 300 ms example", () => {
  assert.equal(similarity([200], [300], false), 50);
  assert.equal(similarity([200], [300], true), 50);
});

test("only normalized scoring ignores a consistent speed change", () => {
  assert.equal(similarity([100, 200], [150, 300], true), 100);
  assert.equal(similarity([100, 200], [150, 300], false), 50);
  assert.ok(similarity([100, 200], [300, 150], true) < 100);
});

test("a long pause cannot cancel a perfect gap", () => {
  assert.equal(similarity([100, 200], [100, 2000], false), 50);
});

test("empty or mismatched attempts cannot earn points", () => {
  assert.equal(similarity([], [], true), 0);
  assert.equal(similarity([100, 200], [100], false), 0);
});

test("equal timestamps never divide by zero", () => {
  assert.equal(similarity([0, 0], [0, 0], true), 100);
  assert.equal(similarity([200, 200], [0, 0], true), 0);
});

test("the largest relative miss can differ from the longest pause", () => {
  assert.equal(compareRhythm([100, 500], [180, 610], false).worst, 0);
});

test("feedback follows the chosen scoring mode", () => {
  const expected = [100, 100, 100];
  const actual = [100, 180, 200];
  assert.equal(compareRhythm(expected, actual, false).worst, 2);
  assert.equal(compareRhythm(expected, actual, true).worst, 0);
  assert.equal(compareRhythm(expected, [], true).worst, -1);
});
