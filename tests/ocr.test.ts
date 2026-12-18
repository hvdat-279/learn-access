import { describe, expect, test } from "@jest/globals";
import {
  editBlock,
  reviewBlock,
  setBlockHighlight,
  setBlockNote,
  speechSegments,
  type Document,
} from "../src/domain/model";
import {
  normalizeOcrPage,
  resolveBlockSource,
  sourceViewport,
  speechSourceIds,
  validSourceBox,
} from "../src/domain/ocr";

const box = { x: 0.1, y: 0.2, width: 0.7, height: 0.15 };
const doc: Document = {
  id: "d",
  ownerId: "local",
  title: "Giáo trình",
  kind: "image",
  pages: [
    { id: "p1", uri: "file:///one.jpg", status: "done" },
    { id: "p2", uri: "", status: "done" },
  ],
  blocks: [
    {
      id: "b1",
      page: 1,
      text: "Khóa chính",
      original: "Khóa chính",
      bbox: box,
    },
    { id: "b2", page: 2, text: "Khóa ngoại", original: "Khóa ngoại" },
  ],
  version: 1,
  serverVersion: 0,
  favorite: false,
  deleted: false,
  createdAt: "",
  updatedAt: "",
  status: "review",
  progress: { mode: "original", index: 0 },
  ai: {
    version: 1,
    explanations: {},
    summary: {
      overview: "Tổng quan",
      points: [{ text: "Các khóa", sourceBlockIds: ["b1", "b2"] }],
      terms: [],
    },
  },
};

describe("OCR source geometry", () => {
  test.each([
    { ...box, x: -0.1 },
    { ...box, width: 0 },
    { ...box, height: NaN },
    { ...box, x: 0.9 },
    { ...box, y: Infinity },
    { ...box, width: "0.1" },
    null,
  ])("rejects invalid bounds %p", (value) =>
    expect(validSourceBox(value)).toBe(false),
  );

  test("normalizes real regions but does not invent metadata for text-only fallback", () => {
    const page = normalizeOcrPage({
      engine: "native",
      imageWidth: 1000,
      imageHeight: 1500,
      blocks: [
        { text: "  chữ  ", bbox: box, confidence: 0.4 },
        { text: " " },
        { text: "vùng lỗi", bbox: { ...box, x: 2 }, confidence: -1 },
      ],
    });
    expect(page.blocks).toEqual([
      { text: "chữ", bbox: box, confidence: 0.4 },
      { text: "vùng lỗi" },
    ]);
    expect(
      normalizeOcrPage({
        engine: "cloud",
        blocks: [{ text: "abc", bbox: box }],
      }).blocks,
    ).toEqual([{ text: "abc" }]);
  });

  test("focus viewport contains the entire region and stays within the image", () => {
    const edge = { x: 0.8, y: 0.9, width: 0.2, height: 0.1 };
    const crop = sourceViewport({ bbox: edge });
    expect(crop.x).toBeLessThanOrEqual(edge.x);
    expect(crop.y).toBeLessThanOrEqual(edge.y);
    expect(crop.x + crop.width).toBe(1);
    expect(crop.y + crop.height).toBe(1);
    expect(sourceViewport()).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });
});

test("citations resolve across pages, including missing local image and text documents", () => {
  expect(resolveBlockSource(doc, "b2")?.page?.id).toBe("p2");
  expect(resolveBlockSource(doc, "missing")).toBeUndefined();
  expect(resolveBlockSource({ ...doc, pages: [] }, "b1")?.block.id).toBe("b1");
  expect(resolveBlockSource({ ...doc, pages: [] }, "b1")?.page).toBeUndefined();
});

test("speech maps original blocks and all cited sources without inventing overview citations", () => {
  expect(speechSourceIds(doc, "original", 1)).toEqual(["b2"]);
  expect(speechSourceIds(doc, "summary", 0)).toEqual([]);
  expect(speechSourceIds(doc, "summary", 1)).toEqual(["b1", "b2"]);
  expect(speechSourceIds(doc, "original", 100)).toEqual([]);
});

test("review preserves source IDs, image coordinates, raw OCR and valid AI", () => {
  const reviewed = reviewBlock(doc, "b1");
  expect(reviewed.version).toBe(doc.version);
  expect(reviewed.ai).toBe(doc.ai);
  expect(reviewed.blocks[0]).toMatchObject({
    bbox: box,
    original: "Khóa chính",
    reviewedAt: expect.any(String),
  });
  expect(doc.blocks[0].reviewedAt).toBeUndefined();
  expect(() => reviewBlock(doc, "missing")).toThrow();
});

test("text changes revoke review and invalidate AI while preserving image provenance after JSON round-trip", () => {
  const edited = editBlock(reviewBlock(doc, "b1"), "b1", "Khóa chính mới");
  const restored: Document = JSON.parse(JSON.stringify(edited));
  expect(restored.blocks[0]).toMatchObject({
    id: "b1",
    bbox: box,
    original: "Khóa chính",
  });
  expect(restored.blocks[0].reviewedAt).toBeUndefined();
  expect(speechSegments(restored, "summary")).toEqual([]);
  expect(speechSourceIds(restored, "summary", 1)).toEqual([]);
});

test("personal notes and highlights do not invalidate the source text", () => {
  const annotated = setBlockNote(
    setBlockHighlight(doc, "b1", "yellow"),
    "b1",
    "Ôn thi",
  );
  expect(annotated.version).toBe(doc.version);
  expect(speechSegments(annotated, "summary")).toHaveLength(2);
});
