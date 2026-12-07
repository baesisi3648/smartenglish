"use client";

import { useEffect, useRef, useState } from "react";
import { coverPng, slidePng, type CoverLine, type InstaSlide } from "@/studio/cover";
import { makeZip } from "@/studio/zip";

type Card = { heading: string; lines: string[] };
type Post = { caption: string; hashtags: string[]; cards: Card[] };

/** 카드 한 장 = 텍스트 칸 하나 (첫 줄 소제목, 나머지 줄 내용) */
const cardToText = (c: Card) => [c.heading, ...c.lines].join("\n");
const textToCard = (t: string): Card => {
  const [heading = "", ...lines] = t.split("\n");
  return { heading, lines: lines.slice(0, 4) };
};

/** 표지 뒤에 붙는 카드들: 내용 카드(2번부터) + 마지막 안내 카드 */
function slides(p: Post): InstaSlide[] {
  const total = p.cards.length + 2;
  return [...p.cards.map((c, i) => ({ kind: "card" as const, ...c, page: i + 2, total })), { kind: "cta" as const }];
}

/** 블로그 글 → 인스타그램 피드: 표지 + 카드 3~5장 + 안내 카드, 캡션, 해시태그 */
export default function InstagramMaker({
  title,
  body,
  coverLines,
  agent,
  headers,
  autoKey = 0,
}: {
  title: string;
  body: string;
  coverLines: CoverLine[];
  agent: string;
  headers: Record<string, string>;
  /** 바뀌면 자동으로 한 번 만든다 (🤖 에이전트 글) */
  autoKey?: number;
}) {
  // 다른 글(제목)로 바뀌면 이전 피드는 숨긴다
  const [made, setMade] = useState<{ title: string; post: Post } | null>(null);
  const post = made?.title === title ? made.post : null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [zip, setZip] = useState<"" | "busy" | "done" | "error">("");
  const [thumbs, setThumbs] = useState<string[]>([]);
  const urls = useRef<string[]>([]);

  // 미리보기 그리기 (입력 중엔 잠깐 기다렸다)
  useEffect(() => {
    if (!post) return;
    let alive = true;
    const t = setTimeout(async () => {
      try {
        const blobs = await Promise.all([coverPng(coverLines), ...slides(post).map(slidePng)]);
        if (!alive) return;
        urls.current.forEach((u) => URL.revokeObjectURL(u));
        urls.current = blobs.map((b) => URL.createObjectURL(b));
        setThumbs(urls.current);
      } catch {
        /* 미리보기 실패는 저장 때 다시 시도 */
      }
    }, 200);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [post, coverLines]);

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  // 에이전트 글: 결과가 나오면 버튼을 누르지 않아도 한 번 만든다
  const autoDone = useRef(0);
  useEffect(() => {
    if (!autoKey || autoDone.current === autoKey) return;
    const t = setTimeout(() => {
      autoDone.current = autoKey;
      void make();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- autoKey가 바뀔 때만
  }, [autoKey]);

  async function make() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/studio/instagram", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Studio-Request": "1", ...headers },
        body: JSON.stringify({ agent, title, body }),
      });
      const json = (await res.json().catch(() => null)) as { success: boolean; error?: string; data?: Post } | null;
      if (!json?.success || !json.data) {
        setError(json?.error ?? "만들지 못했어요. 다시 눌러 주세요.");
        return;
      }
      setMade({ title, post: json.data });
    } catch {
      setError("연결이 끊겼어요. 다시 눌러 주세요.");
    } finally {
      setBusy(false);
    }
  }

  const update = (patch: Partial<Post>) => post && setMade({ title, post: { ...post, ...patch } });
  const fullCaption = post ? `${post.caption}\n\n${post.hashtags.map((t) => `#${t}`).join(" ")}` : "";

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(fullCaption);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("복사하지 못했어요. 글을 직접 선택해 복사해 주세요.");
    }
  }

  async function saveAll() {
    if (!post || zip === "busy") return;
    setZip("busy");
    try {
      const blobs = await Promise.all([coverPng(coverLines), ...slides(post).map(slidePng)]);
      const files = await Promise.all(
        blobs.map(async (b, i) => ({ name: `insta_${String(i + 1).padStart(2, "0")}.png`, data: new Uint8Array(await b.arrayBuffer()) })),
      );
      files.push({ name: "캡션_해시태그.txt", data: new TextEncoder().encode(fullCaption) });
      const url = URL.createObjectURL(makeZip(files));
      const a = document.createElement("a");
      a.href = url;
      a.download = `인스타피드_${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setZip("done");
      setTimeout(() => setZip((z) => (z === "done" ? "" : z)), 4000);
    } catch {
      setZip("error");
    }
  }

  return (
    <div className="rounded-xl bg-white p-4 ring-1 ring-line">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-ink-soft">📸 인스타그램 피드</p>
        {post && (
          <button type="button" onClick={make} disabled={busy} className="text-xs text-ink-soft underline disabled:opacity-50">
            ↺ 다시 만들기
          </button>
        )}
      </div>

      {!post && (
        <>
          <button
            type="button"
            onClick={make}
            disabled={busy}
            className="w-full rounded-full bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] py-3 text-sm font-extrabold text-white disabled:opacity-60"
          >
            {busy ? "피드 만드는 중… (30초~1분)" : "📸 이 글로 인스타그램 피드 만들기"}
          </button>
          <p className="mt-1.5 text-xs leading-5 text-ink-soft">
            표지 + 내용 카드 3~5장 + 상담 안내 카드, 캡션과 해시태그(동네 태그 포함)를 한 번에 만듭니다. 글을 고친 뒤 누르면 고친 글로 만들어요.
          </p>
        </>
      )}
      {error && <p className="mt-2 text-xs font-bold text-red-700">{error}</p>}

      {post && (
        <div className="space-y-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {thumbs.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- 브라우저에서 그린 blob 이미지
              <img key={src} src={src} alt={`카드 ${i + 1}`} className="h-28 w-28 shrink-0 rounded-md ring-1 ring-line" />
            ))}
          </div>

          <details className="rounded-lg bg-bg-soft px-3 py-2 text-xs">
            <summary className="cursor-pointer font-bold text-hb-navy">카드 문구 고치기 (첫 줄 = 노란 띠 소제목)</summary>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {post.cards.map((c, i) => (
                <label key={i} className="block">
                  <span className="text-ink-soft">{i + 2}번 카드</span>
                  <textarea
                    value={cardToText(c)}
                    onChange={(e) => update({ cards: post.cards.map((k, j) => (j === i ? textToCard(e.target.value) : k)) })}
                    rows={5}
                    className="mt-0.5 w-full resize-y rounded-md border border-line bg-white p-2 text-[13px] leading-5"
                  />
                </label>
              ))}
            </div>
          </details>

          <label className="block text-xs">
            <span className="font-bold text-ink-soft">캡션</span>
            <textarea
              value={post.caption}
              onChange={(e) => update({ caption: e.target.value })}
              rows={8}
              className="mt-1 w-full resize-y rounded-lg border border-line p-2.5 text-[13px] leading-5"
            />
          </label>
          <label className="block text-xs">
            <span className="font-bold text-ink-soft">해시태그 ({post.hashtags.length}개 · 띄어쓰기로 구분)</span>
            <textarea
              value={post.hashtags.map((t) => `#${t}`).join(" ")}
              onChange={(e) =>
                update({
                  hashtags: e.target.value
                    .split(/\s+/)
                    .map((t) => t.replace(/^#+/, ""))
                    .filter(Boolean)
                    .slice(0, 30),
                })
              }
              rows={3}
              className="mt-1 w-full resize-y rounded-lg border border-line p-2.5 text-[13px] leading-5 text-hb-blue"
            />
          </label>

          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={copyCaption} className="rounded-full bg-hb-navy py-2.5 text-sm font-extrabold text-white">
              {copied ? "복사됨 ✓" : "📋 캡션 + 해시태그 복사"}
            </button>
            <button
              type="button"
              onClick={saveAll}
              disabled={zip === "busy"}
              className="rounded-full border-2 border-hb-navy bg-white py-2.5 text-sm font-extrabold text-hb-navy disabled:opacity-60"
            >
              {zip === "done" ? "저장됨 ✓" : zip === "busy" ? "묶는 중…" : zip === "error" ? "다시 눌러 주세요" : `📦 카드 ${post.cards.length + 2}장 저장`}
            </button>
          </div>
          <p className="text-xs leading-5 text-ink-soft">
            인스타그램 앱 → 새 게시물 → 사진 여러 장 선택에서 insta_01부터 순서대로 고르고, 캡션 칸에 붙여넣기 하세요.
          </p>
        </div>
      )}
    </div>
  );
}
