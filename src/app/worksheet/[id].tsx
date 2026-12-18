import { useEffect, useRef, useState } from "react";
import { Image, Platform, Pressable, View } from "react-native";
import {
  Button,
  Chip,
  Dialog,
  Portal,
  Text,
  TextInput,
  useTheme,
} from "react-native-paper";
import { useLocalSearchParams } from "expo-router";
import * as Crypto from "expo-crypto";
import { File } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as Speech from "expo-speech";
import { preference } from "../../data/repository";
import type { Document, Page } from "../../domain/model";
import {
  answerFontSize,
  MAX_ANSWER_LENGTH,
  worksheetAnswers,
  worksheetDraftKey,
  worksheetPrintHtml,
  type WorksheetAnswer,
} from "../../domain/worksheet";
import {
  ActionButton,
  Heading,
  Loading,
  Notice,
  Panel,
  Screen,
} from "../../ui/components";
import { useAuth, useDocument } from "../../ui/provider";

export default function Worksheet() {
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const { ownerId } = useAuth();
  const { data: document, isLoading, isError } = useDocument(id);
  const [pageId, setPageId] = useState<string>();
  const page =
    document?.pages.find((item) => item.id === pageId) ??
    document?.pages.find((item) => item.uri);

  return (
    <Screen>
      <Heading title="Điền phiếu giấy" subtitle={document?.title} back />
      {isLoading && <Loading />}
      {isError && <Notice text="Không mở được tài liệu." />}
      {!isLoading && !isError && (!document || !page) && (
        <Notice text="Hãy mở tài liệu có ảnh trang gốc để điền phiếu." />
      )}
      {document && document.pages.length > 1 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {document.pages.map((item, index) => (
            <Chip
              key={item.id}
              selected={item.id === page?.id}
              disabled={!item.uri}
              onPress={() => setPageId(item.id)}
            >
              Trang {index + 1}
            </Chip>
          ))}
        </View>
      )}
      {document && page?.uri && (
        <WorksheetPage
          key={JSON.stringify([ownerId, document.id, page.id, page.uri])}
          draftKey={worksheetDraftKey(ownerId, document.id, page.id)}
          document={document}
          page={page}
        />
      )}
    </Screen>
  );
}

