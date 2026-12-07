import { NextResponse, type NextRequest } from "next/server";
import { buildInstagramPrompt, parseInstagram } from "@/studio/instagram";
import { checkQuota, checkStudioRequest, errorResponse, fail, redactDeep, refundIfTrial, resolveAgent, runModel } from "@/studio/request";
import { coreBody, withKeyword } from "@/studio/template";

export const maxDuration = 300;

const MAX_BODY_BYTES = 64 * 1024;
const MAX_POST_CHARS = 8000;

const str = (v: unknown, max: number) => String(v ?? "").slice(0, max);

/** POST /api/studio/instagram — 블로그 글로 인스타그램 피드(카드 문구 + 캡션 + 해시태그)를 만든다 */
export async function POST(req: NextRequest) {
  const denied = checkStudioRequest(req);
  if (denied) return denied;
  const len = Number(req.headers.get("content-length") ?? "0");
  if (!len || len > MAX_BODY_BYTES) return fail(413, "PAYLOAD_TOO_LARGE", "요청이 너무 큽니다.");

  const input = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!input) return fail(400, "INVALID_BODY", "요청 형식이 올바르지 않습니다.");

  const agent = resolveAgent(req, str(input.agent, 20));
  if ("error" in agent) return agent.error;

  const body = coreBody(typeof input.body === "string" ? input.body : "");
  if (!body) return fail(400, "BODY_REQUIRED", "블로그 본문이 없습니다.");
  if (body.length > MAX_POST_CHARS) return fail(413, "BODY_TOO_LONG", `본문이 너무 깁니다 (${MAX_POST_CHARS}자까지).`);
  const title = withKeyword(str(input.title, 120), "");

  const overQuota = checkQuota(req, agent);
  if (overQuota) return overQuota;

  try {
    const run = await runModel(agent, () => buildInstagramPrompt({ title, body }), [], req.signal);
    const post = parseInstagram(run.text);
    if (!post) {
      refundIfTrial(agent);
      return fail(502, "PARSE_FAILED", "AI 응답을 해석하지 못했습니다. 다시 시도해 주세요.");
    }
    return NextResponse.json({ success: true, data: redactDeep(post) });
  } catch (e) {
    return errorResponse(e);
  }
}
