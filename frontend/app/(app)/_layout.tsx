import React, { useState, useEffect, useCallback } from "react";
import { View, TouchableOpacity, Modal, Pressable, ScrollView, StyleSheet } from "react-native";
import { Stack, useRouter, usePathname, Slot, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../src/theme/ThemeProvider";
import { useAuth, isWriter } from "../../src/auth/AuthProvider";
import { TText, Screen } from "../../src/components/ui";
import { ROLE_LABELS } from "../../src/utils/format";
import { apiGet } from "../../src/api/client";

type MenuItem = { label: string; icon: any; path: string; roles?: string[]; badgeKey?: string };
const MENU: MenuItem[] = [
  { label: "Dashboard", icon: "grid-outline", path: "/(app)/dashboard" },
  { label: "Alertas", icon: "notifications-outline", path: "/(app)/alertas", badgeKey: "alertas" },
  { label: "Obras", icon: "business-outline", path: "/(app)/obras" },
  { label: "Fases da obra", icon: "git-branch-outline", path: "/(app)/fases" },
  { label: "Fornecedores", icon: "people-outline", path: "/(app)/fornecedores" },
  { label: "Orçamentos", icon: "document-text-outline", path: "/(app)/orcamentos" },
  { label: "Cotações", icon: "swap-horizontal-outline", path: "/(app)/cotacoes" },
  { label: "Faturas", icon: "receipt-outline", path: "/(app)/faturas" },
  { label: "Pagamentos", icon: "card-outline", path: "/(app)/pagamentos" },
  { label: "Custos", icon: "calculator-outline", path: "/(app)/custos" },
  { label: "Relatórios", icon: "bar-chart-outline", path: "/(app)/relatorios" },
  { label: "Leads / Propostas", icon: "mail-unread-outline", path: "/(app)/leads", badgeKey: "leads" },
  { label: "Definições", icon: "settings-outline", path: "/(app)/definicoes" },
];

export default function AppLayout() {
  const { colors, theme, toggle } = useTheme();
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [badges, setBadges] = useState<{ alertas: number; leads: number }>({ alertas: 0, leads: 0 });

  const loadBadges = useCallback(async () => {
    if (!user) return;
    try {
      const [alertas, leads] = await Promise.all([
        apiGet<any[]>("/alertas").catch(() => []),
        apiGet<any[]>("/leads").catch(() => []),
      ]);
      setBadges({
        alertas: alertas.length,
        leads: leads.filter((l: any) => l.estado === "novo").length,
      });
    } catch {}
  }, [user]);

  useFocusEffect(useCallback(() => {
    loadBadges();
    const int = setInterval(loadBadges, 60000);
    return () => clearInterval(int);
  }, [loadBadges]));

  if (loading) {
    return <Screen><View style={{ flex: 1 }} /></Screen>;
  }
  if (!user) {
    setTimeout(() => router.replace("/login"), 0);
    return <Screen><View style={{ flex: 1 }} /></Screen>;
  }

  const current = MENU.find((m) => pathname?.startsWith(m.path)) || MENU[0];

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        {/* Top header */}
        <View style={[styles.header, { borderBottomColor: colors.border, backgroundColor: colors.surface }]}>
          <TouchableOpacity onPress={() => setMenuOpen(true)} testID="btn-menu" style={{ padding: 8 }}>
            <View>
              <Ionicons name="menu" size={24} color={colors.textPrimary} />
              {(badges.alertas + badges.leads) > 0 && (
                <View style={{ position: "absolute", top: -2, right: -2, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.error, borderWidth: 1.5, borderColor: colors.surface }} />
              )}
            </View>
          </TouchableOpacity>
          <TText variant="h4" style={{ flex: 1, marginLeft: 8 }}>{current.label}</TText>
          <TouchableOpacity onPress={toggle} style={{ padding: 8 }} testID="btn-theme">
            <Ionicons name={theme === "dark" ? "sunny" : "moon"} size={20} color={colors.textPrimary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setMenuOpen(true)}
            style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", marginLeft: 6 }}
            testID="btn-user"
          >
            <TText color="#FFF" style={{ fontWeight: "700" }}>{user.name?.charAt(0).toUpperCase()}</TText>
          </TouchableOpacity>
        </View>

        <Slot />

        {/* Drawer / Sidebar */}
        <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
          <Pressable onPress={() => setMenuOpen(false)} style={{ flex: 1, backgroundColor: colors.overlay, flexDirection: "row" }}>
            <Pressable onPress={(e) => e.stopPropagation()} style={{ width: 280, backgroundColor: colors.surface, borderRightWidth: 1, borderRightColor: colors.border }}>
              <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
                <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
                      <TText color="#FFF" style={{ fontWeight: "700", fontSize: 16 }}>{user.name?.charAt(0).toUpperCase()}</TText>
                    </View>
                    <View style={{ flex: 1 }}>
                      <TText variant="body" style={{ fontWeight: "600" }} numberOfLines={1}>{user.name}</TText>
                      <TText variant="tiny" color={colors.textSecondary}>{ROLE_LABELS[user.role]}</TText>
                    </View>
                  </View>
                </View>
                <ScrollView>
                  {MENU.map((item) => {
                    const active = pathname?.startsWith(item.path);
                    const badgeCount = item.badgeKey ? (badges as any)[item.badgeKey] || 0 : 0;
                    return (
                      <TouchableOpacity
                        key={item.path}
                        onPress={() => {
                          setMenuOpen(false);
                          router.push(item.path as any);
                        }}
                        testID={`menu-${item.path.split("/").pop()}`}
                        style={{
                          flexDirection: "row", alignItems: "center", gap: 12,
                          padding: 14, backgroundColor: active ? colors.surfaceAlt : "transparent",
                          borderLeftWidth: 3, borderLeftColor: active ? colors.primary : "transparent",
                        }}
                      >
                        <Ionicons name={item.icon} size={20} color={active ? colors.primary : colors.textSecondary} />
                        <TText variant="body" color={active ? colors.primary : colors.textPrimary} style={{ fontWeight: active ? "600" : "400", flex: 1 }}>
                          {item.label}
                        </TText>
                        {badgeCount > 0 && (
                          <View style={{ backgroundColor: item.badgeKey === "alertas" ? colors.error : colors.accent, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10, minWidth: 20, alignItems: "center" }}>
                            <TText variant="tiny" color="#FFF" style={{ fontWeight: "700" }}>{badgeCount}</TText>
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                <TouchableOpacity
                  onPress={async () => {
                    setMenuOpen(false);
                    await logout();
                    router.replace("/");
                  }}
                  testID="btn-logout"
                  style={{ padding: 16, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: "row", alignItems: "center", gap: 10 }}
                >
                  <Ionicons name="log-out-outline" size={20} color={colors.error} />
                  <TText variant="body" color={colors.error}>Sair</TText>
                </TouchableOpacity>
              </SafeAreaView>
            </Pressable>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 12, paddingVertical: 8,
    borderBottomWidth: 1,
  },
});
