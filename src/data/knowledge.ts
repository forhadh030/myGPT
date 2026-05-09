export const starterKnowledge = [
  {
    title: "Forest AI Project Brief",
    source: "built-in/project-brief.md",
    content:
      "Forest AI is a portfolio LLM and RAG application. It demonstrates multi-provider model routing, retrieval over uploaded notes, citation-aware answers, graceful demo mode when API keys are missing, and a polished chat interface suitable for recruiter walkthroughs."
  },
  {
    title: "RAG Architecture Notes",
    source: "built-in/rag-architecture.md",
    content:
      "The retrieval pipeline chunks source documents, scores chunks against the latest user question with a weighted lexical vector, selects the strongest context passages, and passes those passages into the model prompt. The app returns the selected sources beside each answer so users can inspect what grounded the response."
  },
  {
    title: "Interview Talking Points",
    source: "built-in/interview-talking-points.md",
    content:
      "Strong talking points include provider abstraction, fallback behavior for missing secrets, source attribution, client-side document ingestion, typed API contracts, and clear separation between UI, retrieval, and model provider code. Future enhancements could include persistent vector storage, streaming responses, auth, and evals."
  },
  {
    title: "Supported Providers",
    source: "built-in/providers.md",
    content:
      "Forest AI can route a chat completion request to OpenAI, Anthropic Claude, or Google Gemini when matching API keys are configured. The UI keeps provider selection explicit so reviewers can see that the app was designed for interchangeable LLM backends."
  }
];
