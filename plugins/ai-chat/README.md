# AI Chat

This downloadable version supports older Beam clients. If **Settings → AI** is present, use the built-in chat for agent tools. Your existing conversations and profiles carry over. Re-enter your API key once if your provider requires one.

Choose **Quick AI** or type `ai` followed by your question. In the updated launcher, the search field moves to the bottom of the conversation for follow-ups. Press Esc to return to search. Quick AI stays in the launcher even when the chat window is already open. To continue in a larger window, choose **Open in AI Chat** after the response finishes or you stop it. This keeps the conversation and your unsent follow-up.

Choose **AI Chat** to open or focus the resizable chat window directly. The window manages your tabs and history. Quick chats appear in history when the window is opened or brought forward from the launcher. Both modes stream responses from the configured OpenAI-compatible Chat Completions server.

## Connect a model

Open **Settings → Plugins → AI Chat → Settings** in a Beam build with endpoint profiles and standalone chat support.

- No provider, URL, model or API key is preconfigured. On first launch choose **Open Settings**. Enter a profile name, your provider’s base URL (including its API version) and model name. Beam appends `/chat/completions` automatically. You can also paste the complete URL.
- Choose **Save Profile** to enable chat. Under **LLM Profiles**, use **Add Profile** for another blank draft. **Cancel** keeps your current profile active. Select a row to switch profiles. Use **…** to rename or delete a profile.
- If required, enter the raw key in **LLM API Key** before saving the profile. For an existing profile, choose **Save** beside the key. Beam adds the Bearer prefix. The eye button reveals only what you just typed. Choose **Replace** to change a saved key or **Remove** to clear it. Keys stay in the system credential store for this profile, exact URL and installed build. Re-enter the key after changing the URL, updating or reinstalling the plugin.
- The chat header has a compact profile selector when multiple profiles exist. Each profile has its own URL, model, key, timeout and proxy. Switch back to the same profile, model and endpoint to resume saved chats.
- Under **HTTP requests**, choose Automatic, Direct or Custom. Enter an HTTP or HTTPS proxy URL without credentials for Custom. Loopback connections always go directly to the server. Use HTTPS for remote services. Plain HTTP exposes your messages and API key to anyone who can read the traffic.

## Chat

- Enter sends a message. Shift+Enter adds a line. Stop keeps the response received so far.
- Expand **Thinking** when the provider supplies reasoning. Tool cards show requested inputs. This version never runs tools.
- **Copy Response** copies the answer as Markdown. Use **Copy** on a code block to copy just the code.
- **New Chat** opens a tab. Each tab gets its title from the first prompt. Entering a prompt directly from the launcher starts a separate conversation.
- Select a tab to switch conversations. Close it with **×** to keep it in history. Open tabs and the last active saved conversation return when you reopen the command.
- Use **…** at the right of the tabs to open **Chat history**. Reopen recent chats, archive them, restore them from **Archived**, or permanently delete them after confirmation.
- Unsent drafts stay in memory while switching tabs. Closing a tab or leaving the command stops its active stream and keeps the partial reply.

Each request includes the user and assistant text, excluding thinking and tool requests. The clipboard permission is used to copy responses. Beam’s local plugin storage holds saved messages, including any thinking and tool inputs returned by the model. Removing the plugin with **Also delete saved data** clears all histories. Your provider may keep requests and charge for them.

## Development

Run `pnpm install --frozen-lockfile`, `pnpm build ai-chat` and `node --test plugins/ai-chat/*.test.mjs` from the repository root. Install `plugins/ai-chat/ai-chat.beam-plugin` through **Settings → Plugins → Install from File…**. The worker uses the AI SDK directly. Tests use the shadcn AI SDK helper to generate deterministic streams.
