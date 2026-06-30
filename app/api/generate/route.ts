import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

export const runtime = "nodejs";

// 요청: { prompt: string }
// 응답: { sentences: { id, text }[] }
export async function POST(req: NextRequest) {
  try {
    const { prompt } = (await req.json()) as { prompt: string };
    if (!prompt || !prompt.trim()) {
      return NextResponse.json({ error: "prompt is required" }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "ANTHROPIC_API_KEY is not set on the server." },
        { status: 500 }
      );
    }

    const client = new Anthropic({ apiKey });

    const system =
      "You write short, natural business emails in English (3-5 sentences). " +
      "Return ONLY a JSON array of sentence strings, e.g. [\"Sentence one.\",\"Sentence two.\"]. " +
      "No markdown, no keys, no commentary. JSON array only.";

    const msg = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 600,
      system,
      messages: [
        {
          role: "user",
          content: `Write a short email for this request: "${prompt}". Return as a JSON array of sentences.`,
        },
      ],
    });

    const raw = msg.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { text: string }).text)
      .join("")
      .trim();

    let arr: string[] = [];
    try {
      arr = JSON.parse(raw.replace(/```json|```/g, "").trim());
    } catch {
      // 폴백: 마침표 기준 분해
      arr = raw.split(/(?<=[.!?])\s+/).filter(Boolean);
    }

    const sentences = arr
      .filter((t) => typeof t === "string" && t.trim())
      .map((t, i) => ({ id: `s${i + 1}`, text: t.trim() }));

    if (sentences.length === 0) {
      return NextResponse.json({ error: "no sentences generated" }, { status: 502 });
    }

    return NextResponse.json({ sentences });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
