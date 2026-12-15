import { Users, X } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { isWeb, ScrollView, Text, XStack, YStack } from "tamagui";
import { elevation } from "./config";
import { Caption, Icon } from "./primitives";

export type DemoPick = {
  id: string;
  title: string;
  sub?: string;
  meta?: string;
  onPick: () => void;
};

/**
 * [mock] Floating "Tài khoản thử" bubble for demo builds: kept off the sign-in form so the real
 * form stays clean. Tap it, pick a role, the caller fills or signs in. Never render in production.
 * Place it as a sibling of the scrolling page (absolute on native, fixed on web).
 */
export function DemoPicker({
  groups,
  footer,
  bottom = 20,
}: {
  groups: { label?: string; items: DemoPick[] }[];
  footer?: ReactNode;
  bottom?: number;
}) {
  const [open, setOpen] = useState(false);
  const pos = (isWeb ? "fixed" : "absolute") as "absolute";
  return (
    <>
      {/* Tap outside closes the panel. */}
      {open && (
        <YStack
          position={pos}
          top={0}
          left={0}
          right={0}
          bottom={0}
          zIndex={40}
          onPress={() => setOpen(false)}
          aria-hidden
        />
      )}
      <YStack
        position={pos}
        right={20}
        bottom={bottom}
        zIndex={41}
        alignItems="flex-end"
        gap={10}
      >
        {open && (
          <YStack
            role="dialog"
            aria-label="Chọn tài khoản thử"
            width={320}
            maxWidth="90vw"
            maxHeight={isWeb ? ("70vh" as never) : 460}
            backgroundColor="$surface"
            borderRadius={18}
            borderWidth={1}
            borderColor="$line"
            boxShadow={elevation.raised}
            overflow="hidden"
          >
            <ScrollView contentContainerStyle={{ padding: 8, gap: 10 }}>
              {groups.map((g, gi) => (
                <YStack key={g.label ?? gi} gap={2}>
                  {g.label ? (
                    <Caption
                      paddingHorizontal={10}
                      paddingTop={4}
                      paddingBottom={2}
                      fontWeight="600"
                      color="$inkSubtle"
                    >
                      {g.label}
                    </Caption>
                  ) : null}
                  {g.items.map((it) => (
                    <XStack
                      key={it.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Chọn ${it.title}${it.sub ? `, ${it.sub}` : ""}`}
                      onPress={() => {
                        setOpen(false);
                        it.onPick();
                      }}
                      cursor="pointer"
                      paddingVertical={8}
                      paddingHorizontal={10}
                      borderRadius={12}
                      gap={10}
                      alignItems="center"
                      backgroundColor={{
                        default: "transparent",
                        hover: "$surfaceMuted",
                        press: "$surfaceMuted",
                      }}
                    >
                      <YStack flex={1} gap={1}>
                        <Text
                          fontFamily="$body"
                          fontSize="$2"
                          lineHeight="$2"
                          fontWeight="600"
                          color="$ink"
                          numberOfLines={1}
                        >
                          {it.title}
                        </Text>
                        {it.sub ? (
                          <Caption numberOfLines={2}>{it.sub}</Caption>
                        ) : null}
                      </YStack>
                      {it.meta ? (
                        <Text
                          fontFamily="$body"
                          fontSize="$1"
                          lineHeight="$1"
                          color="$brand"
                          fontWeight="600"
                        >
                          {it.meta}
                        </Text>
                      ) : null}
                    </XStack>
                  ))}
                </YStack>
              ))}
              {footer ? (
                <YStack paddingHorizontal={10} paddingBottom={6}>
                  {footer}
                </YStack>
              ) : null}
            </ScrollView>
          </YStack>
        )}
        <XStack
          role="button"
          tabIndex={0}
          aria-label={
            open ? "Đóng danh sách tài khoản thử" : "Mở danh sách tài khoản thử"
          }
          aria-expanded={open}
          onPress={() => setOpen(!open)}
          cursor="pointer"
          height={44}
          paddingHorizontal={16}
          gap={8}
          alignItems="center"
          borderRadius={22}
          backgroundColor={{ default: "$surface", hover: "$surfaceMuted" }}
          borderWidth={1}
          borderColor="$line"
          boxShadow={elevation.raised}
          scale={{ press: 0.97 }}
          outlineColor={{ "focus-visible": "$brand" }}
          outlineWidth={{ "focus-visible": 2 }}
          outlineStyle={{ "focus-visible": "solid" }}
          outlineOffset={2}
        >
          <Icon as={open ? X : Users} size={18} color="$brand" />
          <Text
            fontFamily="$body"
            fontSize="$2"
            lineHeight="$2"
            fontWeight="600"
            color="$ink"
          >
            Tài khoản thử
          </Text>
        </XStack>
      </YStack>
    </>
  );
}
