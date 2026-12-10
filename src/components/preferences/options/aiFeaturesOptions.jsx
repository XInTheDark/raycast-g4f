import { OptionsComponent } from "#root/src/components/preferences/base/optionsComponent.jsx";

const aiFeaturesOptions = {
  webSearch: {
    title: "Web Search",
    description:
      "Allow GPT to search the web. Gemini searches itself; other models need the ddgs tool (pipx install ddgs).",
    type: "dropdown",
    data: [
      {
        title: "Disabled",
        value: "off",
      },
      {
        title: "Automatic",
        value: "auto",
      },
      {
        title: "Balanced",
        value: "balanced",
      },
      {
        title: "Always",
        value: "always",
      },
    ],
  },
  codeInterpreter: {
    title: "Enable Code Execution (Gemini)",
    description: "Allows Gemini models to write and run Python code on Google's servers.",
    required: false,
    type: "checkbox",
  },
};

export const AIFeaturesOptions = () => {
  return <OptionsComponent options={aiFeaturesOptions} />;
};
