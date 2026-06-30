"use client";

import { useState, useRef, useEffect } from "react";

type Doc = { id: string; text: string; prev: string | null; edited: boolean };

const C = {
  bg: "#FBFAF8", sidebar: "#F3F1EC", panel: "#FFFFFF", border: "#E7E3DC",
  ink: "#1C1A17", mute: "#9A938A", faint: "#C7C1B8", green: "#1F7A4D",
  greenBg: "#E8F4ED", red: "#B23A36", accent: "#2B2A28", amber: "#9A6A12",
  amberBg: "#FBF3E2", userBubble: "#2B2A28", hover: "#E7E3DC",
};

export default function Page() {
  const [stage, setStage] = useState<"ask" | "generating" | "generated">("ask");
  const [request, setRequest] = useState("");
  const [userMsg, setUserMsg] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);

  const [sentences, setSentences] = useState<Doc[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [intent, setIntent] = useState("");
  const [edits, setEdits] = useState(0);
  const [discarded, setDiscarded] = useState<{ id: string; attempted: string }[]>([]);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");

  const editedCount = sentences.filter((s) => s.edited).length;
  const cleanCount = sentences.length - editedCount;
  const intentRef = useRef<HTMLInputElement>(null);
  const askRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (selectedId && intentRef.current) intentRef.current.focus(); }, [selectedId]);
  useEffect(() => { if (stage === "ask" && askRef.current) askRef.current.focus(); }, [stage]);

  async function submitRequest() {
    const q = request.trim();
    if (!q) return;
    setUserMsg(q);
    setHistory((h) => [q, ...h]);
    setActiveIdx(0);
    setRequest("");
    setError("");
    setStage("generating");
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: q }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "생성 실패");
      setSentences(data.sentences.map((s: { id: string; text: string }) => ({ ...s, prev: null, edited: false })));
      setStage("generated");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "오류가 발생했습니다");
      setStage("generated");
    }
  }

  async function runEdit() {
    if (!selectedId) return;
    setEditing(true);
    setDiscarded([]);
    setError("");
    try {
      const res = await fetch("/api/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selectedId, intent,
          doc: sentences.map((s) => ({ id: s.id, text: s.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "수정 실패");
      setSentences((prev) =>
        prev.map((s) => {
          if (s.id !== data.acceptedId) return s;
          if (data.acceptedText === s.text) return s;
          return { ...s, prev: s.prev ?? s.text, text: data.acceptedText, edited: true };
        })
      );
      setDiscarded(data.discarded || []);
      setEdits((n) => n + 1);
      setSelectedId(null);
      setIntent("");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "오류가 발생했습니다");
    } finally {
      setEditing(false);
    }
  }

  function resetSentence(id: string) {
    setSentences((prev) =>
      prev.map((s) =>
        s.id === id && s.prev != null
          ? { ...s, text: s.prev, prev: null, edited: false } : s
      )
    );
    setDiscarded([]);
  }

  function newChat() {
    setStage("ask"); setUserMsg(""); setSentences([]);
    setEdits(0); setDiscarded([]); setSelectedId(null); setIntent(""); setRequest(""); setError("");
  }

  // 첫 화면
  if (stage === "ask" && history.length === 0) {
    return (
      <div style={{ minHeight: "100vh", background: C.bg, color: C.ink,
        fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        padding: "40px 20px", boxSizing: "border-box" }}>
        <div style={{ width: "100%", maxWidth: 560, textAlign: "center" }}>
          <h1 style={{ fontSize: 26, fontWeight: 600, margin: "0 0 28px", letterSpacing: "-0.02em" }}>무엇을 도와드릴까요?</h1>
          <div style={{ display: "flex", gap: 8, background: C.panel, border: `1px solid ${C.border}`,
            borderRadius: 14, padding: "10px 12px", boxShadow: "0 1px 2px rgba(0,0,0,0.03)" }}>
            <input ref={askRef} value={request}
              onChange={(e) => setRequest(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") submitRequest(); }}
              placeholder="메시지를 입력하세요"
              style={{ flex: 1, fontSize: 15, fontFamily: "inherit", color: C.ink,
                padding: "8px", border: "none", outline: "none", background: "transparent" }} />
            <button onClick={submitRequest}
              style={{ fontSize: 14, fontWeight: 600, padding: "9px 16px", borderRadius: 9, border: "none",
                background: C.accent, color: "#fff", cursor: "pointer", whiteSpace: "nowrap" }}>보내기</button>
          </div>
          <div style={{ marginTop: 14, display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
            {["거래처에 지연 사과 메일 써줘", "회의 일정 조율 메일 써줘"].map((ex) => (
              <button key={ex} onClick={() => setRequest(ex)}
                style={{ fontSize: 12.5, color: C.mute, background: "transparent",
                  border: `1px solid ${C.border}`, borderRadius: 20, padding: "6px 13px", cursor: "pointer" }}>{ex}</button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", background: C.bg, color: C.ink,
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }}>

      <aside style={{ width: 240, flexShrink: 0, background: C.sidebar, borderRight: `1px solid ${C.border}`,
        padding: "16px 12px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 4 }}>
        <button onClick={newChat}
          style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", textAlign: "left",
            fontSize: 13.5, fontWeight: 500, color: C.ink, background: C.panel,
            border: `1px solid ${C.border}`, borderRadius: 9, padding: "9px 12px", cursor: "pointer", marginBottom: 10 }}>
          <span style={{ fontSize: 15, lineHeight: 1 }}>＋</span> 새 대화
        </button>
        <div style={{ fontSize: 11, color: C.faint, padding: "4px 8px", letterSpacing: "0.03em" }}>최근</div>
        {history.map((title, i) => (
          <button key={i} onClick={() => setActiveIdx(i)}
            style={{ display: "block", width: "100%", textAlign: "left", fontSize: 13,
              color: i === activeIdx ? C.ink : C.mute,
              background: i === activeIdx ? C.hover : "transparent",
              border: "none", borderRadius: 8, padding: "8px 10px", cursor: "pointer",
              whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {title}
          </button>
        ))}
      </aside>

      <div style={{ flex: 1, display: "flex", justifyContent: "center", padding: "40px 24px", boxSizing: "border-box", overflowY: "auto" }}>
        <div style={{ width: "100%", maxWidth: 640 }}>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {userMsg && (
              <div style={{ alignSelf: "flex-end", maxWidth: "80%", background: C.userBubble, color: "#fff",
                padding: "11px 15px", borderRadius: "14px 14px 4px 14px", fontSize: 14.5, lineHeight: 1.5 }}>{userMsg}</div>
            )}

            {stage === "generating" && (
              <div style={{ alignSelf: "flex-start", color: C.mute, fontSize: 14, padding: "4px 2px" }}>작성 중…</div>
            )}

            {stage === "generated" && sentences.length > 0 && (
              <div style={{ alignSelf: "flex-start", width: "100%" }}>
                <div style={{ background: C.panel, border: `1px solid ${C.border}`, borderRadius: "4px 14px 14px 14px", padding: "18px 20px", fontSize: 16, lineHeight: 2.1 }}>
                  {sentences.map((s) => {
                    const isSelected = s.id === selectedId;
                    return (
                      <span key={s.id}>
                        {s.edited && (
                          <span style={{ color: C.red, textDecoration: "line-through", opacity: 0.5, marginRight: 6 }}>{s.prev}</span>
                        )}
                        <span onClick={() => !editing && setSelectedId(s.id)}
                          style={{ cursor: editing ? "default" : "pointer", borderRadius: 4, padding: "1px 3px",
                            color: s.edited ? C.green : C.ink,
                            textDecoration: s.edited ? "underline" : "none",
                            textDecorationThickness: s.edited ? 2 : undefined, textUnderlineOffset: 3,
                            background: isSelected ? "rgba(43,42,40,0.08)" : "transparent",
                            boxShadow: isSelected ? `inset 0 -2px 0 ${C.accent}` : "none" }}>
                          {s.text}
                        </span>
                        {s.edited && (
                          <button onClick={() => resetSentence(s.id)} title="이 문장 되돌리기"
                            style={{ border: "none", background: "transparent", color: C.faint, cursor: "pointer", fontSize: 12, marginLeft: 4 }}>↺</button>
                        )}{" "}
                      </span>
                    );
                  })}
                </div>

                {editedCount === 0 ? (
                  <div style={{ marginTop: 10, fontSize: 12.5, color: C.faint, paddingLeft: 4 }}>고치고 싶은 문장을 클릭해 보세요.</div>
                ) : (
                  <>
                    <div style={{ marginTop: 12, background: C.greenBg, borderRadius: 12,
                      padding: "11px 15px", display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, color: C.green }}>
                      <span aria-hidden style={{ width: 17, height: 17, borderRadius: "50%",
                        background: C.green, color: "#fff", fontSize: 11,
                        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>✓</span>
                      <span><b>{editedCount}문장만</b> 바뀌었고, 나머지 <b>{cleanCount}문장은</b> 글자 하나 그대로입니다.</span>
                    </div>
                    {discarded.length > 0 && (
                      <div style={{ marginTop: 10, background: C.amberBg, borderRadius: 12, padding: "11px 15px", fontSize: 12.5, color: C.amber, lineHeight: 1.6 }}>
                        <div style={{ fontWeight: 600, marginBottom: 4 }}>⚠ AI는 다른 문장도 바꿔서 반환했지만, 인터페이스가 버리고 원본을 지켰습니다</div>
                        {discarded.map((d) => (
                          <div key={d.id} style={{ color: C.mute, paddingLeft: 16, marginTop: 2 }}>
                            · 버려진 시도: <span style={{ textDecoration: "line-through" }}>{trunc(d.attempted, 48)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {error && (
              <div style={{ alignSelf: "flex-start", background: "#FBEEED", color: C.red, borderRadius: 10, padding: "10px 14px", fontSize: 13 }}>{error}</div>
            )}
          </div>

          <div style={{ marginTop: 20, background: C.panel, border: `1px solid ${C.border}`, borderRadius: 14, padding: "14px 16px" }}>
            {selectedId ? (
              <>
                <div style={{ fontSize: 13, color: C.mute, marginBottom: 9 }}>
                  선택한 문장을 어떻게 고칠까요 — <span style={{ color: C.ink }}>AI가 이 문장만 다시 씁니다</span>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input ref={intentRef} value={intent}
                    onChange={(e) => setIntent(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") runEdit(); }}
                    placeholder="예: 덜 회피적으로 / 더 부드럽게"
                    style={{ flex: 1, fontSize: 14, fontFamily: "inherit", color: C.ink,
                      padding: "10px 12px", borderRadius: 9, border: `1px solid ${C.border}`, outline: "none" }} />
                  <button onClick={runEdit} disabled={editing}
                    style={{ fontSize: 14, fontWeight: 600, padding: "10px 16px", borderRadius: 9, border: "none",
                      background: editing ? C.faint : C.accent, color: "#fff",
                      cursor: editing ? "default" : "pointer", whiteSpace: "nowrap" }}>
                    {editing ? "고치는 중…" : "이 문장만 고치기"}
                  </button>
                </div>
              </>
            ) : (
              <div style={{ display: "flex", gap: 8 }}>
                <input value={request}
                  onChange={(e) => setRequest(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") submitRequest(); }}
                  placeholder="이어서 메시지를 입력하세요"
                  style={{ flex: 1, fontSize: 14, fontFamily: "inherit", color: C.ink,
                    padding: "10px 12px", borderRadius: 9, border: `1px solid ${C.border}`, outline: "none", background: "transparent" }} />
                <button onClick={submitRequest}
                  style={{ fontSize: 14, fontWeight: 600, padding: "10px 16px", borderRadius: 9, border: "none",
                    background: C.accent, color: "#fff", cursor: "pointer", whiteSpace: "nowrap" }}>보내기</button>
              </div>
            )}
          </div>

          <div style={{ marginTop: 12, textAlign: "right", fontSize: 12, color: C.faint }}>
            {edits > 0 ? `수정 ${edits}회` : ""}
          </div>
        </div>
      </div>
    </div>
  );
}

function trunc(s: string, n: number) {
  return s.length > n ? s.slice(0, n) + "…" : s;
}
