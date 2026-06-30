// 프로토타입의 심장: enforceLockedScope
// 모델이 무엇을 반환하든, 선택한 문장 외에는 원본을 강제 복원한다.
// → 보존이 모델 성능과 무관해지는 지점.

export type Sentence = { id: string; text: string };

export type RewriteResult = {
  acceptedId: string;
  acceptedText: string;
  discarded: { id: string; attempted: string }[];
};

export function enforceLockedScope(
  original: Sentence[],
  selectedId: string,
  modelOutput: Record<string, string>
): RewriteResult {
  const orig = original.find((s) => s.id === selectedId);
  const acceptedText = (modelOutput[selectedId] ?? orig?.text ?? "").trim();

  const discarded: { id: string; attempted: string }[] = [];
  for (const s of original) {
    if (s.id === selectedId) continue;
    const attempted = modelOutput[s.id];
    if (attempted && attempted.trim() && attempted.trim() !== s.text) {
      discarded.push({ id: s.id, attempted: attempted.trim() });
    }
  }
  return { acceptedId: selectedId, acceptedText, discarded };
}
