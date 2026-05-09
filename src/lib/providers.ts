import type { ChatMessage, Provider, RetrievedChunk } from "@/lib/types";

type ProviderResult = {
  answer: string;
  usedDemoMode: boolean;
  provider: Provider;
};

type ProviderInput = {
  provider: Provider;
  messages: ChatMessage[];
  context: string;
  sources: RetrievedChunk[];
  temperature: number;
};

async function providerError(response: Response, providerName: string) {
  const body = await response.text();

  try {
    const parsed = JSON.parse(body);
    const message = parsed.error?.message ?? parsed.message;
    if (message) {
      return new Error(`${providerName} request failed with ${response.status}: ${message}`);
    }
  } catch {
    // Fall through to a compact generic error below.
  }

  return new Error(`${providerName} request failed with ${response.status}`);
}

function systemPrompt(hasContext: boolean) {
  const base =
    "You are Forest AI, a concise portfolio AI assistant. Answer with practical detail, a clear structure, and an honest level of certainty. You do not have guaranteed real-time knowledge unless current documents are provided. For time-sensitive facts, recent events, prices, policies, laws, medical guidance, or fast-changing technical details, tell users to verify with a current authoritative source.";

  if (!hasContext) {
    return `${base} No user documents are attached, so answer from general model knowledge. Do not cite sources that were not provided. For medical, legal, financial, or safety topics, include a brief common-sense caution and recommend a qualified professional when appropriate.`;
  }

  return `${base} User documents are attached and retrieved context is provided. Prioritize that context when it is relevant, cite source numbers like [1], and say when the attached documents do not cover a requested detail. If the documents are incomplete but the user asks for general information, you may add clearly labeled general model knowledge.`;
}

function latestUserMessage(messages: ChatMessage[]) {
  return [...messages].reverse().find((message) => message.role === "user")?.content ?? "";
}

function needsFreshnessReminder(question: string) {
  return /training data|knowledge cutoff|last date|memory|current|latest|today|recent|now|real[- ]time/.test(
    question.toLowerCase()
  );
}

function withFreshnessReminder(answer: string, input: ProviderInput) {
  const question = latestUserMessage(input.messages);
  const hasUploadedContext = input.sources.length > 0;

  if (hasUploadedContext || !needsFreshnessReminder(question)) {
    return answer;
  }

  const reminder =
    "For anything time-sensitive, verify against a current authoritative source or upload recent documents so I can ground the answer in newer context.";

  if (answer.toLowerCase().includes("verify against a current authoritative source")) {
    return answer;
  }

  return `${answer}\n\n${reminder}`;
}

function sentenceCase(input: string) {
  return input.charAt(0).toUpperCase() + input.slice(1);
}

function buildPrompt(messages: ChatMessage[], context: string) {
  const transcript = messages
    .slice(-8)
    .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
    .join("\n");

  const hasContext = Boolean(context.trim());
  const contextBlock = hasContext ? `\n\nRetrieved context:\n${context}` : "";

  return `${systemPrompt(hasContext)}${contextBlock}\n\nConversation:\n${transcript}\n\nASSISTANT:`;
}

function demoGeneralAnswer(question: string) {
  const normalized = question.toLowerCase();

  if (/\b(hi|hello|hey)\b/.test(normalized) || /how are you|how do you feel|how are you feeling/.test(normalized)) {
    return "I'm doing well and ready to help. What would you like to work on today?";
  }

  if (/\bflu|influenza\b/.test(normalized)) {
    return (
      "For flu symptoms, the most helpful home care is usually rest, fluids, and comfort measures like warm tea, broth, honey for cough, and a humidifier. " +
      "Over-the-counter fever reducers can help if they are safe for you. Seek medical care for trouble breathing, chest pain, dehydration, symptoms that worsen, or if you are in a higher-risk group."
    );
  }

  if (/\bweather|today|temperature|forecast\b/.test(normalized)) {
    return (
      "I can answer general questions, but demo mode does not have live weather or internet access. " +
      "For current conditions, connect a weather API or enable a model/tool path with live web access."
    );
  }

  if (/training data|knowledge cutoff|last date|memory/.test(normalized)) {
    return (
      "I do not have live awareness in demo mode, and model knowledge can become stale after its training cutoff. " +
      "For current facts, users should verify against an authoritative source or upload current documents so the app can ground the answer."
    );
  }

  if (/\bwhat can you do|help|capabilities\b/.test(normalized)) {
    return (
      "I can answer general questions, explain concepts, draft text, and switch into document-grounded mode when you upload files. " +
      "In document mode, I retrieve relevant passages and cite them in the response."
    );
  }

  return (
    `Here is a concise general answer to "${sentenceCase(question)}": I can help reason through the topic, explain the main ideas, and suggest practical next steps. ` +
    "Upload a document when you want the response grounded in your own files with citations."
  );
}

