# Repository Guidelines

## Project Structure & Module Organization

- `src/`: Raycast extension source. Command entrypoints live at `src/*.jsx` and should match `package.json` command names (e.g., `aiChat` → `src/aiChat.jsx`).
- `src/api/`: provider plumbing, HTTP and streaming.
  - `src/api/Providers/`: one module per provider. A provider is an async generator of text chunks that throws on failure.
- `src/aiChat/`: AI Chat state. All chat changes go through `store.js`, which saves each chat under its own id.
- `src/aiCommand/`: the logic and views shared by the AI commands (entry: `src/api/gpt.jsx`).
- `src/imageChat/`: state of Generate Images.
- `src/components/`: shared UI components used by commands.
- `src/helpers/`: utilities (file processing, custom command placeholders, updates).
- `src/classes/`: core data models (message types).
- `test/`: `node --test` suites. `test/helpers/load.js` bundles source modules with a stubbed Raycast API.
- `assets/`: icons and images used by commands (e.g., `assets/gpt-icon.png`).

## Build, Test, and Development Commands

- `npm ci`: reproducible install (matches CI).
- `npm test`: run the test suite.
- `npm run dev`: start Raycast dev mode (`ray develop`) for interactive testing in Raycast.
- `npm run build`: build the extension to `dist/` (`ray build -e dist`).
- `npm run lint`: run lint checks (`ray lint`).
- `npm run fix-lint`: auto-fix lint/format issues (`ray lint --fix --relaxed`).

CI runs on Node.js 22.

## Coding Style & Naming Conventions

- JavaScript/JSX with ESM (`type: "module"`): use `import`/`export` (avoid `require`).
- Formatting: Prettier (print width 120, double quotes). Prefer 2-space indentation and let tooling format.
- Naming: command files use `camelCase.jsx` (e.g., `askAboutSelectedText.jsx`); provider files are typically lowercase in `src/api/Providers/`.

## Testing Guidelines

- Tests live in `test/*.test.js` and run with `npm test`. They must not need the network: use `test/helpers/server.js`.
- Add a regression test with every bug fix.
- Also run `npm run lint` and `npm run build`, then smoke-test the affected command(s) using `npm run dev` in Raycast.

## Commit & Pull Request Guidelines

- Commits use short, imperative summaries (e.g., “Fix lint”, “Add Gemini 3 models”). Include provider/model names when relevant.
- PRs should include: a clear description, linked issue(s) if applicable, and screenshots/GIFs for UI changes.
- Before opening a PR, ensure `npm test`, `npm run lint` and `npm run build` pass locally.
- Never commit secrets (API keys/tokens). Use Raycast preferences or local env vars (e.g., `OPENAI_API_KEY`) for development.

