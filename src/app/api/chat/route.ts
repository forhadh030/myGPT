import { NextResponse } from "next/server";
import { callProvider } from "@/lib/providers";
import { formatContext, retrieveContext } from "@/lib/rag";
import type { ChatRequest } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ChatRequest;
    const latestQuestion = [...body.messages].reverse().find((message) => message.role === "user")?.content;

    if (!latestQuestion) {
      return NextResponse.json({ error: "A user message is required." }, { status: 400 });
    }

    const documents = body.documents ?? [];
    const sources = documents.length ? retrieveContext(latestQuestion, documents) : [];
    const context = sources.length ? formatContext(sources) : "";
    const result = await callProvider({
      provider: body.provider,
      messages: body.messages,
      context,
      sources,
      temperature: body.temperature ?? 0.3
    });

    return NextResponse.json({
      ...result,
      sources,
      usedRag: sources.length > 0
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected chat error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
