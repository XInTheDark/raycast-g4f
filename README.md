# Raycast-G4F (GPT4Free)

**Use AI models on Raycast for free, plus full support for custom APIs.**

Homepage · [Privacy Policy](Privacy.md) · [FAQs](#FAQs) · [Discord][discord-invite]

## Screenshots

<img src=https://github.com/user-attachments/assets/1085b901-c72f-4bd9-9a37-473057e95393 width=400 alt="1">
<img src=https://github.com/user-attachments/assets/fb74f124-f1ac-4957-928e-363394ac0c3b width=400 alt="2">
<img src=https://github.com/user-attachments/assets/cf425e1a-8eaa-49d1-af31-e5fe8c6702db width=400 alt="3">
<img src=https://github.com/user-attachments/assets/7ab0da34-8f4d-4414-9548-901336e85588 width=400 alt="4">

## Getting Started

"If you like the extension, please consider giving it a ✨star✨ tysm!" - the developer, probably

### Prerequisites

- Install the [Raycast app](https://raycast.com/).
    - Currently, Raycast is only available for macOS. Windows support is [in progress](https://www.raycast.com/windows).
- Install [Node.js](https://nodejs.org/).
    - The minimum version recommended is `v20.18.1`. If you're using an older version, you may encounter issues.

### Installation

This extension is currently not available on the Raycast Extension store, but
installation from source is extremely simple.

1. Download the source code from [the latest release](https://github.com/XInTheDark/raycast-g4f/releases/latest), or
   clone the repository.
2. Navigate to the directory, and open a Terminal window at the downloaded folder.
3. Run `npm ci --omit=dev` to install required dependencies.
4. (Optional) Run `pipx install ddgs` to enable web search for models that can't search by themselves.
5. Run `npm run dev` to build and import the extension.

The extension, and its full set of commands, should then show up in your Raycast app.

#### Troubleshooting

Please open an issue if any unexpected problems occur during installation.

### Updating

#### Automatically

There is built-in support for updating within the extension itself! Simply run the "Check for Updates" command in the
extension, and it will take care of the update process for you. Furthermore, the "Automatically Check for Updates"
feature is available in the preferences (enabled by default).

#### Manually

In the command line, run `git pull`, `npm ci --omit=dev` and `npm run dev` (in that order).

You might want to update manually if the automatic update doesn't work (please also open a GitHub issue if this is the
case);
updating manually also allows you to fetch and view the latest changes to the source code.

## Summary

- ▶️️ Streaming support - see messages load in real-time, providing a seamless experience.
- ⚡ Ask anything from anywhere - with 18 commands available, there's something for you no matter what you need.
- 💪 Support for many providers & models (more info below!)
- 💬 Chat command - interact with the AI in a conversation, and your chat history will be stored in the extension.
- 🌐 Web search - let GPT search the web for the latest information.
- 📄 File upload - text and document files work with every model; images need Google Gemini or a vision-capable custom
  API; audio and video need Google Gemini.
- 🎨 Image generation.
- ✏️ Custom AI Commands - create your own commands with custom prompts!

## Providers & Models

| Provider                     | Models                                    | Key needed   | Images and media           |
|------------------------------|-------------------------------------------|--------------|----------------------------|
| Pollinations (default)       | openai-fast                               | No           | No                         |
| Google Gemini                | latest Flash and Pro, 3.x models          | Free API key | Images, PDF, audio, video  |
| Raycast AI                   | whatever your Raycast version offers      | Raycast Pro  | No                         |
| Custom API (OpenAI or Claude)| any                                       | Your own     | Images, if the model can   |

Keyless services come and go, and they limit how much you can use them. If Pollinations is busy or gone, add a free
Gemini key (below) or a custom API.

### Custom APIs

The extension fully supports custom APIs! You can use any OpenAI-compatible or Anthropic API.

Get started by reading the [help page][local-api-help].

### Google Gemini

1. Go to https://aistudio.google.com/app/apikey and sign in.
2. Click on "Create API Key" and follow the instructions there.
3. Paste the key into Preferences → Google Gemini. Several keys can be separated by commas.

### File Processing Backends

The extension supports multiple backends for processing uploaded files:

- **Simple**: Basic text file processing for .txt, .md, .js, .py and other text-based files
- **MarkItDown**: Advanced processing for PDF, Word, Excel, PowerPoint and other document formats
  - Requires: `pipx install 'markitdown[all]'`
- **Docling**: State-of-the-art document processing with OCR support
  - Requires: `pipx install docling`

You can configure the file processing backend in Preferences → General → File Processing Backend.

## Features

> [!NOTE]
> As of v5.0, the extension preferences are now found in the "Preferences" command. Please use this command to access
> the preferences instead of the Raycast preferences.

### Web Search

Let GPT decide to search the web for information if it does not have enough knowledge or context. Google Gemini uses
Google Search by itself. Other models use the [`ddgs`](https://github.com/deedy5/ddgs) command line tool, which you
install with `pipx install ddgs`.

#### Usage

Enabling web search is fast and easy. Go to the extension preferences, and the "Web Search" option will be available.
There are 4 options:

- Disabled (default)
- Automatic: Enable Web Search only in AI Chat. GPT will automatically decide when to use it.
- Balanced: Use Web Search in every query for AI commands¹, and automatically in AI Chat. This is basically an extension
  of the "Automatic" option.
- Always: Always use Web Search for every query, both in AI Chat and in commands¹.

*¹: Commands that support Web Search are: Ask AI, Ask About Selected Text, Explain. Other commands will not use Web
Search.*

Web Search is also available in the following commands:

- Custom AI Commands: You can enable Web Search for each command individually.
- AI Chat: You can enable Web Search for each chat individually.
- AI Presets: You can enable Web Search for each preset individually.

### Smart Chat Naming

Let GPT automatically come up with a name for the current chat session after you send the first message. For example,
this is similar to what the ChatGPT web UI does.

### Automatically Check for Updates

Let the extension automatically check for updates every day. If a new version is available, you will be notified,
along with the option to update the extension with a single click.

### Persistent Storage

Enable more persistent storage of the extension's data, like AI Chat data or Custom Commands.
This will back up a copy of this data to files on your computer. Useful for saving large amounts of data.
*Note: With this option off, your data is already well preserved. Do not enable this if you have sensitive data.*

### Enable Cursor Icon

Show a cursor icon when the response is loading - cosmetic option only.

### Code Execution

Lets Google Gemini models write and run Python code on Google's servers.

---

## FAQs

### Why is this extension not on the official Raycast store?

- By default, this extension comes with a number of third-party providers which you can use for free. Raycast doesn't
  like that because it's not possible to entirely verify the quality of these providers. (I do provide all the privacy
  details [here](Privacy.md), though, and the extension is open-source.) ...and also because they're selling their own
  AI.
- Also, for me as a developer, publishing updates to the Raycast store is too slow and troublesome; I have to submit a
  PR, wait a week for it to be reviewed, and possibly have it rejected. This is not a good experience for me or for
  users.
- Thus, the extension will have to be installed from source. Regarding this, I apologize as it's indeed more complicated
  than downloading it from the store. I have tried my best to make the installation process quick and streamlined -
  please do provide feedback on whether it was simple enough!

### How does this extension compare to the paid Raycast AI? Why should I use this instead?

I’ve noticed many users subscribing to Raycast AI, which is quite expensive, and then only using it for a few casual
chats a day. Honestly, that’s unnecessary.
**Here’s my honest suggestion: Everyone should first try out raycast-g4f.** Here’s why:

- **Freedom**. You get to choose whatever provider/API to use, and can even add multiple at once. OpenAI, Anthropic,
  Google…
  basically any API out there. (“Can I use my OpenAI API Key in Raycast AI?” No, you can’t.) That also means your AI
  access isn’t just locked inside Raycast. (“Can I use my Raycast AI in other apps?” No, you can’t.)
- **Price**. This extension is completely free to use if you're sticking with the built-in providers. And if you want to
  use
  your own API, you pay only for what you use. That’s cheaper than raycast AI. There is no fixed price - you can choose
  whatever provider you want. You can even run models locally and connect them to the extension.
- **Privacy**. The extension is open source and it respects your privacy. Everything is stored only on your device, and
  you
  choose what data you send.

### Why is the UI worse than Raycast AI?

- Because the developer API that Raycast provides is limited, it's not possible to replicate the Raycast AI interface
  exactly.
  The components I can use are very simple, and a lot of the features in built-in Raycast commands are not available to
  extension developers.
- However, I've spent a lot of effort trying to make the UI really intuitive, and I'm always open to feedback on how to
  improve it!

### The extension isn't working! (e.g. I get an error instead of a response)

- Sometimes third party providers can be slow or unresponsive. If you're experiencing this issue, please try again in a
  few minutes; or if the problem persists, please try switching to another provider.
- If you've tried various providers and the issue still persists, please open an issue on GitHub!

### How do I contribute to the extension?

- I welcome all contributions! If you have an idea for a new feature, or if you've found a bug, please open an issue.
- If you'd like to contribute code, please open a pull request, and I'll make sure to review it as soon as possible.

---

[![Powered by DartNode](https://dartnode.com/branding/DN-Open-Source-sm.png)](https://dartnode.com "Powered by DartNode - Free VPS for Open Source")

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=XInTheDark/raycast-g4f&type=Date)](https://star-history.com/#XInTheDark/raycast-g4f&Date)

## License & Acknowledgements

License: GPLv3. Full license is found in LICENSE.txt.

The code base is derived from [Raycast Gemini](
https://github.com/raycast/extensions/tree/main/extensions/raycast-gemini) by Evan Zhou.

Some of the code in this repository was inspired or ported from the
original [gpt4free](https://github.com/xtekky/gpt4free) project (written in Python).


[active-badge]: https://img.shields.io/badge/Active-brightgreen

[inactive-badge]: https://img.shields.io/badge/Inactive-red

[unknown-badge]: https://img.shields.io/badge/Unknown-grey

[local-api-help]: https://github.com/XInTheDark/raycast-g4f/wiki/Help-page:-Using-Custom-APIs

[discord-invite]: https://discord.gg/u3xTX79DkJ
