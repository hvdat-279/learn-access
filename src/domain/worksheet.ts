import { z } from "zod";

export const MAX_ANSWER_LENGTH = 100;

export function worksheetDraftKey(ownerId: string, documentId: string, pageId: string) {
  return JSON.stringify(["worksheet", ownerId, documentId, pageId]);
}

export const worksheetAnswers = z.array(
  z.object({
    id: z.string(),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    text: z.string().min(1).max(MAX_ANSWER_LENGTH),
  }),
);

export type WorksheetAnswer = z.infer<typeof worksheetAnswers>[number];

export function answerFontSize(pageWidth: number) {
  return pageWidth * 0.032;
}

export function worksheetPrintHtml(
  jpegBase64: string,
  aspectRatio: number,
  answers: WorksheetAnswer[],
) {
  const width = Math.min(570, 740 * aspectRatio);
  const height = width / aspectRatio;
  const labels = answers.map(({ x, y, text }) => {
    const escaped = text
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
    return `<span style="left:${x * 100}%;top:${y * 100}%">${escaped}</span>`;
  });

  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><style>
  @page { margin: 0; }
  body { margin: 0; padding-top: 16px; }
  main { position: relative; overflow: hidden; margin: auto; width: ${width}px; height: ${height}px; }
  img { display: block; width: 100%; height: 100%; }
  span { position: absolute; right: 0; color: #143b79; font: bold ${answerFontSize(width)}px/1.2 Arial, sans-serif;
    overflow-wrap: anywhere; white-space: pre-wrap; }
</style></head><body><main>
  <img src="data:image/jpeg;base64,${jpegBase64}" alt="">
  ${labels.join("")}
</main></body></html>`;
}
