import { stepCountIs, streamText } from "ai";
import { google } from "@ai-sdk/google";
import { SYSTEM_PROMPT } from "./prompts";
import { getFileChangesInDirectoryTool } from "./tools";

// Tried in order: if a model stays overloaded, fall back to the next one.
// (Gemini 2.5 models are no longer available to new API keys.)
const MODELS = ["gemini-3.5-flash-lite"];
const ATTEMPTS_PER_MODEL = 3;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const isRetryable = (err: unknown) => {
  const e = err as { isRetryable?: boolean; statusCode?: number };
  return e?.isRetryable === true || e?.statusCode === 429 || e?.statusCode === 503;
};

const codeReviewAgent = async (prompt: string) => {
  let lastError: unknown;

  for (const modelId of MODELS) {
    for (let attempt = 1; attempt <= ATTEMPTS_PER_MODEL; attempt++) {
      let wroteOutput = false;
      try {
        const result = streamText({
          model: google(modelId),
          prompt,
          system: SYSTEM_PROMPT,
          tools: {
            getFileChangesInDirectoryTool: getFileChangesInDirectoryTool,
          },
          stopWhen: stepCountIs(10),
        });

        for await (const chunk of result.textStream) {
          wroteOutput = true;
          process.stdout.write(chunk);
        }
        return;
      } catch (err) {
        lastError = err;
        // Don't retry once text has been printed (it would duplicate output),
        // and don't retry errors that won't go away on their own.
        if (wroteOutput || !isRetryable(err)) throw err;

        const delay = 2000 * 2 ** (attempt - 1); // 2s, 4s, 8s
        console.error(
          `\n[${modelId}] busy (attempt ${attempt}/${ATTEMPTS_PER_MODEL}), retrying in ${delay / 1000}s...`,
        );
        await sleep(delay);
      }
    }
    console.error(`\n[${modelId}] still unavailable, trying next model...`);
  }

  throw lastError;
};

// Specify which directory the code review agent should review changes in your prompt
await codeReviewAgent(
  "Review the code changes in '../my-agent' directory, make your reviews and suggestions file by file",
);
