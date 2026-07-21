import "server-only";

import OpenAI from "openai";
import type { Model } from "@openai/agents";
import { OpenAIChatCompletionsModel } from "@openai/agents-openai";

export type ReasoningProvider = "openai" | "gemini";

export type ReasoningModel = {
  provider: ReasoningProvider;
  model: string | Model;
};

const GEMINI_OPENAI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/";

export function geminiModelName() {
  return process.env.GEMINI_MODEL?.trim() || "gemini-3.1-pro-preview";
}

export function hasGeminiKey() {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function hasReasoningProvider() {
  return Boolean(process.env.OPENAI_API_KEY?.trim()) || hasGeminiKey();
}

export function isProviderAvailabilityError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /(?:^|\D)(?:401|402|403|408|409|429|500|502|503|504)(?:\D|$)|quota|rate.?limit|billing|insufficient_quota|resource.?exhausted|timeout|timed out|network|fetch failed|connection|econnreset|econnrefused|unavailable/i.test(
    message,
  );
}

export function geminiReasoningModel(): ReasoningModel {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured");

  const client = new OpenAI({ apiKey, baseURL: GEMINI_OPENAI_BASE_URL });
  return {
    provider: "gemini",
    model: new OpenAIChatCompletionsModel(client, geminiModelName()),
  };
}

function configuredModels(): ReasoningModel[] {
  const models: ReasoningModel[] = [];
  if (process.env.OPENAI_API_KEY?.trim()) {
    models.push({
      provider: "openai",
      model: process.env.OPENAI_MODEL_REASONING || "gpt-5.6",
    });
  }
  if (hasGeminiKey()) models.push(geminiReasoningModel());
  return models;
}

/**
 * Run an Agents SDK task with OpenAI first and Gemini second. We only cross
 * providers for availability failures; schema, evidence, policy, and tool
 * errors are real product failures and must not be hidden by a retry.
 */
export async function withReasoningFallback<T>(
  task: (choice: ReasoningModel) => Promise<T>,
  onFallback?: (error: unknown) => void,
): Promise<T> {
  const models = configuredModels();
  if (models.length === 0) {
    throw new Error("Configure OPENAI_API_KEY or GEMINI_API_KEY");
  }

  let firstError: unknown;
  for (let index = 0; index < models.length; index += 1) {
    try {
      return await task(models[index]);
    } catch (error) {
      if (index === 0 && models[index].provider === "openai" && models[index + 1]?.provider === "gemini" && isProviderAvailabilityError(error)) {
        firstError = error;
        onFallback?.(error);
        continue;
      }
      throw error;
    }
  }
  throw firstError instanceof Error ? firstError : new Error("No reasoning provider was available");
}
