import { expect, jest, test } from "@jest/globals";
import {
  render,
  screen,
  fireEvent,
  userEvent,
} from "@testing-library/react-native";
import { SourceImage } from "../src/ui/source-image";
import type { Block, Page } from "../src/domain/model";

const page: Page = {
  id: "p",
  uri: "file:///page.jpg",
  status: "done",
  imageWidth: 1000,
  imageHeight: 1500,
};
const blocks: Block[] = [
  {
    id: "b",
    page: 1,
    text: "Cơ sở dữ liệu",
    original: "Cơ sở dữ liệu",
    bbox: { x: 0.1, y: 0.2, width: 0.6, height: 0.1 },
  },
];

test("draws normalized regions at display size and selects the real block", async () => {
  const select = jest.fn();
  await render(
    <SourceImage
      page={page}
      pageNumber={1}
      blocks={blocks}
      selectedIds={["b"]}
      onSelect={select}
    />,
  );
  await fireEvent(screen.getByLabelText("Ảnh gốc trang 1"), "load", {
    nativeEvent: {},
  });
  await fireEvent(screen.getByTestId("source-image-viewport"), "layout", {
    nativeEvent: { layout: { width: 300 } },
  });
  const region = screen.getByRole("button", {
    name: "Đối chiếu trang 1: Cơ sở dữ liệu",
  });
  expect(region).toHaveStyle({ left: 30, top: 90, width: 180, height: 45 });
  expect(
    screen.getByRole("button", {
      name: "Đối chiếu trang 1: Cơ sở dữ liệu",
      selected: true,
    }),
  ).toBeOnTheScreen();
  await userEvent.setup().press(region);
  expect(select).toHaveBeenCalledWith("b");
});

test("legacy OCR displays the original image without fabricated regions", async () => {
  await render(
    <SourceImage
      page={page}
      pageNumber={1}
      blocks={[{ ...blocks[0], bbox: undefined }]}
    />,
  );
  expect(screen.getByText(/không có tọa độ vùng chữ/)).toBeOnTheScreen();
  expect(screen.queryByTestId("source-region-b")).toBeNull();
});

test("missing synced images explain why comparison is unavailable", async () => {
  await render(
    <SourceImage page={{ ...page, uri: "" }} pageNumber={1} blocks={blocks} />,
  );
  expect(screen.getByText(/Ảnh gốc chưa có trên thiết bị/)).toBeOnTheScreen();
});
