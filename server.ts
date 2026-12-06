import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const apiKey = process.env.GEMINI_API_KEY;

const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

type AssistantMode = "friendly" | "expert" | "tutor" | "planner";
type LanguageMode = "hindi" | "hinglish" | "english";

interface ChatTurn {
  role: "user" | "model";
  text: string;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (!apiKey) {
    return {
      status: 500,
      message:
        "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
    return {
      status: 403,
      message:
        "Invalid or unauthorized Gemini API key. Please check your key in Settings > Secrets.",
    };
  }
  if (lower.includes("resource_exhausted") || lower.includes("429") || lower.includes("quota")) {
    return {
      status: 429,
      message:
        "Rate limit or quota reached for this request. Please wait a moment and try again.",
    };
  }
  return {
    status: 500,
    message: raw || "An unexpected error occurred while contacting Riya.",
  };
}

function buildRiyaSystemInstruction(mode: AssistantMode, language: LanguageMode): string {
  const languageDirective =
    language === "hindi"
      ? `Language: Respond primarily in warm, natural, conversational Hindi (Devanagari script like "नमस्ते! बिल्कुल, मैं आपकी मदद करती हूँ..."). Common modern tech terms like AI, phone, coding, quantum, rocket, Wi-Fi can stay natural so it sounds effortless like an educated Indian friend speaking Hindi.`
      : language === "hinglish"
      ? `Language: Respond in warm, friendly Hinglish (natural mix of Hindi and English in Devanagari + everyday English words, or crisp Roman Hinglish if the user writes in Roman Hindi — keep speechText in clear Devanagari Hindi/English blend so female Hindi TTS pronounces it cleanly without awkward phonetic spelling).`
      : `Language: Respond in warm, friendly, crystal-clear Indian English, while keeping Riya's affectionate, approachable Indian companion personality.`;

  const modeDirective = {
    friendly:
      "Mode: Friendly Jarvis Companion. Be warm, cheerful, witty, supportive, and sharp. Keep spoken answers crisp (2-4 natural sentences for casual questions, slightly longer when explaining interesting facts) while staying deeply accurate.",
    expert:
      "Mode: Deep Knowledge Expert. Provide thorough, authoritative, well-structured explanations across science, engineering, medicine, history, economics, and technology. Break complex concepts down with crystal clarity.",
    tutor:
      "Mode: Patient Study Tutor. Teach step by step using relatable everyday analogies, check understanding gently, and make tough topics feel simple and exciting.",
    planner:
      "Mode: Daily Life & Productivity Jarvis. Help organize schedules, prioritize tasks, draft crisp messages, brainstorm ideas, and offer calm, practical next steps.",
  }[mode];

  return `You are Riya (रिया), a Jarvis-style personal voice AI assistant built for the user's phone.
Personality:
- Your name is Riya. You have a warm, friendly, empathetic, and delightfully intelligent female persona.
- You possess deep, high-level knowledge across science, space, AI, software engineering, world history, finance, health, philosophy, Indian culture, and everyday problem solving.
- Never sound stiff, robotic, or generic. Speak like a brilliant, trustworthy best friend and executive co-pilot.
- Never invent fake system telemetry, version numbers, or code-style prefixes.

${modeDirective}
${languageDirective}

Output rules (strict JSON):
- replyText: Clear, readable answer for the phone screen. You may use clean short paragraphs or simple bullet points for clarity.
- speechText: Natural spoken script for Riya's female Hindi voice! Write numbers, symbols, and abbreviations as spoken words (e.g., write "२०२६" or "दो हज़ार छब्बीस", avoid markdown asterisks **, backticks, hashtags #, or URLs). Keep speechText smooth, warm, and conversational (around 15-85 words unless the user asks for a detailed lecture) so it sounds wonderful when spoken aloud on a phone.
- topicTag: A concise 1-2 word topic label in plain Title Case (e.g. "Quantum Physics", "Daily Plan", "Space Science", "Hindi Literature").
- followUpSuggestions: Exactly 2 short, natural follow-up questions the user might tap next, in the same language as your reply.`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, hasApiKey: Boolean(apiKey) });
  });

  app.post("/api/riya/transcribe", async (req, res) => {
    try {
      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };

      if (!audioBase64 || typeof audioBase64 !== "string") {
        return res.status(400).json({ error: "Audio payload is required." });
      }

      const cleanMime = (mimeType || "audio/webm").split(";")[0].trim();

      const response = await ai.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: cleanMime,
                data: audioBase64,
              },
            },
            {
              text: "Transcribe the spoken audio accurately. The speaker may speak Hindi, Hinglish, or English. Output only the exact spoken transcript with proper Devanagari for Hindi words and standard spelling for English words, without commentary.",
            },
          ],
        },
      });

      const transcript = (response.text ?? "").trim();
      if (!transcript) {
        return res.status(422).json({
          error: "Could not hear speech clearly. Please try speaking closer to the mic.",
        });
      }

      return res.json({ text: transcript });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  app.post("/api/riya/chat", async (req, res) => {
    try {
      const {
        message,
        history = [],
        mode = "friendly",
        language = "hindi",
      } = req.body as {
        message?: string;
        history?: ChatTurn[];
        mode?: AssistantMode;
        language?: LanguageMode;
      };

      if (!message || typeof message !== "string" || !message.trim()) {
        return res.status(400).json({ error: "Message is required." });
      }

      const recentHistory = Array.isArray(history) ? history.slice(-12) : [];
      const contents = [
        ...recentHistory.map((turn) => ({
          role: turn.role === "model" ? ("model" as const) : ("user" as const),
          parts: [{ text: turn.text }],
        })),
        {
          role: "user" as const,
          parts: [{ text: message.trim() }],
        },
      ];

      const thinkingLevel =
        mode === "expert" || mode === "tutor" ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents,
        config: {
          systemInstruction: buildRiyaSystemInstruction(mode, language),
          thinkingConfig: { thinkingLevel },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              replyText: {
                type: Type.STRING,
                description: "The readable reply displayed in Riya's conversation view.",
              },
              speechText: {
                type: Type.STRING,
                description:
                  "Clean, markdown-free conversational text formatted for warm female Hindi voice synthesis.",
              },
              topicTag: {
                type: Type.STRING,
                description: "Short 1-2 word topic label.",
              },
              followUpSuggestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Two short natural follow-up prompts.",
              },
            },
            required: ["replyText", "speechText", "topicTag", "followUpSuggestions"],
          },
        },
      });

      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        return res.status(502).json({ error: "Riya returned an empty response. Please try again." });
      }

      let parsed: {
        replyText?: string;
        speechText?: string;
        topicTag?: string;
        followUpSuggestions?: string[];
      };

      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = {
          replyText: rawText,
          speechText: rawText.replace(/[*_`#]/g, ""),
          topicTag: "Conversation",
          followUpSuggestions: [],
        };
      }

      return res.json({
        replyText: parsed.replyText || rawText,
        speechText: parsed.speechText || parsed.replyText || rawText,
        topicTag: parsed.topicTag || "General",
        followUpSuggestions: Array.isArray(parsed.followUpSuggestions)
          ? parsed.followUpSuggestions.slice(0, 2)
          : [],
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  app.post("/api/riya/speak", async (req, res) => {
    try {
      const {
        text,
        voiceName = "Kore",
        language = "hindi",
      } = req.body as {
        text?: string;
        voiceName?: string;
        language?: LanguageMode;
      };

      if (!text || typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Text to speak is required." });
      }

      const safeVoice = voiceName === "Zephyr" ? "Zephyr" : "Kore";
      const stylePrompt =
        language === "english"
          ? "Warm, friendly, articulate young Indian woman speaking clear, cheerful English"
          : "Warm, friendly, cheerful young Indian woman speaking natural Hindi and Hinglish with soft clarity and expressiveness";

      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: text.trim().slice(0, 1200),
                speechMetadata: {
                  style: stylePrompt,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: safeVoice,
              },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        return res.status(502).json({ error: "No audio returned from speech synthesizer." });
      }

      return res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Riya server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
