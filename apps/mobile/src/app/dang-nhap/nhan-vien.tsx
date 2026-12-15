import { api, AuthError, demo, fmt } from "@gan/core";
import { Btn, Caption, DemoPicker, Notice, TextField } from "@gan/ui";
import { router } from "expo-router";
import { useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { YStack } from "tamagui";
import { OtpInput } from "@/lib/OtpInput";
import { Page } from "@/lib/Page";
import { ScreenHeader } from "@/lib/ScreenHeader";
import { webOnly } from "@/lib/session";

const showDemo = __DEV__ || process.env.EXPO_PUBLIC_DEMO === "1";

/** Staff sign-in, same two steps as the web: password, then the 6-digit authenticator code. */
export default function StaffSignIn() {
  const insets = useSafeAreaInsets();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();

  const signIn = async () => {
    if (!username.trim() || !password)
      return setError("Nhập tên đăng nhập và mật khẩu.");
    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const r = await api.login(username, password);
      if ("lockedUntil" in r)
        setNotice(
          `Tài khoản tạm khóa đến ${fmt.time(r.lockedUntil)} do nhập sai nhiều lần.`,
        );
      else setChallenge(r.challengeId);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const verify = async (code: string) => {
    setBusy(true);
    setError(undefined);
    try {
      const me = await api.verifyMfa(challenge!, code);
      // [backend] must refuse admin tokens for the mobile client id; this only keeps the UI honest.
      if (webOnly(me)) {
        await api.logout();
        setChallenge(undefined);
        setPassword("");
        setNotice("Tài khoản quản trị chỉ dùng trên web.");
      } else router.replace("/nhan-vien");
    } catch (e) {
      if (e instanceof AuthError) {
        setChallenge(undefined); // challenge expired or account locked: start over
        setPassword("");
      }
      setError((e as Error).message);
      setAttempt((a) => a + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <YStack flex={1}>
      <Page bottomSpace={32}>
        <ScreenHeader
          back="Đăng nhập"
          title="Nhân viên y tế"
          description={
            challenge
              ? "Bước 2: mã xác thực"
              : "Bước 1: tài khoản do quản trị khoa cấp"
          }
        />
        {notice ? <Notice tone="caution" text={notice} /> : null}

        {challenge ? (
          <YStack gap={16}>
            <Caption fontSize="$2" lineHeight="$2">
              Nhập mã 6 số trong ứng dụng xác thực
            </Caption>
            <OtpInput
              key={attempt}
              onComplete={verify}
              disabled={busy}
              label="Mã xác thực 6 số"
            />
            {error ? <Notice text={error} /> : null}
            <Btn
              tone="quiet"
              alignSelf="flex-start"
              height={48}
              paddingHorizontal={8}
              marginLeft={-8}
              onPress={() => {
                setChallenge(undefined);
                setError(undefined);
              }}
            >
              Dùng tài khoản khác
            </Btn>
          </YStack>
        ) : (
          <YStack gap={14}>
            <TextField
              label="Tên đăng nhập"
              value={username}
              onChangeText={setUsername}
              autoComplete="username"
              disabled={busy}
            />
            <TextField
              label="Mật khẩu"
              value={password}
              onChangeText={setPassword}
              secure
              autoComplete="current-password"
              disabled={busy}
              onSubmit={signIn}
            />
            {error ? <Notice text={error} /> : null}
            <Btn height={48} onPress={signIn} disabled={busy}>
              {busy ? "Đang kiểm tra" : "Đăng nhập"}
            </Btn>
          </YStack>
        )}
      </Page>
      {showDemo && (
        <DemoPicker
          bottom={insets.bottom + 20}
          groups={[
            {
              label: "Chọn vai trò để điền sẵn",
              items: (
                [
                  ["lqbao", "Trưởng khoa", "BS. Lâm Quốc Bảo"],
                  ["ttha", "Bác sĩ", "BS. Trịnh Thu Hà"],
                  ["pttruc", "Điều dưỡng", "ĐD. Phan Thanh Trúc"],
                ] as const
              ).map(([u, role, who]) => ({
                id: u,
                title: role,
                sub: who,
                meta: u,
                // Demo only: fill both fields so the tester just presses Đăng nhập.
                onPick: () => (
                  setChallenge(undefined),
                  setUsername(u),
                  setPassword(demo.password)
                ),
              })),
            },
          ]}
          footer={
            <Caption>
              Mật khẩu {demo.password} · Mã xác thực {demo.totp}
            </Caption>
          }
        />
      )}
    </YStack>
  );
}
