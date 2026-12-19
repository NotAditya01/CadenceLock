function intervals(times) {
  return times.slice(1).map((time, i) => time - times[i]);
}

function averageProfile(takes) {
  return takes[0].map(
    (_, i) => takes.reduce((sum, take) => sum + take[i], 0) / takes.length,
  );
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function compareRhythm(expected, actual, normalized) {
  if (!expected.length || actual.length !== expected.length)
    return { score: 0, worst: -1 };
  const speed =
    normalized && actual.length > 1 && mean(actual) > 0 && mean(expected) > 0
      ? mean(expected) / mean(actual)
      : 1;
  const errors = expected.map((gap, i) => {
    const error = Math.abs(actual[i] * speed - gap);
    return error / Math.max(1, gap);
  });
  const scores = errors.map((error) => Math.max(0, 1 - error));
  return {
    score: Math.round(mean(scores) * 1000) / 10,
    worst: errors.indexOf(Math.max(...errors)),
  };
}
