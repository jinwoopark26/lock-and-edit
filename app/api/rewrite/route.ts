import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { enforceLockedScope, type Sentence } from "@/lib/rewrite";

export const runtime = "nodejs";

// 요청: { selectedId, intent, doc: Sentence[] }
// 응답: { acceptedId, acceptedText, discarded[] }
export async function POST(req: NextRequest) {
  try {
    const { selectedId, intent, doc } = (await req.json()) as {
      selectedId: string;
      intent: string;
      doc: Sentence[];
    };

    if (!selectedId || !Array.isArray(doc) || !doc.find((s) => s.id === selectedId)) {
      return NextResponse.json({ error: "invalid request" }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "ANTHROPIC_API_KEY is not set on the server." },
        { status: 500 }
      );
    }

    const client = new Anthropic({ apiKey });

    const numbered = doc.map((s) => `[${s.id}] ${s.text}`).join("\n");
    const userIntent = (intent || "make it less evasive and more constructive").trim();

    const system =
      "You revise a single sentence inside an email. " +
      "Return ONLY a JSON object mapping each sentence id to its text. " +
      "Keys must be exactly the given ids. No markdown, JSON only.";

    const prompt =
      `Email sentences (id and text):\n${numbered}\n\n` +
      `Revise ONLY the sentence with id "${selectedId}" so that it is: ${userIntent}. ` +
      `Keep facts intact. Return JSON with every id present, like {"s1":"...","s2":"..."}. JSON only.`;

    const msg = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 800,
      system,
      messages: [{ role: "user", content: prompt }],
    });

    const raw = msg.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { text: string }).text)
      .join("")
      .trim();

    let modelOutput: Record<string, string> = {};
    try {
      modelOutput = JSON.parse(raw.replace(/```json|```/g, "").trim());
    } catch {
      modelOutput = {};
    }

    // ★ 모델이 무엇을 반환했든, 선택 문장 외에는 원본으로 강제 복원
    const result = enforceLockedScope(doc, selectedId, modelOutput);
    if (!result.acceptedText) {
      result.acceptedText = doc.find((s) => s.id === selectedId)!.text;
    }

    return NextResponse.json(result);
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
