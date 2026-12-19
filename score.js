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

function similarity(expected, actual, normalized) {
  if (!expected.length || actual.length !== expected.length) return 0;
  const speed =
    normalized && actual.length > 1 && mean(actual) > 0 && mean(expected) > 0
      ? mean(expected) / mean(actual)
      : 1;
  const scores = expected.map((gap, i) => {
    const error = Math.abs(actual[i] * speed - gap);
    return Math.max(0, 1 - error / Math.max(1, gap));
  });
  return Math.round(mean(scores) * 1000) / 10;
}
