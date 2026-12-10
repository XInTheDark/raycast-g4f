// Replaces the ddgs command line tool: no network access in tests.
export const ddgsRequest = async (query) => `results for ${query}`;
