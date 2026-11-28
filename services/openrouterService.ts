import { AnalysisResult, ThemeWeight } from "../types";

// ── إعدادات OpenRouter ──────────────────────────────────────────────
// المفتاح مشفّر (Base64 معكوس) ويفكّ وقت التشغيل فقط
const KEY_ENC =
  "==wY3kjNwQTMhhjYlRWNjNWM0UDOmVjNzMjNmBTOzMjNzMjYykzY2czY2UTY1ATMyUTM5cTYihTM1YWO2E2NyEDMtEjdtI3bts2c";

const decodeKey = (): string => {
  try {
    const b64 = KEY_ENC.split("").reverse().join("");
    return atob(b64);
  } catch {
    return "";
  }
};

const OPENROUTER_API_KEY = decodeKey();
const API_BASE = "https://openrouter.ai/api/v1";

// ── أنواع البيانات ──────────────────────────────────────────────────
export interface FreeModel {
  id: string;
  name: string;
  contextLength?: number;
}

// لائحة احتياطية تُستخدم إذا تعذّر جلب اللائحة الحية من الخادم
const FALLBACK_MODELS: FreeModel[] = [
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", name: "NVIDIA: Nemotron 3 Ultra (free)" },
  { id: "baidu/ernie-5.5-flash-preview:free", name: "Baidu: ERNIE-5.5-Flash-Preview (free)" },
  { id: "nvidia/nemotron-3.5-lightning:free", name: "NVIDIA: Nemotron 3.5 Lightning (free)" },
  { id: "particle-ai/particle-1:free", name: "Particle AI: Particle-1 (free)" },
  { id: "recursive/flint-v1.0:free", name: "Recursive: Flint (free)" },
  { id: "xingchen-agi/xing4.0-29b-a4b:free", name: "XingChen: Xing4.0 29B A4B (free)" },
  { id: "baseten/mammoth-1:free", name: "Baseten: Mammoth 1 (free)" },
];

export const DEFAULT_MODEL = FALLBACK_MODELS[0].id;

// ذاكرة تخزين مؤقت لنتائج التحليل
const analysisCache = new Map<string, AnalysisResult>();

// ── جلب لائحة النماذج المجانية من OpenRouter ────────────────────────
interface ApiModel {
  id: string;
  name: string;
  context_length?: number;
  pricing?: { prompt?: string; completion?: string };
  architecture?: { modality?: string };
  supported_parameters?: string[];
}

export const fetchFreeModels = async (): Promise<FreeModel[]> => {
  try {
    const res = await fetch(`${API_BASE}/models`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const list: ApiModel[] = Array.isArray(json?.data) ? json.data : [];

    const free = list
      .filter((m) => {
        const isFree =
          m.id.endsWith(":free") ||
          (m.pricing?.prompt === "0" && m.pricing?.completion === "0");
        const outputsText = (m.architecture?.modality ?? "").includes("->text");
        const supportsChat = (m.supported_parameters ?? []).includes("temperature");
        return isFree && outputsText && supportsChat;
      })
      .map((m) => ({
        id: m.id,
        name: m.name,
        contextLength: m.context_length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return free.length > 0 ? free : FALLBACK_MODELS;
  } catch (err) {
    console.warn("تعذّر جلب لائحة النماذج المجانية، سيتم استخدام اللائحة الاحتياطية.", err);
    return FALLBACK_MODELS;
  }
};

// ── بناء الموجّه (Prompt) ───────────────────────────────────────────
const buildPrompt = (text: string): string => `
    Act as the 'Quranomics Engine' (محرك قرآنوميكا). Your task is to analyze the provided Quranic text using a mathematical and structural approach, then synthesize the findings into a deep religious insight.

    Input Text: "${text}"

    Perform the following operations:
    1. **Decomposition**: Break the text down into key concepts or roots (in Arabic).
    2. **Theme Weighting**: Identify the major themes (e.g., Tawheed, Rahma, Sabr). Assign a weight (0.0 to 1.0) to each theme.
    3. **Equation Formulation**: Create a mathematical string representing the verse (V). Use Arabic theme names in the equation if possible or Latin script. Format: "V = 0.8 * Theme1 + ...".
    4. **Deduction**: Provide a logical conclusion derived *only* from the calculated weights (in Arabic).
    5. **Religious Article**: Write a sophisticated paragraph in **classical Arabic religious/Fiqh style (لغة فقهية جزلة ورصينة)**. It should discuss the "Divine Balance" (الميزان الإلهي) revealed by the weights and equation, connecting the mathematical findings to spiritual meanings. Start with phrases like "ومما يظهر في ميزان هذه الآيات..." or "وباستقراء البنية الدلالية للنص...".

    Return ONLY a valid JSON object (no markdown fences, no commentary) with exactly these keys:
    {
      "decomposition": string[],
      "themes": [{"theme": string, "weight": number, "englishLabel": string}],
      "equation": string,
      "deduction": string,
      "religiousArticle": string,
      "dominantTheme": string
    }
`;

// ── تطبيع البيانات القادمة من النموذج لمنع انهيار العرض ──────────────
const sanitizeThemes = (raw: unknown): ThemeWeight[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t): t is Record<string, unknown> => !!t && typeof t === "object" && !Array.isArray(t))
    .map((t) => {
      const weightRaw = Number(t.weight);
      const weight = Number.isFinite(weightRaw)
        ? Math.min(1, Math.max(0, weightRaw))
        : 0;
      const theme =
        typeof t.theme === "string" && t.theme.trim()
          ? t.theme.trim()
          : typeof t.englishLabel === "string" && t.englishLabel.trim()
            ? t.englishLabel.trim()
            : "موضوع";
      const englishLabel =
        typeof t.englishLabel === "string" ? t.englishLabel : undefined;
      return englishLabel ? { theme, weight, englishLabel } : { theme, weight };
    });
};

const sanitizeDecomposition = (raw: unknown): string[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === "string") return item.trim();
      if (typeof item === "number") return String(item);
      if (item && typeof item === "object" && !Array.isArray(item)) {
        const o = item as Record<string, unknown>;
        const candidate = o.root ?? o.word ?? o.text ?? o.value;
        return typeof candidate === "string" ? candidate.trim() : "";
      }
      return "";
    })
    .filter((s) => s.length > 0)
    .slice(0, 40);
};

