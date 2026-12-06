export type AssistantMode = "friendly" | "expert" | "tutor" | "planner";
export type LanguageMode = "hindi" | "hinglish" | "english";
export type VoiceEngine = "gemini-hd" | "device-hi";
export type VoiceCharacter = "Kore" | "Zephyr";
export type RiyaState = "idle" | "listening" | "transcribing" | "thinking" | "speaking";
export type MobileTab = "voice" | "chat" | "topics";

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  speechText?: string;
  topicTag?: string;
  followUpSuggestions?: string[];
  timestamp: string;
  viaVoice?: boolean;
}

export interface RiyaSettings {
  mode: AssistantMode;
  language: LanguageMode;
  voiceEngine: VoiceEngine;
  voiceCharacter: VoiceCharacter;
  autoSpeak: boolean;
  handsFree: boolean;
}

export interface KnowledgePrompt {
  id: string;
  category: string;
  title: string;
  prompt: string;
  language: LanguageMode;
}
