import { View, Pressable } from "react-native";
import { Button, Text, Icon, useTheme } from "react-native-paper";
import { router } from "expo-router";
import {
  Screen,
  Panel,
  DocumentCard,
  Empty,
  Loading,
  Notice,
  GuestBanner,
  ActionButton,
  styles,
} from "../../ui/components";
import { useAuth, useDocuments } from "../../ui/provider";
import { useSettings } from "../../ui/store";

function StatCard({
  value,
  label,
  icon,
  iconColor,
  iconBg,
  onPress,
}: {
  value: number;
  label: string;
  icon: string;
  iconColor: string;
  iconBg: string;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${value} ${label}`}
      style={({ pressed }) => [
        !t.dark && styles.cardShadow,
        {
          flex: 1,
          minWidth: 88,
          backgroundColor: t.colors.surface,
          borderRadius: 16,
          padding: 12,
          gap: 8,
          borderWidth: 1,
          borderColor: t.colors.outlineVariant,
          opacity: pressed ? 0.78 : 1,
        },
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 9,
            backgroundColor: iconBg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon source={icon} size={17} color={iconColor} />
        </View>
        <Text
          variant="titleLarge"
          style={{ fontWeight: "800", color: t.colors.onSurface }}
        >
          {value}
        </Text>
      </View>
      <Text
        variant="labelMedium"
        style={{ color: t.colors.onSurfaceVariant, fontWeight: "600" }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function StepRow({
  step,
  icon,
  title,
  desc,
}: {
  step: string;
  icon: string;
  title: string;
  desc: string;
}) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          backgroundColor: t.colors.primaryContainer,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon source={icon} size={18} color={t.colors.onPrimaryContainer} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="titleSmall" style={{ fontWeight: "700" }}>
          {step}. {title}
        </Text>
        <Text
          variant="bodySmall"
          style={{ color: t.colors.onSurfaceVariant, lineHeight: 18 }}
        >
          {desc}
        </Text>
      </View>
    </View>
  );
}

export default function Home() {
  const { data: documents = [], isLoading, error } = useDocuments();
  const { email, ownerId } = useAuth();
  const t = useTheme();
  const settings = useSettings();

  const firstName = email ? email.split("@")[0] : "bạn";
  const summarizedCount = documents.filter((d) => Boolean(d.ai?.summary)).length;
  const quizCount = documents.filter((d) => Boolean(d.ai?.quiz?.length)).length;

  return (
    <Screen tab>
      {/* ── Topbar ── */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            variant="labelMedium"
            style={{
              color: t.colors.primary,
              letterSpacing: 1.6,
              fontWeight: "700",
            }}
          >
            LEARNACCESS
          </Text>
          <Text
            variant="headlineSmall"
            style={{ fontWeight: "800", letterSpacing: -0.4 }}
            numberOfLines={1}
          >
            Chào, {firstName}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push("/profile")}
          accessibilityRole="button"
          accessibilityLabel="Mở hồ sơ học tập"
          style={({ pressed }) => [
            !t.dark && styles.cardShadow,
            {
              backgroundColor: t.colors.surface,
              borderRadius: 22,
              width: 44,
              height: 44,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1,
              borderColor: t.colors.outlineVariant,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Icon source="account-outline" size={22} color={t.colors.primary} />
        </Pressable>
      </View>

      <Panel color={t.colors.primaryContainer}>
        <Text variant="titleLarge" accessibilityRole="header"
          style={{ color: t.colors.onPrimaryContainer, fontWeight: "700" }}>
          Bắt đầu từ tài liệu của bạn
        </Text>
        <Text variant="bodyMedium" style={{ color: t.colors.onPrimaryContainer }}>
          Chụp trang giấy, tóm tắt bài học hoặc điền phiếu bài tập.
        </Text>
        <ActionButton mode="contained" icon="plus" onPress={() => router.push("/import")}>
          Thêm tài liệu
        </ActionButton>
      </Panel>

      {/* ── Tài liệu gần đây ── */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <Text
          variant="titleLarge"
          style={{ fontWeight: "800", letterSpacing: -0.3 }}
        >
          Học tiếp gần đây
        </Text>
        <Button
          onPress={() => router.push("/library")}
          compact
          icon="arrow-right"
          contentStyle={{ flexDirection: "row-reverse" }}
        >
          Xem tất cả
        </Button>
      </View>

      {isLoading ? (
        <Loading />
      ) : error ? (
        <Notice
          error
          text="Không mở được thư viện. Hãy khởi động lại ứng dụng."
        />
      ) : documents.length ? (
        documents
          .slice(0, 3)
          .map((d) => <DocumentCard key={d.id} document={d} />)
      ) : (
        <Empty
          title="Thư viện đang chờ bạn"
          description="Thêm bài giảng hoặc trang sách đầu tiên — nội dung được lưu ngay trên thiết bị."
          action={() => router.push("/import")}
        />
      )}

      {/* ── Guest banner ── */}
      {ownerId === "local" && <GuestBanner />}

      {/* ── 3 ô thống kê học tập tách rời ── */}
      {documents.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <StatCard
            value={documents.length}
            label="Tài liệu"
            icon="file-document-outline"
            iconColor={t.dark ? "#60A5FA" : "#2463EB"}
            iconBg={t.dark ? "#1E3A5F" : "#EFF6FF"}
            onPress={() => router.push("/library")}
          />
          <StatCard
            value={summarizedCount}
            label="Tóm tắt"
            icon="text-box-outline"
            iconColor={t.dark ? "#818CF8" : "#3B5BDB"}
            iconBg={t.dark ? "#222B4F" : "#EEF2FF"}
            onPress={() => router.push("/library")}
          />
          <StatCard
            value={quizCount}
            label="Bộ Quiz"
            icon="help-circle-outline"
            iconColor={t.dark ? "#4ADE80" : "#16A34A"}
            iconBg={t.dark ? "#143A22" : "#ECFDF5"}
            onPress={() => router.push("/library")}
          />
        </View>
      )}

      {/* ── Hướng dẫn nhanh ── */}
      {!settings.onboarded && (
        <Panel>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text variant="titleMedium" style={{ fontWeight: "700" }}>
              Bắt đầu nhanh
            </Text>
            <Button
              onPress={() => settings.change({ onboarded: true })}
              compact
            >
              Ẩn
            </Button>
          </View>
          <View style={{ gap: 14 }}>
            <StepRow
              step="1"
              icon="camera-outline"
              title="Nhập tài liệu"
              desc="Chụp trang sách, chọn ảnh hoặc mở tệp PDF, TXT."
            />
            <StepRow
              step="2"
              icon="text-box-check-outline"
              title="Tóm tắt ý chính"
              desc="Rút gọn nội dung trọng tâm và trích xuất thuật ngữ."
            />
            <StepRow
              step="3"
              icon="headphones"
              title="Ôn tập chủ động"
              desc="Nghe đọc bài học, lật thẻ Flashcard và làm Quiz."
            />
          </View>
        </Panel>
      )}

    </Screen>
  );
}
