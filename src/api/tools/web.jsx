import { showToast, Toast } from "@raycast/api";

import { ddgsRequest } from "#root/src/api/tools/ddgs.js";
import { has_native_web_search } from "#root/src/api/providers.js";
import { Preferences } from "../preferences.js";

export const webToken = "<web_search>",
  webTokenEnd = "</web_search>",
  webResultsToken = "<web_search_results>";

export const webSystemPrompt = `You are given access to make searches on the Internet. The format for making a search is:
1. After the user sends a message, you will decide whether to make a search. If you choose to make a search, you will output a single message, starting with the word ${webToken}, followed by ONLY your web search query. After your search query, you must output the token ${webTokenEnd} to denote the end of the search query. Keep your search query very concise.
2. The system will then append the web search results at the end of the user message, starting with the token ${webResultsToken}. Take note that the user CANNOT SEE the content after ${webResultsToken} - YOU should use these results appropriately to improve your response. Additionally, If the web search results are already present in the user's message, then you MUST NOT request another web search.

IMPORTANT! You should choose to search the web ONLY if ANY of the following circumstances are met:
1. User is asking about current events or something that requires real-time information (news, sports scores, 'latest' information, etc.)
2. User is asking about some term you are unfamiliar with (e.g. if it's a little-known term, if it's a person you don't know well, etc.)
3. User is asking about anything that involves numerical facts (e.g. distances between places, population count, sizes, date and time, etc.)
4. User explicitly asks you to search or provide links to references.
If the user's query does NOT require a web search, YOU MUST NEVER run one for no reason. However, you must not refuse to search the web if the user asks you to do so.
If you are highly unsure about whether to make a search (e.g. if the user's query is vague or if you think you are unfamiliar with the query to a certain extent), you may directly ask the user for clarification.

When using web search results, you are encouraged to cite references where appropriate, using inline links in standard markdown format.
You are also allowed to make use of web search results from previous messages, if they are STRONGLY RELEVANT to the current message.

When you are not running a web search, respond completely as per normal - there is NO NEED to mention that you're not searching.
Remember that you MUST NOT make up any false information.`;

export const systemResponse = "Understood. I will strictly follow these instructions in this conversation.";

const unavailableNote = "Web search is unavailable right now. Answer from your own knowledge and say so.";

// Extract the query from a response in which the model asked for a search.
export const parseSearchQuery = (response) => {
  const start = response.indexOf(webToken);
  if (start === -1) return null;
  const end = response.indexOf(webTokenEnd, start);
  const query = response.substring(start + webToken.length, end === -1 ? undefined : end).trim();
  return query || null;
};

export const formatWebResult = (webResponse, webQuery) => {
  return `\n\n${webResultsToken} for "${webQuery}":\n\n${webResponse}`;
};

// Search the web and format the results for appending to a prompt.
// A failed search is reported to the user and to the model, instead of looking like an empty result.
export const getFormattedWebResult = async (query) => {
  query = query.trim().substring(0, 400); // Limit query length to 400 characters
  await showToast(Toast.Style.Animated, "Searching the web");

  try {
    return formatWebResult(await ddgsRequest(query), query);
  } catch (error) {
    console.log(error);
    await showToast(Toast.Style.Failure, "Web search failed", error.message);
    return formatWebResult(unavailableNote, query);
  }
};

// Check if web search should be enabled.
// If called in AI commands, we return a boolean - whether to use web search or not.
// Otherwise, we return a string - the mode of web search.
// Note: providers with their own search handle it separately
export const web_search_mode = (type, provider = null) => {
  const pref = Preferences["webSearch"];
  if (type === "gpt") {
    // AI commands
    return ["balanced", "always"].includes(pref) && !has_native_web_search(provider);
  } else if (type === "chat") {
    // AI Chat
    return pref === "balanced" ? "auto" : pref;
  } else {
    return pref;
  }
};
