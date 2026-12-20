import { createUIMessageStream, type ChatTransport, type UIMessage } from "ai";
import { createParser } from "eventsource-parser";
import type { CommandContext } from "@x21labs/beam-plugin-sdk";
import { textOf } from "./chat.ts";

type Connection = { endpoint: string; model: string };
type Delta = {
  content?: string;
  reasoning?: string;
  reasoning_content?: string;
  tool_calls?: { index?: number; function?: { name?: string; arguments?: string } }[];
};

class ChatError extends Error {}

function statusError(status: number) {
  if (status === 401 || status === 403) return "Check the LLM API Key in AI Chat settings.";
  if (status === 404) return "Check the Base URL and model name in AI Chat settings.";
  if (status === 429) return "The server is rate limiting requests. Try again later.";
  return "The model server returned HTTP " + status + ". Check the endpoint and model.";
}

export function liveTransport(http: CommandContext["http"], config: Connection): ChatTransport<UIMessage> {
  return {
    reconnectToStream: async () => null,
    async sendMessages({ messages, abortSignal }) {
      const { endpoint, model } = config;
      if (!endpoint?.trim() || !model?.trim()) throw new ChatError("Set up an LLM profile in AI Chat settings.");
      // Never replay provider thinking or unexecuted tool requests as chat history.
      const history = messages.map(m => ({ role: m.role, content: textOf(m) })).filter(m => m.content);
      const body = JSON.stringify({ model: model.trim(), messages: history, stream: true });
      if (new TextEncoder().encode(body).length > 1024 * 1024) {
        throw new ChatError("Conversation too long. Start a new chat.");
      }
      return createUIMessageStream({
        onError: error => error instanceof ChatError ? error.message : "Could not read the model response.",
        async execute({ writer }) {
          writer.write({ type: "start", messageId: "reply-" + messages.length });
          let thinking = false, answering = false, finished = false, malformed = false;
          const tools = new Map<number, { id: string; name: string; args: string }>();
          function endThinking() {
            if (thinking) writer.write({ type: "reasoning-end", id: "thinking" });
            thinking = false;
          }
          function append(delta: Delta) {
            const reasoning = delta.reasoning_content || delta.reasoning;
            if (typeof reasoning === "string" && reasoning && !answering) {
              if (!thinking) writer.write({ type: "reasoning-start", id: "thinking" });
              thinking = true;
              writer.write({ type: "reasoning-delta", id: "thinking", delta: reasoning });
            }
            if (typeof delta.content === "string" && delta.content) {
              endThinking();
              if (!answering) writer.write({ type: "text-start", id: "answer" });
              answering = true;
              writer.write({ type: "text-delta", id: "answer", delta: delta.content });
            }
            for (const [position, call] of (delta.tool_calls ?? []).entries()) {
              endThinking();
              const index = call.index ?? position;
              if (!Number.isSafeInteger(index) || index < 0 || index >= 64) throw new Error();
              let tool = tools.get(index);
              if (!tool) {
                tool = { id: "call-" + index, name: call.function?.name || "Tool", args: "" };
                tools.set(index, tool);
                writer.write({ type: "tool-input-start", dynamic: true, toolCallId: tool.id, toolName: tool.name });
              }
              const fragment = call.function?.arguments;
              if (typeof fragment === "string" && fragment) {
                tool.args += fragment;
                writer.write({ type: "tool-input-delta", toolCallId: tool.id, inputTextDelta: fragment });
              }
            }
          }
          // HTTP chunks are arbitrary UTF-8 fragments and may split or combine SSE events.
          const parser = createParser({
            onEvent({ data }) {
              if (data === "[DONE]") { finished = true; return; }
              const payload = JSON.parse(data);
              if (payload.error) throw new Error();
              const choice = payload.choices?.[0];
              if (choice?.delta) append(choice.delta);
              if (choice?.finish_reason) finished = true;
            },
          });
          let response;
          try {
            response = await http(endpoint, {
              method: "POST", signal: abortSignal, body,
              onChunk(chunk) {
                if (abortSignal?.aborted || malformed) return;
                try { parser.feed(chunk); } catch { malformed = true; }
              },
            });
          } catch (error) {
            if (abortSignal?.aborted) return;
            if (/allow this|connect an account|permission missing/i.test(String(error))) {
              throw new ChatError("Check the Base URL and LLM API Key in AI Chat settings or update Beam.");
            }
            if (/proxy/i.test(String(error))) throw new ChatError("Check the proxy URL in AI Chat settings.");
            if (/timed out/i.test(String(error))) throw new ChatError("Request timed out. Check the model server and HTTP timeout in AI Chat settings.");
            if (/credential store/i.test(String(error))) throw new ChatError("Unlock the system credential store and allow Beam access to the saved API key.");
            throw new ChatError("Connection failed. Check the endpoint, proxy and model server.");
          }
          if (abortSignal?.aborted) return;
          if (response.status < 200 || response.status >= 300) throw new ChatError(statusError(response.status));
          if (response.body.trimStart().startsWith("{")) {
            const message = JSON.parse(response.body).choices?.[0]?.message;
            if (message) { append(message); finished = true; }
          } else {
            parser.feed("\n\n");
          }
          if (malformed || !finished) throw new ChatError("Incomplete response. Check the Base URL in AI Chat settings.");
          endThinking();
          if (answering) writer.write({ type: "text-end", id: "answer" });
          for (const tool of tools.values()) {
            let input: unknown;
            try { input = JSON.parse(tool.args || "{}"); } catch { input = tool.args; }
            writer.write({ type: "tool-input-available", dynamic: true, toolCallId: tool.id, toolName: tool.name, input });
          }
          if (!answering && !tools.size) throw new ChatError("The model returned no answer. Try a different prompt or model.");
          writer.write({ type: "finish" });
        },
      });
    },
  };
}
