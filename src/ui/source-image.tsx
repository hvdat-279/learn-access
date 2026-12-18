import { useState } from "react";
import { Image, Pressable, View } from "react-native";
import { Button, Text, useTheme } from "react-native-paper";
import type { Block, Page } from "../domain/model";
import { sourceViewport, validSourceBox } from "../domain/ocr";

type Props = {
  page: Page;
  pageNumber: number;
  blocks: Block[];
  selectedIds?: string[];
  onSelect?: (id: string) => void;
  focus?: boolean;
};

/** Key by URI so a replaced/downloaded image resets loading and error state. */
export function SourceImage(props: Props) {
  if (!props.page.uri) {
    return (
      <Text>
        Ảnh gốc chưa có trên thiết bị. Hãy đồng bộ tài liệu để đối chiếu.
      </Text>
    );
  }
  return <LoadedSourceImage key={props.page.uri} {...props} />;
}

function LoadedSourceImage({
  page,
  pageNumber,
  blocks,
  selectedIds = [],
  onSelect,
  focus = false,
}: Props) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [size, setSize] = useState({
    width: page.imageWidth ?? 0,
    height: page.imageHeight ?? 0,
  });
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(focus);
  const selected = blocks.find((block) => selectedIds.includes(block.id));
  const crop = sourceViewport(zoom ? selected : undefined);
  const hasSize = size.width > 0 && size.height > 0;
  const scale = hasSize && width > 0 ? width / (size.width * crop.width) : 0;
  const imageHeight = size.height * scale;
  const displayHeight = hasSize && width > 0 ? imageHeight * crop.height : 240;
  const regions = blocks.filter((block) => validSourceBox(block.bbox));

  if (failed)
    return (
      <Text accessibilityRole="alert">
        Không mở được ảnh gốc trên thiết bị này. Văn bản vẫn được giữ lại.
      </Text>
    );

  return (
    <View style={{ gap: 8 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
        }}
      >
        <Text variant="labelLarge">Bản gốc · Trang {pageNumber}</Text>
        {validSourceBox(selected?.bbox) && (
          <Button
            compact
            icon={zoom ? "fit-to-screen" : "magnify-plus-outline"}
            onPress={() => setZoom(!zoom)}
          >
            {zoom ? "Toàn trang" : "Phóng vùng chọn"}
          </Button>
        )}
      </View>
      <View
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={{
          width: "100%",
          height: displayHeight,
          overflow: "hidden",
          borderRadius: 10,
          backgroundColor: "#fff",
        }}
        testID="source-image-viewport"
      >
        <Image
          source={{ uri: page.uri }}
          accessibilityLabel={`Ảnh gốc trang ${pageNumber}`}
          resizeMode="stretch"
          onLoad={(event) => {
            // React Native Web forwards an image event without native source dimensions.
            const dimensions = event.nativeEvent?.source;
            if (dimensions?.width > 0 && dimensions?.height > 0) {
              setSize({ width: dimensions.width, height: dimensions.height });
            } else if (!hasSize) {
              Image.getSize(
                page.uri,
                (w, h) => {
                  if (w > 0 && h > 0) setSize({ width: w, height: h });
                },
                () => setFailed(true),
              );
            }
          }}
          onError={() => setFailed(true)}
          style={
            hasSize && width > 0
              ? {
                  position: "absolute",
                  width: size.width * scale,
                  height: imageHeight,
                  left: -crop.x * size.width * scale,
                  top: -crop.y * imageHeight,
                }
              : { width: "100%", height: 240 }
          }
        />
        {hasSize &&
          width > 0 &&
          regions.map((block) => {
            const box = block.bbox!;
            if (
              box.x + box.width <= crop.x ||
              box.x >= crop.x + crop.width ||
              box.y + box.height <= crop.y ||
              box.y >= crop.y + crop.height
            )
              return null;
            const active = selectedIds.includes(block.id);
            return (
              <Pressable
                key={block.id}
                testID={`source-region-${block.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Đối chiếu trang ${pageNumber}: ${block.text.slice(0, 100)}`}
                accessibilityState={{ selected: active }}
                onPress={() => onSelect?.(block.id)}
                disabled={!onSelect}
                style={{
                  position: "absolute",
                  left: (box.x - crop.x) * size.width * scale,
                  top: (box.y - crop.y) * imageHeight,
                  width: box.width * size.width * scale,
                  height: box.height * imageHeight,
                  borderWidth: active ? 2 : 1,
                  borderColor: active ? "#047857" : "#64748b",
                  backgroundColor: active
                    ? "rgba(16,185,129,0.20)"
                    : "transparent",
                }}
              />
            );
          })}
      </View>
      {!regions.length ? (
        <Text
          variant="bodySmall"
          style={{ color: theme.colors.onSurfaceVariant }}
        >
          Bản nhận diện này không có tọa độ vùng chữ. Bạn vẫn có thể đối chiếu
          toàn trang.
        </Text>
      ) : (
        <Text
          variant="bodySmall"
          style={{ color: theme.colors.onSurfaceVariant }}
        >
          Chạm khung chữ để đối chiếu. Khung xanh là đoạn đang chọn.
        </Text>
      )}
    </View>
  );
}
