# Forest AI

Forest AI is a portfolio-ready LLM chat app with optional RAG built with Next.js and TypeScript. It answers from the selected model's general knowledge by default, then switches into document-grounded RAG mode when files are uploaded. It can run without paid API keys in demo mode, then switch to OpenAI, Anthropic Claude, or Google Gemini when matching environment variables are configured.

## Why It Stands Out

- Multi-provider LLM routing from one chat API.
- Retrieval-augmented generation over uploaded `.txt`, `.md`, `.csv`, or `.json` files.
- Source attribution beside every answer so reviewers can inspect the retrieved context.
- General assistant behavior when no documents are attached.
- Knowledge freshness notice for time-sensitive questions.
- Day, night, and time-based appearance modes.
- Graceful demo mode for public repos and interviews where secrets are unavailable.
- Clean separation between UI, retrieval logic, provider calls, and typed request/response contracts.

## Tech Stack

- Next.js App Router
- React
- TypeScript
- Lexical vector retrieval with cosine similarity
- OpenAI, Anthropic, and Gemini-compatible API routes

## Getting Started

Install dependencies:

```bash
npm install
```

Create an environment file:

```bash
cp .env.example .env.local
```

Start the app:

```bash
npm run dev
```

Open `http://localhost:3000`.

## Environment Variables

Only configure the provider you want to use. Missing keys fall back to demo mode.

```bash
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini

ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-3-5-haiku-latest

GOOGLE_API_KEY=
GEMINI_MODEL=gemini-2.5-flash-lite
```

## How RAG Works

1. Without uploaded documents, the app asks the selected model to answer from general knowledge.
2. When documents are uploaded, they are split into compact chunks.
3. The latest user question is tokenized and compared against each chunk.
4. The strongest chunks are injected into the model prompt.
5. The API returns the answer plus the selected sources.

This implementation uses lightweight lexical retrieval so the project is easy to run locally. A production upgrade would replace the in-memory scorer with embeddings and persistent vector storage such as pgvector, Pinecone, Weaviate, or Chroma.

## Knowledge Freshness

LLMs do not guarantee real-time knowledge. Forest AI warns users to verify time-sensitive answers such as recent events, prices, policies, laws, medical guidance, or fast-changing technical details. Uploading current documents lets the app ground answers in newer context, but live web search or domain APIs would be needed for real-time data.

## Good Demo Questions

- `What makes this app recruiter-ready?`
- `Explain the RAG pipeline in this project.`
- `What would you improve before production?`
- `How does provider switching work?`

## Future Enhancements

- Streaming token responses.
- Persistent document storage and user accounts.
- Embedding-based retrieval with reranking.
- Conversation history persistence.
- Evaluation tests for retrieval quality and groundedness.
