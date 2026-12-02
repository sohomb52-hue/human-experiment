import type { GoogleGenAI } from '@google/genai';

export const DEFAULT_PRIMARY_MODEL: string;
export const DEFAULT_FALLBACK_MODEL: string;
export const DEFAULT_PUBLIC_FALLBACK_MODEL: string;
export const ALLOWED_CATEGORIES: Set<string>;
export const EVE_SYSTEM_PERSONA: string;

export interface GeminiClientLike {
  models: {
    generateContent: (params: {
      model: string;
      contents: string;
      config?: Record<string, unknown>;
    }) => Promise<{ text?: string }>;
  };
}

export class ValidationError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(message: string);
}

export class ServiceHttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfter?: string;
  constructor(message: string, status: number, code: string, retryAfter?: string);
}

export function getConfiguredModels(): {
  primaryModel: string;
  fallbackModel: string;
  candidates: string[];
};
export function isGeminiApiKeyConfigured(): boolean;
export function getGeminiClient(): GoogleGenAI | null;
export function resetPrimaryCooldownForTests(): void;
export function getHealthPayload(): { ok: boolean; aiConfigured: boolean; model: string };
export function isInvalidKeyError(err: unknown): boolean;
export function isModelNotFoundError(err: unknown): boolean;
export function isTransientError(err: unknown): boolean;
export function toHttpErrorPayload(
  err: unknown,
  fallbackMessage: string,
): { status: number; body: { error: string; code: string }; retryAfter?: string };
export function safeJsonParse<T = Record<string, unknown>>(
  raw: string | undefined,
  contextLabel: string,
): T;

export function runGenerateExperiment(
  rawBody: unknown,
  aiOverride?: GeminiClientLike,
): Promise<Record<string, unknown>>;
export function runGenerateStage2(
  rawBody: unknown,
  aiOverride?: GeminiClientLike,
): Promise<Record<string, unknown>>;
export function runGenerateConsequence(
  rawBody: unknown,
  aiOverride?: GeminiClientLike,
): Promise<Record<string, unknown>>;
export function runInterrogateTurn(
  rawBody: unknown,
  aiOverride?: GeminiClientLike,
): Promise<{ reply: string; readyForReport: boolean }>;
export function runAnalyzeExperiment(
  rawBody: unknown,
  aiOverride?: GeminiClientLike,
): Promise<Record<string, unknown>>;