function WorksheetPage({
  document,
  page,
  draftKey,
}: {
  document: Document;
  page: Page;
  draftKey: string;
}) {
  const [answers, setAnswers] = useState<WorksheetAnswer[]>(() => {
    try {
      return worksheetAnswers.parse(
        JSON.parse(preference.get(draftKey) ?? "[]"),
      );
    } catch {
      return [];
    }
  });
  const theme = useTheme();
  const [showReading, setShowReading] = useState(false);
  const [editing, setEditing] = useState<WorksheetAnswer | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [aspectRatio, setAspectRatio] = useState<number>();
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const exportInProgress = useRef(false);
  const blocks = document.blocks.filter(
    (block) => block.page === document.pages.indexOf(page) + 1,
  );

  useEffect(
    () => () => {
      void Speech.stop();
    },
    [],
  );

  useEffect(() => {
    let active = true;
    Image.getSize(
      page.uri,
      (width, height) => {
        if (active && width > 0 && height > 0) setAspectRatio(width / height);
      },
      () => {
        if (active) setError("Không tải được ảnh gốc của trang này.");
      },
    );
    return () => {
      active = false;
    };
  }, [page.uri]);

  function save(next: WorksheetAnswer[]) {
    try {
      preference.set(draftKey, JSON.stringify(next));
      setAnswers(next);
      setEditing(null);
      setError("");
    } catch {
      setError("Không lưu được bản nháp. Hãy thử lưu lại.");
    }
  }

  async function exportPage() {
    if (!aspectRatio || !answers.length || exportInProgress.current) return;
    exportInProgress.current = true;
    setExporting(true);
    setError("");
    try {
      if (!(await Sharing.isAvailableAsync())) {
        setError("Thiết bị chưa hỗ trợ chia sẻ PDF.");
        return;
      }
      const jpegBase64 = await new File(page.uri).base64();
      const html = worksheetPrintHtml(jpegBase64, aspectRatio, answers);
      const { uri, numberOfPages } = await Print.printToFileAsync({
        html,
        margins: { top: 0, right: 0, bottom: 0, left: 0 },
      });
      if (numberOfPages !== 1)
        throw new Error("Unexpected worksheet page count");
      await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        UTI: "com.adobe.pdf",
      });
    } catch {
      setError("Không xuất được PDF. Hãy kiểm tra ảnh gốc và thử lại.");
    } finally {
      exportInProgress.current = false;
      setExporting(false);
    }
  }

  return (
    <>
      <Text
        variant="bodyMedium"
        style={{ color: theme.colors.onSurfaceVariant }}
      >
        Chạm vào đầu dòng hoặc ô trống trên ảnh để thêm câu trả lời.
      </Text>
      {blocks.length > 0 && (
        <ActionButton
          mode="outlined"
          icon="volume-high"
          accessibilityState={{ expanded: showReading }}
          onPress={() => {
            if (showReading) void Speech.stop();
            setShowReading(!showReading);
          }}
        >
          {showReading ? "Ẩn phần nghe" : "Nghe nội dung phiếu"}
        </ActionButton>
      )}
      {showReading && blocks.length > 0 && (
        <Panel>
          <Text variant="titleMedium">Nghe chữ nhận diện trên trang này</Text>
          {blocks.map((block, index) => (
            <View key={block.id}>
              <Text variant="bodyMedium">{block.text}</Text>
              <ActionButton
                icon="volume-high"
                onPress={async () => {
                  try {
                    await Speech.stop();
                    Speech.speak(block.text, {
                      language: "vi-VN",
                      onError: () =>
                        setError("Không đọc được đoạn này trên thiết bị."),
                    });
                  } catch {
                    setError("Không đọc được đoạn này trên thiết bị.");
                  }
                }}
              >
                Nghe đoạn {index + 1}
              </ActionButton>
            </View>
          ))}
          <ActionButton
            icon="stop"
            onPress={() => {
              void Speech.stop();
            }}
          >
            Dừng nghe
          </ActionButton>
        </Panel>
      )}
      {error && <Notice text={error} />}
      <View
        style={{
          borderRadius: 12,
          borderWidth: 1,
          borderColor: theme.colors.outline,
          overflow: "hidden",
        }}
      >
        <View
          onLayout={({ nativeEvent: { layout } }) =>
            setSize({ width: layout.width, height: layout.height })
          }
          style={{
            width: "100%",
            aspectRatio: aspectRatio ?? 0.75,
            overflow: "hidden",
            backgroundColor: "#fff",
          }}
        >
          <Image
            source={{ uri: page.uri }}
            resizeMode="contain"
            style={{ width: "100%", height: "100%" }}
            accessibilityLabel="Ảnh gốc của phiếu"
          />
          <View pointerEvents="none" style={{ position: "absolute", inset: 0 }}>
            {answers.map(({ id, x, y, text }) => (
              <Text
                key={id}
                allowFontScaling={false}
                style={{
                  position: "absolute",
                  left: x * size.width,
                  right: 0,
                  top: y * size.height,
                  fontSize: answerFontSize(size.width),
                  lineHeight: answerFontSize(size.width) * 1.2,
                  color: "#143b79",
                  fontWeight: "bold",
                }}
              >
                {text}
              </Text>
            ))}
          </View>
          {!!aspectRatio && size.width > 0 && size.height > 0 && (
            <Pressable
              disabled={exporting}
              style={{ position: "absolute", inset: 0 }}
              accessibilityRole="button"
              accessibilityLabel="Chọn vị trí điền trên ảnh"
              onPress={({ nativeEvent }) => {
                // React Native Web sends a DOM click rather than a native touch event.
                const click = nativeEvent as typeof nativeEvent & {
                  offsetX?: number;
                  offsetY?: number;
                  detail?: number;
                };
                const keyboard = Platform.OS === "web" && click.detail === 0;
                const x = keyboard
                  ? 0.1
                  : (click.locationX ?? click.offsetX ?? 0) / size.width;
                const y = keyboard
                  ? 0.1
                  : (click.locationY ?? click.offsetY ?? 0) / size.height;
                const bottom = Math.max(
                  0,
                  1 - (answerFontSize(size.width) * 1.2) / size.height,
                );
                setError("");
                setEditing({
                  id: Crypto.randomUUID(),
                  x: Math.min(0.95, Math.max(0, x)),
                  y: Math.min(bottom, Math.max(0, y)),
                  text: "",
                });
              }}
            />
          )}
        </View>
      </View>
      <ActionButton
        mode="contained"
        icon="file-pdf-box"
        onPress={exportPage}
        disabled={
          !answers.length || !aspectRatio || exporting || Platform.OS === "web"
        }
        loading={exporting}
      >
        Xuất PDF trang này
      </ActionButton>
      {Platform.OS === "web" && (
        <Notice text="Mở LearnAccess trên điện thoại để xuất PDF phiếu đã điền." />
      )}
      {answers.length > 0 && (
        <Panel>
          <Text variant="titleMedium">Câu trả lời đã lưu trên thiết bị</Text>
          {answers.map((answer) => (
            <ActionButton
              key={answer.id}
              icon="pencil-outline"
              disabled={exporting}
              onPress={() => {
                setError("");
                setEditing(answer);
              }}
            >
              {answer.text}
            </ActionButton>
          ))}
        </Panel>
      )}
      <Portal>
        <Dialog visible={!!editing} onDismiss={() => setEditing(null)}>
          <Dialog.Title>Điền câu trả lời</Dialog.Title>
          <Dialog.Content>
            <TextInput
              autoFocus
              label="Câu trả lời ngắn"
              mode="outlined"
              value={editing?.text ?? ""}
              maxLength={MAX_ANSWER_LENGTH}
              onChangeText={(value) =>
                setEditing((current) => current && { ...current, text: value })
              }
            />
            {error && <Notice text={error} />}
          </Dialog.Content>
          <Dialog.Actions>
            {answers.some(({ id }) => id === editing?.id) && (
              <Button
                onPress={() =>
                  save(answers.filter(({ id }) => id !== editing?.id))
                }
              >
                Xóa
              </Button>
            )}
            <Button onPress={() => setEditing(null)}>Hủy</Button>
            <Button
              disabled={!editing?.text.trim()}
              onPress={() => {
                if (!editing?.text.trim()) return;
                const answer = { ...editing, text: editing.text.trim() };
                save(
                  answers.some(({ id }) => id === answer.id)
                    ? answers.map((item) =>
                        item.id === answer.id ? answer : item,
                      )
                    : [...answers, answer],
                );
              }}
            >
              Lưu
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}
