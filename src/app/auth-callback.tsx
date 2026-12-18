import { useEffect, useState } from "react";
import { useLocalSearchParams, router } from "expo-router";
import { TextInput } from "react-native-paper";
import { Screen, Heading, Notice, ActionButton } from "../ui/components";
import { requireBackend } from "../data/supabase";
export default function Callback() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState(
    code
      ? "Đang xác nhận…"
      : "Liên kết thiếu mã xác nhận. Hãy yêu cầu email mới.",
  );
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!code) return;
    let active = true;
    async function confirm(confirmationCode: string) {
      try {
        const { error } = await requireBackend().auth.exchangeCodeForSession(confirmationCode);
        if (error) throw error;
        if (active) {
          setMessage("Đã xác nhận. Bạn có thể đặt mật khẩu mới hoặc vào thư viện.");
          setReady(true);
        }
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : "Không xác nhận được liên kết.");
      }
    }
    void confirm(code);
    return () => { active = false; };
  }, [code]);
  return (
    <Screen narrow>
      <Heading back title="Xác nhận tài khoản" />
      <Notice text={message} />
      {ready && (
        <>
          <TextInput
            mode="outlined"
            label="Mật khẩu mới"
            secureTextEntry
            autoComplete="new-password"
            value={password}
            onChangeText={setPassword}
          />
          <ActionButton
            disabled={password.length < 8}
            mode="contained"
            onPress={async () => {
              const { error } = await requireBackend().auth.updateUser({
                password,
              });
              if (error) setMessage(error.message);
              else router.replace("/profile");
            }}
          >
            Cập nhật mật khẩu
          </ActionButton>
          <ActionButton onPress={() => router.replace("/profile")}>
            Vào ứng dụng
          </ActionButton>
        </>
      )}
    </Screen>
  );
}
