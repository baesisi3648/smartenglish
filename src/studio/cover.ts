/**
 * 블로그 표지(대표 사진) — 원장님 글과 같은 고정 디자인으로 브라우저에서 바로 그린다 (AI·요금 없음).
 * 파란 바탕 · 흰 굵은 글씨 · 강조 줄은 노란 띠 · 아래 "SMART HB English".
 */

export type CoverLine = { text: string; hl: boolean };

export const COVER_SIZE = 1080; // 정사각 — 블로그 목록 썸네일·인스타그램에 그대로 맞음
export const MAX_COVER_LINES = 5;
const BLUE = "#008CD7";
const YELLOW = "#FFC000";
const FOOTER = "SMART HB English";
const FONT_FAMILY = "GmarketSansBold";
const FONT_URL = "https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_2001@1.1/GmarketSansBold.woff";

/** 제목에서 표지 문구만: [의왕 영어학원]·| 뒤 부제 같은 검색용 꼬리를 뗀다 */
export function coverText(title: string) {
  const t = title
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\s*[|｜].*$/, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t || title.trim();
}

/** AI가 고른 표지 문구가 제목 글자 그대로인지 (띄어쓰기·문장부호만 달라도 됨) — 아니면 쓰지 않는다 */
export function coverMatchesTitle(lines: CoverLine[], title: string) {
  const norm = (s: string) => s.replace(/[\s,，.?!~…·'"“”‘’]/g, "");
  return lines.length > 0 && norm(lines.map((l) => l.text).join("")) === norm(coverText(title));
}

/** 쉼표·물음표처럼 문장이 끊기는 자리 */
const PUNCT_END = /[,，?!.…~]$/;
/** 조사·어미로 끝나는 단어 뒤는 자연스럽게 끊긴다 ("아이가 / 중학교", "영어학원에서 / 역사를") */
const BREAK_OK = /(가|이|은|는|을|를|에|의|서|고|며|면|도|로|와|과|때|만|게|해|개|권|년)$/;
/** 꾸며 주는 말 뒤는 끊지 않는다 ("외운 / 아이가", "준비하는 / 겨울방학") */
const MODIFIER = /(하는|드는|지는|되는|있는|없는|가는|오는|주는|우는|던|운|한|된|할)$/;
/** 노란 띠에서 빼는 줄: 서술어·조사로 끝나는 줄 (핵심 명사구에 강조가 가게) */
const NOT_KEY = /(요|다|까|죠|가|이|은|는|을|를|에|의|서|고|며|면|도|로|와|과)$/;

/**
 * 제목을 1~4줄로 나누고 강조할 줄을 고른다 (원장님 표지처럼 의미 단위로).
 * - 쉼표·물음표 뒤에서 끊고, 조사·어미 뒤에서 끊는 것을 좋아하고, 명사 사이("중학교 / 가서")는 피한다
 * - 줄이 너무 길거나 너무 많아지면 감점 → 점수가 가장 낮은 나눔을 쓴다
 * - 노란 띠: 명사로 끝나는 핵심 줄 ("[초등 영어 문장 읽기] / 어디서 시작할까요?")
 */
export function autoCoverLines(title: string): CoverLine[] {
  const words = coverText(title).split(" ").filter(Boolean).slice(0, 16);
  if (words.length === 0) return [{ text: "", hl: false }];
  const text = (ws: string[]) => ws.join(" ").replace(/[,，·]+$/, "");
  const cost = (lines: string[][]) => {
    const lens = lines.map((l) => text(l).length);
    const max = Math.max(...lens);
    let c = max + Math.max(0, max - 11) * 3 + Math.max(0, lines.length - 2) * 2;
    if (lines.length === 1 && max > 9) c += 10;
    lines.forEach((l, i) => {
      l.forEach((w, j) => {
        const last = j === l.length - 1;
        if (!last && PUNCT_END.test(w)) c += 6; // 줄 중간에 쉼표·물음표가 끼면 어색
        if (last && i < lines.length - 1) c += PUNCT_END.test(w) ? -2 : MODIFIER.test(w) ? 6 : BREAK_OK.test(w) ? 0 : 4;
      });
    });
    // 한 단어짜리 짧은 줄이 많으면 리듬이 깨진다
    c += lines.filter((l) => text(l).length <= 2).length * 3;
    return c;
  };
  let best: string[][] = [words];
  let bestCost = cost(best);
  const walk = (start: number, left: number, acc: string[][]) => {
    if (left === 1) {
      const lines = [...acc, words.slice(start)];
      const c = cost(lines);
      if (c < bestCost) [best, bestCost] = [lines, c];
      return;
    }
    for (let end = start + 1; end <= words.length - left + 1; end++) walk(end, left - 1, [...acc, words.slice(start, end)]);
  };
  for (let n = 2; n <= Math.min(4, words.length); n++) walk(0, n, []);

  const lines = best.map(text);
  const n = lines.length;
  if (n === 1) return [{ text: lines[0], hl: true }];
  const key = (i: number) => !NOT_KEY.test(lines[i].replace(/[?!.,~…]+$/, ""));
  const want = n >= 4 ? 2 : 1;
  const order =
    n <= 2
      ? [...lines.keys()].filter(key).concat([1])
      : [...lines.keys()].filter((i) => i > 0 && key(i)).concat([1, 3].filter((i) => i < n), key(0) ? [0] : []);
  const hl = new Set<number>();
  for (const i of order) {
    if (hl.size >= want) break;
    // 노란 띠가 바로 붙어 이어지지 않게
    if (!hl.has(i - 1) && !hl.has(i + 1)) hl.add(i);
  }
  return lines.map((t, i) => ({ text: t, hl: hl.has(i) }));
}

let fontReady: Promise<void> | null = null;
/** 표지 글꼴(G마켓 산스 Bold, 상업용 무료)을 한 번만 불러온다. 실패하면 시스템 굵은 글꼴로 그린다 */
function loadFont() {
  if (!fontReady) {
    fontReady = (async () => {
      try {
        const face = new FontFace(FONT_FAMILY, `url(${FONT_URL}) format("woff")`);
        document.fonts.add(await face.load());
      } catch {
        fontReady = null; // 다음에 다시 시도
      }
    })();
  }
  return fontReady ?? Promise.resolve();
}

const fontOf = (px: number) => `${px}px ${FONT_FAMILY}, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;

export async function drawCover(canvas: HTMLCanvasElement, lines: CoverLine[]) {
  await loadFont();
  const W = COVER_SIZE;
  const H = COVER_SIZE;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = BLUE;
  ctx.fillRect(0, 0, W, H);

  const rows = lines.map((l) => ({ ...l, text: l.text.trim() })).filter((l) => l.text);
  const maxW = W * 0.86;
  const HL = 1.3; // 노란 띠 줄은 글씨를 키운다
  const padX = 0.32; // 띠 좌우 여백 (글씨 크기 대비)
  // 모든 줄이 폭 안에 들어가는 가장 큰 기본 글씨 크기
  let base = Math.round(W * (rows.length > 3 ? 0.08 : 0.095));
  for (; base > 24; base -= 2) {
    const fits = rows.every((r) => {
      const px = r.hl ? base * HL : base;
      ctx.font = fontOf(px);
      return ctx.measureText(r.text).width + (r.hl ? px * padX * 2 : 0) <= maxW;
    });
    if (fits) break;
  }

  // 줄 높이: 흰 줄은 글씨의 1.45배, 노란 줄은 띠 높이 + 위아래 간격
  const heights = rows.map((r) => (r.hl ? base * HL * 1.55 + base * 0.35 : base * 1.45));
  const total = heights.reduce((a, b) => a + b, 0);
  let y = (H - total) / 2 - base * 0.3;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  rows.forEach((r, i) => {
    const mid = y + heights[i] / 2;
    const px = r.hl ? base * HL : base;
    ctx.font = fontOf(px);
    if (r.hl) {
      const tw = ctx.measureText(r.text).width;
      const bw = tw + px * padX * 2;
      const bh = px * 1.55;
      ctx.fillStyle = YELLOW;
      ctx.fillRect((W - bw) / 2, mid - bh / 2, bw, bh);
    }
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(r.text, W / 2, mid + px * 0.06);
    y += heights[i];
  });

  ctx.font = fontOf(Math.round(W * 0.03));
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(FOOTER, W / 2, H * 0.91);
}

/** 표지 PNG 파일 (저장·ZIP용) */
export async function coverPng(lines: CoverLine[]): Promise<Blob> {
  const canvas = document.createElement("canvas");
  await drawCover(canvas, lines);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!blob) throw new Error("표지를 만들지 못했습니다.");
  return blob;
}

/* ── 인스타그램 카드 (표지와 같은 디자인) ── */

export type InstaSlide =
  | { kind: "card"; heading: string; lines: string[]; page: number; total: number }
  | { kind: "cta" };

/** 마지막 안내 카드 문구 (고정) */
const CTA = { top: "무료 레벨테스트 · 상담", name: "스마트해법영어", branch: "백운밸리점", sub: ["의왕 학의동 백운밸리", "네이버 예약 · DM 문의"] };

export async function drawSlide(canvas: HTMLCanvasElement, slide: InstaSlide) {
  await loadFont();
  const W = COVER_SIZE;
  const H = COVER_SIZE;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = BLUE;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const maxW = W * 0.84;
  // 폭에 맞을 때까지 글씨를 줄인다
  const fit = (text: string, px: number, extra = 0) => {
    for (; px > 24; px -= 2) {
      ctx.font = fontOf(px);
      if (ctx.measureText(text).width + extra * px <= maxW) break;
    }
    return px;
  };
  const band = (text: string, y: number, px0: number) => {
    const px = fit(text, px0, 0.64);
    ctx.font = fontOf(px);
    const bw = ctx.measureText(text).width + px * 0.64;
    const bh = px * 1.55;
    ctx.fillStyle = YELLOW;
    ctx.fillRect((W - bw) / 2, y - bh / 2, bw, bh);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(text, W / 2, y + px * 0.06);
    return bh;
  };
  const white = (text: string, y: number, px0: number) => {
    const px = fit(text, px0);
    ctx.font = fontOf(px);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(text, W / 2, y + px * 0.06);
  };

  if (slide.kind === "card") {
    const lines = slide.lines.map((l) => l.trim()).filter(Boolean);
    const lineH = W * 0.105;
    const headH = W * 0.13;
    const total = headH + W * 0.07 + lines.length * lineH;
    let y = (H - total) / 2;
    if (slide.heading.trim()) band(slide.heading.trim(), y + headH / 2, Math.round(W * 0.085));
    y += headH + W * 0.07;
    lines.forEach((l) => {
      white(l, y + lineH / 2, Math.round(W * 0.06));
      y += lineH;
    });
    ctx.font = fontOf(Math.round(W * 0.028));
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillText(`${slide.page} / ${slide.total}`, W / 2, H * 0.08);
  } else {
    white(CTA.top, H * 0.24, Math.round(W * 0.06));
    band(CTA.name, H * 0.385, Math.round(W * 0.1));
    band(CTA.branch, H * 0.56, Math.round(W * 0.1));
    CTA.sub.forEach((s, i) => white(s, H * 0.715 + i * W * 0.075, Math.round(W * 0.045)));
  }

  ctx.font = fontOf(Math.round(W * 0.03));
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(FOOTER, W / 2, H * 0.91);
}

export async function slidePng(slide: InstaSlide): Promise<Blob> {
  const canvas = document.createElement("canvas");
  await drawSlide(canvas, slide);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!blob) throw new Error("카드를 만들지 못했습니다.");
  return blob;
}
