import { GoogleGenAI } from "@google/genai";

const globalGemini = globalThis as unknown as {
  __cpsGeminiClient?: GoogleGenAI | null;
  __cpsGeminiKey?: string;
  __cpsGeminiModelCooldowns?: Map<string, number>;
};

const GEMINI_TIMEOUT_MS = 15_000;
const RATE_LIMIT_COOLDOWN_MS = 30_000;

const FAILOVER_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.1-flash-lite-preview",
  "gemini-3-flash-preview",
];

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
}

function getCandidateModels(): string[] {
  const primary = getGeminiModel();
  return Array.from(new Set([primary, ...FAILOVER_MODELS]));
}

function getModelCooldowns(): Map<string, number> {
  if (!globalGemini.__cpsGeminiModelCooldowns) {
    globalGemini.__cpsGeminiModelCooldowns = new Map<string, number>();
  }
  return globalGemini.__cpsGeminiModelCooldowns;
}

function parseRetryCooldownMs(msg: string): number {
  const m = msg.match(/retry(?:Delay["']?\s*[:=]\s*["']?|\s+in\s+)(\d+(?:\.\d+)?)s/i);
  if (m) {
    const secs = Number(m[1]);
    if (Number.isFinite(secs) && secs > 0) {
      return Math.max(15_000, Math.min(45_000, Math.ceil(secs * 1000) + 1500));
    }
  }
  return RATE_LIMIT_COOLDOWN_MS;
}

function getClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim() || "";
  if (!key) return null;
  if (!globalGemini.__cpsGeminiClient || globalGemini.__cpsGeminiKey !== key) {
    globalGemini.__cpsGeminiClient = new GoogleGenAI({ apiKey: key });
    globalGemini.__cpsGeminiKey = key;
  }
  return globalGemini.__cpsGeminiClient;
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export async function generateGeminiJson<T>(options: {
  systemPrompt: string;
  userPrompt: string;
  imageBase64?: string;
  imageMimeType?: string;
  temperature?: number;
  timeoutMs?: number;
  maxOutputTokens?: number;
}): Promise<{ data: T | null; mode: "gemini-live" | "hybrid-fallback"; error?: string }> {
  const client = getClient();
  if (!client) {
    return { data: null, mode: "hybrid-fallback", error: "MISSING_API_KEY" };
  }

  const cooldowns = getModelCooldowns();
  const modelsToTry = getCandidateModels().filter(
    (m) => Date.now() >= (cooldowns.get(m) || 0)
  );
  if (modelsToTry.length === 0) {
    return { data: null, mode: "hybrid-fallback", error: "RATE_LIMIT_COOLDOWN" };
  }

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    { text: options.userPrompt },
  ];

  if (options.imageBase64) {
    const cleaned = options.imageBase64.includes(",")
      ? options.imageBase64.split(",")[1]
      : options.imageBase64;
    parts.push({
      inlineData: {
        mimeType: options.imageMimeType || "image/jpeg",
        data: cleaned,
      },
    });
  }

  let lastError = "GEMINI_ERROR";
  for (const model of modelsToTry) {
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    try {
      const requestPromise = client.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          systemInstruction: options.systemPrompt,
          temperature: options.temperature ?? 0.3,
          responseMimeType: "application/json",
          maxOutputTokens: options.maxOutputTokens ?? 1400,
        },
      });
      // Ngăn UnhandledPromiseRejection nếu timeout kết thúc trước khi SDK reject muộn
      requestPromise.catch(() => {});

      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(
          () => reject(new Error("GEMINI_TIMEOUT")),
          options.timeoutMs ?? GEMINI_TIMEOUT_MS
        );
      });

      const response = await Promise.race([requestPromise, timeoutPromise]);

      const text = response.text;
      if (!text) {
        lastError = "EMPTY_RESPONSE";
        continue;
      }

      const parsed = JSON.parse(extractJsonText(text)) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        lastError = "INVALID_JSON_OBJECT";
        continue;
      }

      return { data: parsed as T, mode: "gemini-live" };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const status = (err as { status?: number })?.status;
      lastError = msg || "GEMINI_ERROR";
      if (status === 429 || /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
        cooldowns.set(model, Date.now() + parseRetryCooldownMs(msg));
        console.warn(`[Gemini 429 Failover] ${model} rate-limited, trying next model...`);
        continue;
      }
      if (status === 404 || /\b404\b|NOT_FOUND|no longer available/i.test(msg)) {
        cooldowns.set(model, Date.now() + 10 * 60_000);
        continue;
      }
      console.warn(`[Gemini Fallback:${model}]`, msg);
      continue;
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    }
  }

  return {
    data: null,
    mode: "hybrid-fallback",
    error: lastError,
  };
}
