"use client";

import {
  Bot,
  BrainCircuit,
  Clock,
  FileText,
  Info,
  Loader2,
  MessageSquarePlus,
  Moon,
  Send,
  Settings2,
  Sun,
  Sparkles,
  Trash2,
  Upload
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type { ChatMessage, ChatResponse, Provider, RetrievedChunk, UserDocument } from "@/lib/types";

type ThemeMode = "day" | "night" | "auto";

const providerLabels: Record<Provider, string> = {
  demo: "Demo",
  openai: "OpenAI",
  anthropic: "Claude",
  gemini: "Gemini"
};

const starterMessages: ChatMessage[] = [
  {
    role: "assistant",
    content:
      "Forest AI is ready. Ask anything, or upload notes when you want document-grounded answers with citations. For current or high-impact topics, verify the answer because model knowledge may not be real-time."
  }
];

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>(starterMessages);
  const [input, setInput] = useState("");
  const [provider, setProvider] = useState<Provider>("demo");
  const [temperature, setTemperature] = useState(0.3);
  const [themeMode, setThemeMode] = useState<ThemeMode>("auto");
  const [resolvedTheme, setResolvedTheme] = useState<"day" | "night">("day");
  const [documents, setDocuments] = useState<UserDocument[]>([]);
  const [sources, setSources] = useState<RetrievedChunk[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const lastAssistant = useMemo(() => {
    return [...messages].reverse().find((message) => message.role === "assistant");
  }, [messages]);

  useEffect(() => {
    function resolveTimeBasedTheme() {
      if (themeMode !== "auto") {
        setResolvedTheme(themeMode);
        return;
      }

      const hour = new Date().getHours();
      setResolvedTheme(hour >= 7 && hour < 19 ? "day" : "night");
    }

    resolveTimeBasedTheme();
    const intervalId = window.setInterval(resolveTimeBasedTheme, 60_000);

    return () => window.clearInterval(intervalId);
  }, [themeMode]);

  async function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: trimmed }];
    setMessages(nextMessages);
    setInput("");
    setError("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          messages: nextMessages.filter((message) => message.role !== "assistant" || message.content !== starterMessages[0].content),
          provider,
          temperature,
          documents
        })
      });

      const payload = (await response.json()) as ChatResponse & { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Chat request failed.");
      }

      setSources(payload.sources);
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: payload.answer
        }
      ]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Something went wrong.");
      setMessages((current) => current.slice(0, -1));
    } finally {
      setIsLoading(false);
    }
  }

  async function importFiles(files: FileList | null) {
    if (!files?.length) return;

    const imported = await Promise.all(
      Array.from(files).map(async (file) => ({
        id: `${file.name}-${file.lastModified}`,
        name: file.name,
        content: await file.text()
      }))
    );

    setDocuments((current) => [...current, ...imported]);
  }

  return (
    <main className="app-shell" data-theme={resolvedTheme}>
      <aside className="sidebar" aria-label="Workspace controls">
        <div className="brand-row">
          <div className="brand-mark">
            <BrainCircuit size={22} />
          </div>
          <div>
            <h1>Forest AI</h1>
            <p>LLM + RAG Workbench</p>
          </div>
        </div>

        <section className="panel">
          <div className="panel-title">
            <Settings2 size={17} />
            <span>Runtime</span>
          </div>

          <label className="field">
            <span>Provider</span>
            <select value={provider} onChange={(event) => setProvider(event.target.value as Provider)}>
              <option value="demo">Demo</option>
              <option value="openai">OpenAI</option>
              <option value="anthropic">Claude</option>
              <option value="gemini">Gemini</option>
            </select>
          </label>

          <div className="field">
            <span>Background</span>
            <div className="segmented-control" aria-label="Background mode">
              <button
                type="button"
                className={themeMode === "day" ? "selected" : ""}
                aria-pressed={themeMode === "day"}
                onClick={() => setThemeMode("day")}
                title="Use day background"
              >
                <Sun size={16} />
                Day
              </button>
              <button
                type="button"
                className={themeMode === "night" ? "selected" : ""}
                aria-pressed={themeMode === "night"}
                onClick={() => setThemeMode("night")}
                title="Use night background"
              >
                <Moon size={16} />
                Night
              </button>
              <button
                type="button"
                className={themeMode === "auto" ? "selected" : ""}
                aria-pressed={themeMode === "auto"}
                onClick={() => setThemeMode("auto")}
                title="Follow local time"
              >
                <Clock size={16} />
                Auto
              </button>
            </div>
          </div>

          <label className="field">
            <span className="label-with-info">
              Temperature {temperature.toFixed(1)}
              <span
                className="info-dot"
                tabIndex={0}
                aria-label="Temperature controls how creative or predictable the model response is. Lower values are more focused. Higher values are more varied."
              >
                <Info size={14} />
              </span>
            </span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={temperature}
              onChange={(event) => setTemperature(Number(event.target.value))}
            />
          </label>
        </section>

        <section className="panel">
          <div className="panel-title">
            <FileText size={17} />
            <span>Knowledge</span>
          </div>

          <input
            ref={fileInputRef}
            className="hidden-input"
            type="file"
            accept=".txt,.md,.markdown,.csv,.json"
            multiple
            onChange={(event) => importFiles(event.target.files)}
          />

          <button className="secondary-button" type="button" onClick={() => fileInputRef.current?.click()}>
            <Upload size={17} />
            Upload files
          </button>

          <div className="document-list">
            {documents.map((document) => (
              <div className="document-pill" key={document.id}>
                <span>{document.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${document.name}`}
                  onClick={() => setDocuments((current) => current.filter((item) => item.id !== document.id))}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            {!documents.length && <p className="muted">No uploads. General knowledge mode active.</p>}
          </div>
        </section>

        <section className="panel source-panel">
          <div className="panel-title">
            <Sparkles size={17} />
            <span>Sources</span>
          </div>
          {sources.length ? (
            sources.map((source, index) => (
              <article className="source-item" key={source.id}>
                <strong>
                  [{index + 1}] {source.title}
                </strong>
                <span>{source.source}</span>
              </article>
            ))
          ) : (
            <p className="muted">Upload files to activate RAG sources</p>
          )}
        </section>
      </aside>

      <section className="chat-stage" aria-label="Chat">
        <header className="chat-header">
          <div>
            <p className="eyebrow">{providerLabels[provider]} selected</p>
            <h2>Grounded chat over your notes</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="Start new chat"
            title="Start new chat"
            onClick={() => {
              setMessages(starterMessages);
              setSources([]);
              setError("");
            }}
          >
            <MessageSquarePlus size={19} />
          </button>
        </header>

        <aside className="freshness-notice" aria-label="Knowledge freshness notice">
          <Info size={18} />
          <p>
            Models may not know about events, prices, policies, or guidance after their training cutoff. Verify
            time-sensitive answers or upload current documents to ground the response.
          </p>
        </aside>

        <div className="messages">
          {messages.map((message, index) => (
            <article className={`message ${message.role}`} key={`${message.role}-${index}`}>
              <div className="avatar">{message.role === "assistant" ? <Bot size={18} /> : "You"}</div>
              <p>{message.content}</p>
            </article>
          ))}
          {isLoading && (
            <article className="message assistant">
              <div className="avatar">
                <Bot size={18} />
              </div>
              <p className="loading-line">
                <Loader2 size={16} />
                {documents.length ? "Retrieving context and drafting" : "Drafting from general knowledge"}
              </p>
            </article>
          )}
        </div>

        {error && <div className="error-banner">{error}</div>}

        <form className="composer" onSubmit={submitMessage}>
          <textarea
            aria-label="Message"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={documents.length ? "Ask about your uploaded docs..." : "Ask anything..."}
            rows={2}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button className="send-button" type="submit" disabled={!input.trim() || isLoading}>
            <Send size={18} />
            Send
          </button>
        </form>
      </section>
    </main>
  );
}
