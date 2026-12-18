import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { Button, Dialog, Portal, Text, TextInput } from "react-native-paper";
import type { Block, Document, Page } from "../domain/model";
import { resolveBlockSource } from "../domain/ocr";
import { SourceImage } from "./source-image";
import { Notice } from "./components";

type Props = {
  document: Document;
  blockId: string | null;
  editable: boolean;
  onDismiss: () => void;
  onSelect: (id: string) => void;
  onListen: (id: string) => void;
  onSave: (id: string, text: string, expectedText: string) => Promise<void>;
};

export function SourceReview(props: Props) {
  const source = props.blockId
    ? resolveBlockSource(props.document, props.blockId)
    : undefined;
  if (!source) return null;
  return (
    <ReviewDialog
      key={source.block.id}
      {...props}
      block={source.block}
      page={source.page}
    />
  );
}

function ReviewDialog({
  document,
  block,
  page,
  editable,
  onDismiss,
  onSelect,
  onSave,
  onListen,
}: Props & { block: Block; page?: Page }) {
  const { height } = useWindowDimensions();
  const [text, setText] = useState(block.text);
  const [expectedText, setExpectedText] = useState(block.text);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dirty = text !== expectedText;
  const next = document.blocks.find(
    (item) =>
      item.id !== block.id && !item.reviewedAt && document.pages[item.page - 1],
  );

  return (
    <Portal>
      <Dialog
        visible
        onDismiss={() => {
          if (!saving && !dirty) onDismiss();
        }}
        style={{ maxHeight: height * 0.9 }}
      >
        <Dialog.Title>Đối chiếu nguồn · Trang {block.page}</Dialog.Title>
        <Dialog.ScrollArea
          style={{ maxHeight: height * 0.6, paddingHorizontal: 16 }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 14, paddingVertical: 12 }}
          >
            {page ? (
              <SourceImage
                page={page}
                pageNumber={block.page}
                blocks={document.blocks.filter(
                  (item) => item.page === block.page,
                )}
                selectedIds={[block.id]}
                onSelect={dirty || saving ? undefined : onSelect}
                focus
              />
            ) : (
              <Text>Tài liệu văn bản không có ảnh gốc để đối chiếu.</Text>
            )}
            <Text variant="labelLarge">
              {block.reviewedAt
                ? "Đã kiểm tra thủ công"
                : "Chưa kiểm tra thủ công"}
            </Text>
            <Text variant="bodySmall">
              Trạng thái kiểm tra do bạn xác nhận, không phải đánh giá độ đúng
              của mô hình.
            </Text>
            {editable ? (
              <TextInput
                label="Văn bản dùng để học"
                accessibilityLabel="Hiệu đính văn bản theo ảnh gốc"
                multiline
                mode="outlined"
                value={text}
                onChangeText={setText}
                editable={!saving}
              />
            ) : (
              <Text selectable>{block.text}</Text>
            )}
            {block.original !== block.text && (
              <View style={{ gap: 4 }}>
                <Text variant="labelLarge">Kết quả OCR ban đầu</Text>
                <Text selectable>{block.original}</Text>
              </View>
            )}
            {dirty && (
              <Text>
                Lưu thay đổi trước khi chuyển đoạn. Bạn có thể hủy sửa để trở về
                bản đã lưu.
              </Text>
            )}
            {!!error && <Notice error text={error} />}
            {editable && (
              <Button
                mode="contained"
                icon="check"
                loading={saving}
                disabled={saving || !text.trim()}
                onPress={async () => {
                  setSaving(true);
                  setError("");
                  try {
                    await onSave(block.id, text, expectedText);
                    setExpectedText(text);
                  } catch (e) {
                    setError(
                      e instanceof Error
                        ? e.message
                        : "Chưa lưu được thay đổi.",
                    );
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                {dirty ? "Lưu và xác nhận đã kiểm tra" : "Xác nhận đã kiểm tra"}
              </Button>
            )}
            {dirty && (
              <Button
                disabled={saving}
                onPress={() => {
                  setText(block.text);
                  setExpectedText(block.text);
                  setError("");
                }}
              >
                Hủy sửa
              </Button>
            )}
            <Button
              icon="volume-high"
              disabled={dirty || saving}
              onPress={() => onListen(block.id)}
            >
              Nghe đoạn này
            </Button>
            {editable && next && (
              <Button
                disabled={dirty || saving}
                onPress={() => onSelect(next.id)}
              >
                Đoạn chưa kiểm tra tiếp theo
              </Button>
            )}
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button disabled={saving || dirty} onPress={onDismiss}>
            Đóng
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
