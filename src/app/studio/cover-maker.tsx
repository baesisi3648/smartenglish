"use client";

import { useEffect, useRef, useState } from "react";
import { autoCoverLines, coverPng, MAX_COVER_LINES, type CoverLine } from "@/studio/cover";

/** 블로그 표지: 글마다 1장 자동으로 만들고, 문구·노란 띠만 손볼 수 있게 */
export default function CoverMaker({
  title,
  lines,
  onChange,
}: {
  title: string;
  lines: CoverLine[];
  onChange: (lines: CoverLine[]) => void;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const lastUrl = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      coverPng(lines)
        .then((blob) => {
          if (!alive) return;
          const url = URL.createObjectURL(blob);
          if (lastUrl.current) URL.revokeObjectURL(lastUrl.current);
          lastUrl.current = url;
          setSrc(url);
          setFailed(false);
        })
        .catch(() => alive && setFailed(true));
    }, 150); // 글자 입력 중에는 잠깐 기다렸다 그림
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [lines]);

  useEffect(() => () => {
    if (lastUrl.current) URL.revokeObjectURL(lastUrl.current);
  }, []);

  const set = (i: number, patch: Partial<CoverLine>) => onChange(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  function save() {
    if (!src) return;
    const a = document.createElement("a");
    a.href = src;
    a.download = `블로그표지_${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
  }

  return (
    <div className="rounded-xl bg-white p-4 ring-1 ring-line">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-ink-soft">🖼️ 블로그 표지 (대표 사진)</p>
        <button type="button" onClick={() => onChange(autoCoverLines(title))} className="text-xs text-ink-soft underline">
          ↺ 제목으로 다시 만들기
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
        <div className="aspect-square w-full max-w-[220px] overflow-hidden rounded-lg bg-[#008CD7]">
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element -- 브라우저에서 그린 blob 이미지
            <img src={src} alt="블로그 표지 미리보기" className="h-full w-full" />
          ) : (
            <p className="grid h-full place-items-center text-xs text-white/80">{failed ? "그리지 못했어요" : "그리는 중…"}</p>
          )}
        </div>
        <div className="space-y-1.5">
          {lines.map((l, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <input
                value={l.text}
                onChange={(e) => set(i, { text: e.target.value })}
                maxLength={24}
                aria-label={`표지 ${i + 1}번째 줄`}
                className="min-w-0 flex-1 rounded-lg border border-line px-2 py-1.5 text-sm"
              />
              <button
                type="button"
                aria-pressed={l.hl}
                onClick={() => set(i, { hl: !l.hl })}
                title="노란 띠로 강조"
                className={`shrink-0 rounded-md px-2 py-1.5 text-xs font-bold ${l.hl ? "bg-[#FFC000] text-white" : "bg-bg-soft text-ink-soft"}`}
              >
                노랑
              </button>
              <button
                type="button"
                onClick={() => onChange(lines.filter((_, j) => j !== i))}
                disabled={lines.length <= 1}
                aria-label={`${i + 1}번째 줄 지우기`}
                className="shrink-0 px-1 text-ink-soft disabled:opacity-30"
              >
                ✕
              </button>
            </div>
          ))}
          {lines.length < MAX_COVER_LINES && (
            <button type="button" onClick={() => onChange([...lines, { text: "", hl: false }])} className="text-xs font-bold text-hb-navy underline">
              + 줄 추가
            </button>
          )}
          <button
            type="button"
            onClick={save}
            disabled={!src}
            className="mt-2 w-full rounded-full bg-hb-navy py-2.5 text-sm font-extrabold text-white disabled:opacity-60"
          >
            🖼️ 표지 저장 (PNG)
          </button>
          <p className="text-xs leading-5 text-ink-soft">네이버 글쓰기에서 맨 위에 넣고 &lsquo;대표&rsquo;로 지정하세요. 아래 📦 묶음 저장에도 00번으로 들어갑니다.</p>
        </div>
      </div>
    </div>
  );
}
