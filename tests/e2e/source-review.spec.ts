import { expect, test } from "@playwright/test";

// Synthetic UI fixture only. It does not measure OCR accuracy or run a model.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="850">
<rect width="600" height="850" fill="white"/>
<text x="60" y="85" font-family="sans-serif" font-size="26">GIÁO TRÌNH CƠ SỞ DỮ LIỆU</text>
<text x="60" y="210" font-family="sans-serif" font-size="20">Khóa chính xác định duy nhất mỗi bản ghi.</text>
<text x="60" y="380" font-family="sans-serif" font-size="20">Khóa ngoại liên kết dữ liệu giữa các bảng.</text>
</svg>`;

test("source citation → image region → correction → stale AI → persisted review", async ({
  page,
}) => {
  await page.addInitScript(
    ({ image }) => {
      // This is isolated browser storage; no user workspace data is changed.
      if (localStorage.getItem("qa-source-seeded")) return;
      const now = new Date().toISOString();
      localStorage.setItem(
        "learnaccess.preview.documents.v1",
        JSON.stringify([
          {
            id: "qa-source",
            ownerId: "local",
            title: "Thử nghiệm đối chiếu nguồn",
            kind: "image",
            pages: [
              {
                id: "p1",
                uri: image,
                status: "done",
                imageWidth: 600,
                imageHeight: 850,
                ocrEngine: "synthetic-ui-fixture",
              },
            ],
            blocks: [
              {
                id: "b1",
                page: 1,
                original: "Khóa chính xác định duy nhất mỗi bản ghi.",
                text: "Khóa chính xác định duy nhất mỗi bản ghi.",
                bbox: { x: 0.08, y: 0.22, width: 0.84, height: 0.04 },
              },
              {
                id: "b2",
                page: 1,
                original: "Khóa ngoai liên kết dữ liệu giữa các bảng.",
                text: "Khóa ngoai liên kết dữ liệu giữa các bảng.",
                bbox: { x: 0.08, y: 0.42, width: 0.84, height: 0.04 },
              },
            ],
            version: 1,
            serverVersion: 0,
            favorite: false,
            deleted: false,
            createdAt: now,
            updatedAt: now,
            status: "review",
            progress: { mode: "original", index: 0 },
            ai: {
              version: 1,
              explanations: {},
              summary: {
                overview: "Hai loại khóa trong cơ sở dữ liệu.",
                points: [
                  {
                    text: "Khóa ngoại kết nối các bảng.",
                    sourceBlockIds: ["b2"],
                  },
                ],
                terms: [],
              },
            },
          },
        ]),
      );
      localStorage.setItem("qa-source-seeded", "yes");
    },
    { image: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` },
  );

  await page.goto("/document/qa-source");
  await expect(page.getByText("Kiểm chứng trước khi học")).toBeVisible();
  await page.getByRole("button", { name: "Tóm tắt", exact: true }).click();
  await page
    .getByRole("button", { name: "Đối chiếu nguồn", exact: true })
    .click();
  await expect(page.getByText("Đối chiếu nguồn · Trang 1")).toBeVisible();
  await expect(page.getByTestId("source-region-b2")).toBeVisible();
  await page.screenshot({
    path: "test-results/source-review/mobile-source.png",
  });
  const editor = page.getByRole("textbox", {
    name: "Hiệu đính văn bản theo ảnh gốc",
  });
  await editor.fill("Khóa ngoại liên kết dữ liệu giữa các bảng.");
  await expect(
    page.getByRole("button", { name: "Đóng", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Lưu và xác nhận đã kiểm tra", exact: true })
    .click();
  await expect(
    page.getByText("Đã kiểm tra thủ công", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Đóng", exact: true }).click();
  await expect(page.getByText(/Văn bản nguồn đã thay đổi/)).toBeVisible();

  const saved = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("learnaccess.preview.documents.v1")!)[0],
  );
  expect(saved.version).toBe(2);
  expect(saved.ai.version).toBe(1);
  expect(saved.blocks[1].original).toContain("ngoai");
  expect(saved.blocks[1].text).toContain("ngoại");
  expect(saved.blocks[1].reviewedAt).toBeTruthy();
  expect(saved.blocks[1].bbox.y).toBe(0.42);

  await page.reload();
  await expect(
    page.getByText("Đã đối chiếu 1/2 đoạn với ảnh gốc."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Nghe", exact: true }).click();
  await expect(
    page.getByText("Nguồn đoạn đang chọn", { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("source-region-b1")).toBeVisible();
});
