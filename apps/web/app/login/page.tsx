"use client";

import { api, demo, fmt, homeFor, type Me } from "@liver-care/core";
import {
  Btn,
  Caption,
  DemoPicker,
  Notice,
  Num,
  SkeletonList,
  TextField,
  Title,
} from "@liver-care/ui";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { YStack } from "tamagui";
import { AuthCard } from "@/components/Shell";
import { persist } from "@/lib/demoSession";

const GENERIC = "Tên đăng nhập hoặc mật khẩu không đúng.";
// [mock] demo accounts; shown only in development or when NEXT_PUBLIC_DEMO=1.
const showDemo =
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_DEMO === "1";
const demoUsers = [
  ["lqbao", "Trưởng khoa", "BS. Lâm Quốc Bảo"],
  ["ttha", "Bác sĩ", "BS. Trịnh Thu Hà, nhóm trẻ em"],
  ["hmduc", "Bác sĩ", "BS. Hoàng Minh Đức, nhóm người lớn"],
  ["pttruc", "Điều dưỡng", "ĐD. Phan Thanh Trúc"],
  ["mxphuc", "Quản trị", "Mai Xuân Phúc"],
] as const;

/** Only same-site paths: '//evil.com' would leave the site. */
const safeNext = (n: string | null) =>
  n && n.startsWith("/") && !n.startsWith("//") ? n : undefined;

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <AuthCard>
          <SkeletonList rows={2} />
        </AuthCard>
      }
    >
      <Login />
    </Suspense>
  );
}

function Login() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [challenge, setChallenge] = useState<string>();
  const [error, setError] = useState<string>();
  const [lockedUntil, setLockedUntil] = useState<string>();
  const [busy, setBusy] = useState(false);

  // Demo only: fill both fields (back to step 1 if the 2FA step is open) so the tester just presses Đăng nhập.
  const pickDemo = (u: string) => {
    setChallenge(undefined);
    setCode("");
    setError(undefined);
    setUsername(u);
    setPassword(demo.password);
  };

  const signIn = async () => {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    setLockedUntil(undefined);
    try {
      const r = await api.login(username, password);
      if ("lockedUntil" in r) setLockedUntil(r.lockedUntil);
      else {
        setChallenge(r.challengeId);
        setCode("");
      }
    } catch (e) {
      // One message for every failure, so the form never reveals which accounts exist; an admin lock is the exception.
      const m = (e as Error).message;
      setError(m.includes("khóa") ? m : GENERIC);
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (busy || !challenge) return;
    setBusy(true);
    setError(undefined);
    try {
      const me: Me = await api.verifyMfa(challenge, code);
      persist(me);
      router.replace(next ?? homeFor(me));
    } catch (e) {
      setError((e as Error).message);
      setCode(""); // a wrong code is retyped whole, never edited
      setBusy(false);
    }
  };

  const back = () => {
    setChallenge(undefined);
    setError(undefined);
    setCode("");
  };

  return (
    <>
      <AuthCard
        below={
          <Caption>
            Quên mật khẩu? Liên hệ quản trị hệ thống để nhận liên kết đặt lại.
          </Caption>
        }
      >
        {!challenge ? (
          <YStack gap={14}>
            <Title aria-level={1} fontSize="$5" lineHeight="$5">
              Đăng nhập nhân viên
            </Title>
            {lockedUntil ? (
              <Notice
                tone="caution"
                text={
                  <>
                    Tài khoản tạm khóa đến{" "}
                    <Num scale="small" color="$caution">
                      {fmt.time(lockedUntil)}
                    </Num>{" "}
                    do nhập sai nhiều lần.
                  </>
                }
              />
            ) : error ? (
              <Notice text={error} />
            ) : null}
            <TextField
              label="Tên đăng nhập"
              value={username}
              onChangeText={setUsername}
              autoComplete="username"
              onSubmit={signIn}
            />
            <TextField
              label="Mật khẩu"
              value={password}
              onChangeText={setPassword}
              secure
              autoComplete="current-password"
              onSubmit={signIn}
            />
            <Btn
              onPress={signIn}
              disabled={busy || !username.trim() || !password}
            >
              {busy ? "Đang kiểm tra…" : "Đăng nhập"}
            </Btn>
          </YStack>
        ) : (
          <YStack gap={14}>
            <Title aria-level={1} fontSize="$5" lineHeight="$5">
              Xác thực hai bước
            </Title>
            <Caption>Nhập mã 6 số trong ứng dụng xác thực</Caption>
            {error && <Notice text={error} />}
            <TextField
              label="Mã xác thực"
              value={code}
              onChangeText={(v) => setCode(v.replace(/\D/g, ""))}
              inputMode="numeric"
              tabular
              maxLength={6}
              autoComplete="one-time-code"
              onSubmit={verify}
            />
            <Btn onPress={verify} disabled={busy || code.length !== 6}>
              {busy ? "Đang kiểm tra…" : "Xác nhận"}
            </Btn>
            {/* optical: pull the quiet button's padding out so its text lines up with the fields */}
            <Btn
              tone="quiet"
              size="sm"
              alignSelf="flex-start"
              marginLeft={-12}
              onPress={back}
            >
              Quay lại
            </Btn>
            {showDemo && (
              <Caption>
                Mã thử <Num scale="small">{demo.totp}</Num>
              </Caption>
            )}
          </YStack>
        )}
      </AuthCard>
      {showDemo && (
        <DemoPicker
          groups={[
            {
              label: "Chọn vai trò để điền sẵn",
              items: demoUsers.map(([u, role, who]) => ({
                id: u,
                title: role,
                sub: who,
                meta: u,
                onPick: () => pickDemo(u),
              })),
            },
          ]}
          footer={
            <Caption>
              Mật khẩu <Num scale="small">{demo.password}</Num> · Mã{" "}
              <Num scale="small">{demo.totp}</Num>
            </Caption>
          }
        />
      )}
    </>
  );
}