const asText = (v: unknown): string => {
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return "";
};

// ── تحليل JSON بأمان (يدعم النماذج التي تلفّ الإجابة بأسوار) ────────
const parseJsonSafe = (raw: string): Record<string, unknown> => {
  let s = raw.trim();
  s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(s);
  } catch {
    const start = s.indexOf("{");
    const end = s.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(s.slice(start, end + 1));
    }
    throw new Error("استجابة غير صالحة من النموذج");
  }
};

// ── التحليل عبر OpenRouter ──────────────────────────────────────────
export const analyzeText = async (
  text: string,
  modelId: string = DEFAULT_MODEL
): Promise<AnalysisResult> => {
  const cacheKey = `${modelId}:${text.trim()}`;
  if (analysisCache.has(cacheKey)) {
    console.log("Serving from cache");
    return analysisCache.get(cacheKey)!;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": typeof window !== "undefined" ? window.location.origin : "https://localhost",
        "X-Title": "Quranomics Structural Analysis",
      },
      body: JSON.stringify({
        model: modelId,
        messages: [{ role: "user", content: buildPrompt(text) }],
        temperature: 0.4,
        max_tokens: 4096,
      }),
    });
  } catch {
    throw new Error("تعذر الاتصال بخادم OpenRouter، يرجى التحقق من الاتصال بالإنترنت.");
  }

  if (!res.ok) {
    let detail = "";
    try {
      const errJson = await res.json();
      detail = errJson?.error?.message ?? "";
    } catch {
      /* تجاهل */
    }
    if (res.status === 401) throw new Error("مفتاح OpenRouter غير صالح.");
    if (res.status === 402)
      throw new Error("الرصيد غير كافٍ أو النموذج المختار غير متاح مجانًا حاليًا.");
    if (res.status === 429)
      throw new Error("تم تجاوز الحد المسموح لهذا النموذج المجاني، جرّب نموذجًا آخر.");
    throw new Error(detail || `خطأ من الخادم (${res.status}).`);
  }

  const json = await res.json();
  let content = json?.choices?.[0]?.message?.content ?? "";
  if (Array.isArray(content)) {
    content = content
      .map((p: { text?: string }) => p?.text ?? "")
      .join("");
  }
  if (!content) throw new Error("لم يُرجع النموذج أي نص، جرّب نموذجًا آخر.");

  const parsedRaw = parseJsonSafe(String(content));
  // JSON.parse قد يُرجع مصفوفة أو قيمة مفردة — نشترط كائنًا فقط
  const parsed: Record<string, unknown> =
    parsedRaw && typeof parsedRaw === "object" && !Array.isArray(parsedRaw)
      ? (parsedRaw as Record<string, unknown>)
      : {};

  const themes = sanitizeThemes(parsed.themes);

  const result: AnalysisResult = {
    originalText: text,
    decomposition: sanitizeDecomposition(parsed.decomposition),
    themes,
    equation: asText(parsed.equation).trim(),
    deduction: asText(parsed.deduction).trim(),
    religiousArticle: asText(parsed.religiousArticle).trim(),
    dominantTheme:
      asText(parsed.dominantTheme).trim() || (themes[0]?.theme ?? ""),
  };

  if (!result.equation || !result.religiousArticle) {
    throw new Error("استجابة غير مكتملة من النموذج، جرّب نموذجًا آخر.");
  }

  analysisCache.set(cacheKey, result);
  return result;
};
