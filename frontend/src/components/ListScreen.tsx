import React, { useEffect, useState, useCallback } from "react";
import { View, ScrollView, TouchableOpacity, RefreshControl, TextInput } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useTheme } from "../theme/ThemeProvider";
import { TText, Card, Button, Empty, Badge, estadoColors, ConfirmDialog } from "./ui";
import { apiGet, apiDel } from "../api/client";
import { useAuth, isWriter } from "../auth/AuthProvider";
import { ESTADO_LABELS } from "../utils/format";
import { SPACING } from "../theme/tokens";

export type ListConfig<T> = {
  title: string;
  endpoint: string; // e.g. /obras
  testIdPrefix: string;
  addLabel?: string;
  filterStates?: { value: string; label: string }[];
  stateField?: keyof T | "estado";
  searchFields: (keyof T)[];
  renderItem: (item: T) => React.ReactNode;
  onOpenDetail: (item: T | null) => void;
  reloadToken?: number;
};

export function useList<T extends { id: string; estado?: string }>(endpoint: string, reloadToken?: number) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await apiGet<T[]>(endpoint);
      setItems(data);
    } catch (e) {
      console.warn("list err", endpoint, e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [endpoint]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => { load(); }, [reloadToken]);

  return { items, setItems, loading, refreshing, setRefreshing, reload: load };
}

export function ListScreen<T extends { id: string; estado?: string }>({
  title, endpoint, testIdPrefix, addLabel, filterStates, searchFields,
  renderItem, onOpenDetail, reloadToken,
}: ListConfig<T>) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { items, refreshing, setRefreshing, reload } = useList<T>(endpoint, reloadToken);
  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<string>("");
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
  };

  const filtered = items.filter((it) => {
    if (stateFilter && it.estado !== stateFilter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return searchFields.some((f) => String((it as any)[f] || "").toLowerCase().includes(q));
  });

  const canWrite = isWriter(user?.role);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 6, paddingHorizontal: 10, height: 40 }}>
            <Ionicons name="search" size={16} color={colors.textSecondary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Pesquisar..."
              placeholderTextColor={colors.textMuted}
              style={{ flex: 1, marginLeft: 8, color: colors.textPrimary, fontSize: 14 }}
              testID={`${testIdPrefix}-search`}
            />
          </View>
          {canWrite && (
            <Button
              title={addLabel || "Novo"}
              icon="add"
              size="sm"
              onPress={() => onOpenDetail(null)}
              testID={`${testIdPrefix}-add`}
            />
          )}
        </View>
        {filterStates && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            <TouchableOpacity
              onPress={() => setStateFilter("")}
              style={{
                paddingHorizontal: 12, paddingVertical: 6, borderRadius: 4,
                backgroundColor: !stateFilter ? colors.primary : colors.surfaceAlt,
                borderWidth: 1, borderColor: !stateFilter ? colors.primary : colors.border,
              }}
              testID={`${testIdPrefix}-filter-all`}
            >
              <TText variant="tiny" color={!stateFilter ? "#FFF" : colors.textSecondary} style={{ fontWeight: "600" }}>Todos</TText>
            </TouchableOpacity>
            {filterStates.map((f) => (
              <TouchableOpacity
                key={f.value}
                onPress={() => setStateFilter(f.value)}
                testID={`${testIdPrefix}-filter-${f.value}`}
                style={{
                  paddingHorizontal: 12, paddingVertical: 6, borderRadius: 4,
                  backgroundColor: stateFilter === f.value ? colors.primary : colors.surfaceAlt,
                  borderWidth: 1, borderColor: stateFilter === f.value ? colors.primary : colors.border,
                }}
              >
                <TText variant="tiny" color={stateFilter === f.value ? "#FFF" : colors.textSecondary} style={{ fontWeight: "600" }}>{f.label}</TText>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 12, gap: 8 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        testID={`${testIdPrefix}-list`}
      >
        {filtered.length === 0 ? (
          <Empty title={items.length === 0 ? "Sem registos" : "Sem resultados"} message={items.length === 0 && canWrite ? `Crie o primeiro ${title.toLowerCase()}.` : undefined} />
        ) : (
          filtered.map((item) => (
            <Card
              key={item.id}
              testID={`${testIdPrefix}-item-${item.id}`}
              onPress={() => onOpenDetail(item)}
            >
              {renderItem(item)}
            </Card>
          ))
        )}
        <View style={{ height: 20 }} />
      </ScrollView>

      <ConfirmDialog
        visible={!!confirmDel}
        title="Eliminar"
        message="Tem a certeza que deseja eliminar este registo?"
        onConfirm={async () => {
          if (confirmDel) {
            await apiDel(`${endpoint}/${confirmDel}`);
            setConfirmDel(null);
            reload();
          }
        }}
        onClose={() => setConfirmDel(null)}
      />
    </View>
  );
}

export const EstadoBadge = ({ estado }: { estado: string }) => {
  const { colors } = useTheme();
  const c = estadoColors(colors, estado);
  return <Badge label={ESTADO_LABELS[estado] || estado} bg={c.bg} color={c.fg} />;
};
