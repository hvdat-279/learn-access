import type { Block, Document, OcrPageResult, SourceBox } from "./model";

export function validSourceBox(box: unknown): box is SourceBox {
  if (!box || typeof box !== "object") return false;
  const { x, y, width, height } = box as SourceBox;
  return (
    [x, y, width, height].every(
      (n) => typeof n === "number" && Number.isFinite(n),
    ) &&
    x >= 0 &&
    y >= 0 &&
    width > 0 &&
    height > 0 &&
    x + width <= 1.000001 &&
    y + height <= 1.000001
  );
}

/** Native results cross a runtime boundary; never draw unchecked coordinates. */
export function normalizeOcrPage(value: OcrPageResult): OcrPageResult {
  const hasDimensions =
    Number.isFinite(value.imageWidth) &&
    Number.isFinite(value.imageHeight) &&
    (value.imageWidth ?? 0) > 0 &&
    (value.imageHeight ?? 0) > 0;
  return {
    engine: value.engine,
    ...(hasDimensions
      ? {
          imageWidth: value.imageWidth,
          imageHeight: value.imageHeight,
        }
      : {}),
    blocks: value.blocks.flatMap((block) => {
      const text = block.text?.trim();
      if (!text) return [];
      return [
        {
          text,
          ...(hasDimensions && validSourceBox(block.bbox)
            ? { bbox: block.bbox }
            : {}),
          ...(typeof block.confidence === "number" &&
          Number.isFinite(block.confidence) &&
          block.confidence >= 0 &&
          block.confidence <= 1
            ? { confidence: block.confidence }
            : {}),
        },
      ];
    }),
  };
}

export function resolveBlockSource(document: Document, blockId: string) {
  const block = document.blocks.find((item) => item.id === blockId);
  if (!block) return undefined;
  return { block, page: document.pages[block.page - 1] };
}

/** Summary overview has no citations; do not invent an image source for it. */
export function speechSourceIds(
  document: Document,
  mode: "original" | "summary",
  index: number,
): string[] {
  if (mode === "original") {
    const block = document.blocks[index];
    return block ? [block.id] : [];
  }
  if (!document.ai || document.ai.version !== document.version || index < 1)
    return [];
  const ids = document.ai.summary?.points[index - 1]?.sourceBlockIds ?? [];
  return ids.filter((id) => document.blocks.some((block) => block.id === id));
}

/** Crop is expressed in page coordinates; the image itself stays unchanged. */
export function sourceViewport(block?: Pick<Block, "bbox">): SourceBox {
  const box = block?.bbox;
  if (!validSourceBox(box)) return { x: 0, y: 0, width: 1, height: 1 };
  const x = Math.max(0, box.x - 0.025);
  const y = Math.max(0, box.y - 0.025);
  return {
    x,
    y,
    width: Math.min(1, box.x + box.width + 0.025) - x,
    height: Math.min(1, box.y + box.height + 0.025) - y,
  };
}
