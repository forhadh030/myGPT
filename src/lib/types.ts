export type Provider = "openai" | "anthropic" | "gemini" | "demo";

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type UserDocument = {
  id: string;
  name: string;
  content: string;
};

export type RetrievedChunk = {
  id: string;
  title: string;
  source: string;
  content: string;
  score: number;
};

export type ChatRequest = {
  messages: ChatMessage[];
  provider: Provider;
  temperature: number;
  documents: UserDocument[];
};

export type ChatResponse = {
  answer: string;
  sources: RetrievedChunk[];
  provider: Provider;
  usedDemoMode: boolean;
  usedRag: boolean;
};
