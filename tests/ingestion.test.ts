import { beforeEach, expect, jest, test } from "@jest/globals";
import type { Document } from "../src/domain/model";
import { recognizeDocument } from "../src/data/ingestion";
import { ocr } from "../src/data/native";
import { repository } from "../src/data/repository";

jest.mock("expo-file-system", () => ({
  File: jest.fn(),
  Directory: jest.fn(),
  Paths: {},
}));
jest.mock("expo-image-manipulator", () => ({
  manipulateAsync: jest.fn(),
  SaveFormat: { JPEG: "jpeg" },
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "new-block" }));
jest.mock("../src/data/native", () => ({
  ocr: { recognizePage: jest.fn() },
  pdf: {},
}));
jest.mock("../src/data/repository", () => ({
  repository: { save: jest.fn() },
  createDocument: jest.fn(),
}));

const document: Document = {
  id: "d",
  ownerId: "local",
  title: "Bài học",
  kind: "image",
  pages: [{ id: "p", uri: "file:///page.jpg", status: "pending" }],
  blocks: [],
  version: 1,
  serverVersion: 0,
  favorite: false,
  deleted: false,
  createdAt: "",
  updatedAt: "",
  status: "processing",
  progress: { mode: "original", index: 0 },
};
const recognize = jest.mocked(ocr.recognizePage!);
beforeEach(() => {
  jest.clearAllMocks();
  recognize.mockResolvedValue({
    engine: "test-native",
    imageWidth: 1000,
    imageHeight: 1400,
    blocks: [
      { text: "Khóa chính", bbox: { x: 0.1, y: 0.2, width: 0.7, height: 0.1 } },
    ],
  });
});

test("persists page dimensions and raw OCR regions through the real ingestion workflow", async () => {
  const result = await recognizeDocument(
    document,
    new AbortController().signal,
    jest.fn(),
  );
  expect(result.pages[0]).toMatchObject({
    status: "done",
    imageWidth: 1000,
    imageHeight: 1400,
    ocrEngine: "test-native",
  });
  expect(result.blocks[0]).toMatchObject({
    original: "Khóa chính",
    text: "Khóa chính",
    page: 1,
    bbox: { x: 0.1, y: 0.2, width: 0.7, height: 0.1 },
  });
  expect(repository.save).toHaveBeenLastCalledWith(result);
  expect(document.blocks).toEqual([]);
  expect(document.pages[0].status).toBe("pending");
});

test("replacing source IDs invalidates AI even when re-recognized text is identical", async () => {
  const result = await recognizeDocument(
    {
      ...document,
      blocks: [
        {
          id: "old-block",
          page: 1,
          original: "Khóa chính",
          text: "Khóa chính",
        },
      ],
      ai: { version: 1, explanations: {} },
    },
    new AbortController().signal,
    jest.fn(),
  );
  expect(result.version).toBe(2);
  expect(result.ai?.version).toBe(1);
});

test("cancelled OCR does not apply a late response or mark the page done", async () => {
  const controller = new AbortController();
  recognize.mockImplementation(async () => {
    controller.abort();
    return { engine: "test", blocks: [{ text: "late" }] };
  });
  const result = await recognizeDocument(
    document,
    controller.signal,
    jest.fn(),
  );
  expect(result.blocks).toEqual([]);
  expect(result.pages[0].status).toBe("pending");
});

test("a failed page remains retryable and already completed sources retain IDs", async () => {
  recognize.mockRejectedValue(new Error("Không nhận diện được"));
  const existing = {
    id: "existing",
    page: 1,
    original: "Đã đọc",
    text: "Đã đọc",
  };
  const result = await recognizeDocument(
    {
      ...document,
      blocks: [existing],
      pages: [
        { ...document.pages[0], status: "done" },
        { id: "p2", uri: "file:///two.jpg", status: "pending" },
      ],
    },
    new AbortController().signal,
    jest.fn(),
  );
  expect(recognize).toHaveBeenCalledTimes(1);
  expect(result.blocks).toEqual([existing]);
  expect(result.pages[1]).toMatchObject({
    status: "error",
    error: "Không nhận diện được",
  });
});
