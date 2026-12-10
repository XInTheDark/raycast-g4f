// Compares dotted version numbers numerically: positive if `a` is newer than `b`.
export const compareVersions = (a, b) => {
  const parse = (version) =>
    String(version)
      .split(".")
      .map((part) => parseInt(part, 10) || 0);
  const [left, right] = [parse(a), parse(b)];

  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
};
