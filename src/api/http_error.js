/// Turns a failed HTTP response into an Error that is readable in the UI.

const errorDetail = (text) => {
  if (text.trimStart().startsWith("<")) return "the server returned an HTML page instead of an API response";
  try {
    const json = JSON.parse(text);
    const detail = json.error?.message ?? json.error ?? json.message ?? json.detail ?? text;
    return typeof detail === "string" ? detail : JSON.stringify(detail);
  } catch {
    return text;
  }
};

export const httpError = async (response) => {
  const text = await response.text().catch(() => "");
  const detail = errorDetail(text).slice(0, 500);
  const error = new Error(`${response.status} ${response.statusText}${detail ? `: ${detail}` : ""}`);
  error.status = response.status;
  return error;
};