function demoRagAnswer(question: string, sources: RetrievedChunk[]) {
  const topSources = sources.slice(0, 3);
  const sourceSummary = topSources
    .map((source, index) => {
      const trimmed = source.content.length > 220 ? `${source.content.slice(0, 217)}...` : source.content;
      return `[${index + 1}] ${trimmed}`;
    })
    .join("\n\n");

  const sourceNames = topSources.map((source, index) => `[${index + 1}] ${source.title}`).join(", ");

  return (
    `Based on the uploaded document context, ${question ? `here is the most relevant answer to "${question}":` : "here is the most relevant answer:"}\n\n` +
    `${sourceSummary}\n\n` +
    `Sources used: ${sourceNames}.`
  );
}

function demoAnswer(input: ProviderInput): ProviderResult {
  const question = latestUserMessage(input.messages);
  const hasContext = input.sources.length > 0;

  return {
    provider: "demo",
    usedDemoMode: true,
    answer: withFreshnessReminder(hasContext ? demoRagAnswer(question, input.sources) : demoGeneralAnswer(question), input)
  };
}

async function callOpenAI(input: ProviderInput): Promise<ProviderResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return demoAnswer(input);

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
      temperature: input.temperature,
      messages: [
        {
          role: "system",
          content: input.context.trim()
            ? `${systemPrompt(true)}\n\nRetrieved context:\n${input.context}`
            : systemPrompt(false)
        },
        ...input.messages
      ]
    })
  });

  if (!response.ok) {
    throw await providerError(response, "OpenAI");
  }

  const payload = await response.json();
  return {
    provider: "openai",
    usedDemoMode: false,
    answer: withFreshnessReminder(
      payload.choices?.[0]?.message?.content ?? "The model returned an empty response.",
      input
    )
  };
}

async function callAnthropic(input: ProviderInput): Promise<ProviderResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return demoAnswer(input);

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL ?? "claude-3-5-haiku-latest",
      max_tokens: 900,
      temperature: input.temperature,
      system: input.context.trim() ? `${systemPrompt(true)}\n\nRetrieved context:\n${input.context}` : systemPrompt(false),
      messages: input.messages
    })
  });

  if (!response.ok) {
    throw await providerError(response, "Anthropic");
  }

  const payload = await response.json();
  const answer = payload.content?.map((part: { text?: string }) => part.text).join("") ?? "";

  return {
    provider: "anthropic",
    usedDemoMode: false,
    answer: withFreshnessReminder(answer || "The model returned an empty response.", input)
  };
}

async function callGemini(input: ProviderInput): Promise<ProviderResult> {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) return demoAnswer(input);

  const model = process.env.GEMINI_MODEL ?? "gemini-2.5-flash-lite";
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        generationConfig: {
          temperature: input.temperature
        },
        contents: [
          {
            role: "user",
            parts: [{ text: buildPrompt(input.messages, input.context) }]
          }
        ]
      })
    }
  );

  if (!response.ok) {
    throw await providerError(response, "Gemini");
  }

  const payload = await response.json();
  const answer = payload.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text).join("") ?? "";

  return {
    provider: "gemini",
    usedDemoMode: false,
    answer: withFreshnessReminder(answer || "The model returned an empty response.", input)
  };
}

export async function callProvider(input: ProviderInput): Promise<ProviderResult> {
  if (input.provider === "openai") {
    return callOpenAI(input);
  }

  if (input.provider === "anthropic") {
    return callAnthropic(input);
  }

  if (input.provider === "gemini") {
    return callGemini(input);
  }

  return demoAnswer(input);
}
