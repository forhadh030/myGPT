import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Forest AI",
  description: "A recruiter-ready LLM and RAG portfolio app."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
