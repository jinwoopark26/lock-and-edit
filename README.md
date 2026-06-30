# Lock & Edit

평범한 챗봇처럼 글을 받되, **한 문장만 고치면 나머지는 인터페이스가 원본으로 강제 복원**하는 에디터.

## 해결하는 문제
"이 문장만 고쳐"라고 해도 LLM이 전체를 다시 뱉어, 마음에 들던 나머지가 바뀌었는지 매번 다시 검수해야 하는 피로 — 그 재검수 노동을 없앤다.

## 핵심 설계
글쓰기는 모델이 한다. 보존은 모델에게 부탁하지 않고 **서버(`lib/rewrite.ts`의 `enforceLockedScope`)가 강제**한다. 모델이 다른 문장을 건드려도 서버가 원본으로 덮어쓰므로, 보존은 모델 성능과 무관하게 100% 보장된다. 모델이 버린 변경 시도는 화면에 "버려진 시도"로 노출된다.

## 흐름
1. 평범한 챗봇 첫 화면에서 이메일을 요청 → AI가 초안 생성
2. 초안에서 거슬리는 문장을 클릭 → 의도 입력 → "이 문장만 고치기"
3. 그 문장만 변경 이력으로 바뀌고, 나머지는 보존됨이 확인됨

## 로컬 실행
```bash
npm install
cp .env.example .env.local   # ANTHROPIC_API_KEY 입력
npm run dev                  # http://localhost:3000
```

## Vercel 배포
1. 이 폴더를 GitHub 저장소에 푸시 (폴더 구조 그대로)
2. Vercel → New Project → 저장소 선택 (Next.js 자동 감지)
3. Settings → Environment Variables에 `ANTHROPIC_API_KEY` 추가
4. Deploy

CLI:
```bash
npm i -g vercel
vercel
vercel env add ANTHROPIC_API_KEY   # production 선택 후 키 붙여넣기
vercel --prod
```

## 구조
```
app/
  layout.tsx
  page.tsx                 메인 화면 (사이드바 + 채팅 + 부분수정)
  api/
    generate/route.ts      이메일 초안 생성 (서버, 키 숨김)
    rewrite/route.ts       선택 문장만 수정 + 강제 보존 (서버)
lib/
  rewrite.ts               enforceLockedScope — 보존 강제 로직
```
