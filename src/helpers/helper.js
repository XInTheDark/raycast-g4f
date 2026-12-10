/// Helper file with no dependencies

export const formatDate = (dateToCheckISO) => {
  // Calculate the date difference between the current date and the date to check
  // and format it like: 2y, 3mo, 4d, 5h, 6m (no seconds because updates will be too frequent)

  const d1 = new Date(),
    t1 = d1.getTime();
  const d2 = new Date(dateToCheckISO),
    t2 = d2.getTime();
  const diff = t1 - t2;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const months = Math.floor(days / 30);
  const years = Math.floor(months / 12);

  let formatted = "now";
  // we only want one unit of time, and it should be the largest unit
  for (const [unit, value] of [
    ["y", years],
    ["mo", months],
    ["d", days],
    ["h", hours],
    ["m", minutes],
  ]) {
    if (value > 0) {
      formatted = `${value}${unit}`;
      break;
    }
  }

  return formatted;
};

export const removePrefix = (str, prefix) => {
  if (str.startsWith(prefix)) {
    return str.substring(prefix.length);
  }
  return str;
};

export const current_datetime = () => {
  return new Date().toLocaleString("en-US", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

// Convert a string like "cmd+opt+n" to an object like { modifiers: ["cmd", "opt"], key: "n" }
export const stringToKeyboardShortcut = (str) => {
  str = str.toLowerCase();
  let parts = str.split("+").map((x) => x.trim());
  let key = parts.pop();
  if (key.length !== 1) {
    return null;
  }

  let modifiers = parts;
  if (modifiers.length === 0) {
    return null;
  }

  return { modifiers, key };
};

export const getFileFromURL = (file) => {
  return decodeURIComponent(removePrefix(file, "file://"));
};
