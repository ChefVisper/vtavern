import { openai } from "./openAICompatible";
import {
  base,
  headers,
  stream,
  taskInstruction,
  reasoningText,
  type Provider,
} from "./types";
import { totalOutput } from "../generation/thinking";

export const chatEndpoints: Record<string, string> = {
  OpenAI: "https://api.openai.com/v1",
  Gemini: "https://generativelanguage.googleapis.com/v1beta/openai",
  Groq: "https://api.groq.com/openai/v1",
  Mistral: "https://api.mistral.ai/v1",
  DeepSeek: "https://api.deepseek.com/v1",
  "Together AI": "https://api.together.xyz/v1",
};

export const chat: Provider = {
  ...openai,
  async generate(r) {
    if (!r.connection.model.trim())
      throw Error("Enter a chat model in Connection.");
    const s = r.settings;
    const response = await fetch(base(r.connection) + "/chat/completions", {
      method: "POST",
      headers: headers(r.key),
      signal: r.signal,
      body: JSON.stringify({
        model: r.connection.model,
        messages: [
          {
            role: "system",
            content: taskInstruction(r.purpose, r.writingPreset),
          },
          { role: "user", content: r.prompt },
        ],
        temperature: s.temperature,
        top_p: s.top_p,
        stream: s.streaming,
        max_tokens: totalOutput(s),
        ...(s.frequency_penalty
          ? { frequency_penalty: s.frequency_penalty }
          : {}),
        ...(s.presence_penalty ? { presence_penalty: s.presence_penalty } : {}),
      }),
    });
    if (!response.ok)
      throw Error(
        "Chat request failed (HTTP " +
          response.status +
          "). Check the endpoint, model and key.",
      );
    if (s.streaming)
      return stream(response, r.onToken, (o) => {
        const delta = o.choices?.[0]?.delta;
        const thought = reasoningText(delta);
        if (thought) r.onReasoning?.(thought);
        return delta?.content || "";
      });
    const message = (await response.json()).choices?.[0]?.message;
    if (typeof message?.content !== "string")
      throw Error("The model did not return a chat message.");
    const thought = reasoningText(message);
    if (thought) r.onReasoning?.(thought);
    r.onToken(message.content);
    return message.content;
  },
};
