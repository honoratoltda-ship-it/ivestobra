import React, { useCallback, useState } from "react";
import { View, ScrollView, RefreshControl, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useTheme } from "../../src/theme/ThemeProvider";
import { TText, Card, Empty, Badge } from "../../src/components/ui";
import { apiGet } from "../../src/api/client";
import { ptDate } from "../../src/utils/format";

type Alerta = {
  tipo: string;
  titulo: string;
  mensagem: string;
  severidade: "error" | "warning" | "info";
  entity?: string;
  entity_id?: string;
  created_at?: string;
};

const TIPO_ICONS: Record<string, any> = {
  fatura_vencida: "alert-circle",
  derrapagem: "trending-up",
  atraso: "time",
  lead_nova: "mail-unread",
};

export default function AlertasScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [filtro, setFiltro] = useState<string>("");

  const load = useCallback(async () => {
    try {
      const d = await apiGet<Alerta[]>("/alertas");
      setAlertas(d);
    } catch (e) {
      console.warn(e);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const sevColor = (s: string) =>
    s === "error" ? colors.error : s === "warning" ? colors.warning : colors.info;
  const sevBg = (s: string) =>
    s === "error" ? "#FFEBEE" : s === "warning" ? "#FFF3E0" : "#E3F2FD";

  const filtered = filtro ? alertas.filter((a) => a.tipo === filtro) : alertas;
  const counts = {
    fatura_vencida: alertas.filter((a) => a.tipo === "fatura_vencida").length,
    derrapagem: alertas.filter((a) => a.tipo === "derrapagem").length,
    atraso: alertas.filter((a) => a.tipo === "atraso").length,
    lead_nova: alertas.filter((a) => a.tipo === "lead_nova").length,
  };

  const goTo = (a: Alerta) => {
    if (a.entity === "fatura") router.push("/(app)/faturas");
    else if (a.entity === "fase") router.push("/(app)/fases");
    else if (a.entity === "lead") router.push("/(app)/leads");
  };

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 16, gap: 14 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); }} />}
      testID="alertas-scroll"
    >
      <View>
        <TText variant="label" color={colors.textSecondary}>Centro de notificações</TText>
        <TText variant="h2">Alertas ({alertas.length})</TText>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {[
          { v: "", label: "Todos", count: alertas.length },
          { v: "fatura_vencida", label: "Faturas vencidas", count: counts.fatura_vencida },
          { v: "derrapagem", label: "Derrapagens", count: counts.derrapagem },
          { v: "atraso", label: "Atrasos", count: counts.atraso },
          { v: "lead_nova", label: "Leads novas", count: counts.lead_nova },
        ].map((f) => (
          <TouchableOpacity
            key={f.v || "all"}
            onPress={() => setFiltro(f.v)}
            testID={`alertas-filter-${f.v || "all"}`}
            style={{
              paddingHorizontal: 12, paddingVertical: 8, borderRadius: 4,
              backgroundColor: filtro === f.v ? colors.primary : colors.surfaceAlt,
              borderWidth: 1, borderColor: filtro === f.v ? colors.primary : colors.border,
              flexDirection: "row", alignItems: "center", gap: 6,
            }}
          >
            <TText variant="tiny" color={filtro === f.v ? "#FFF" : colors.textSecondary} style={{ fontWeight: "600" }}>
              {f.label}
            </TText>
            <View style={{ backgroundColor: filtro === f.v ? "rgba(255,255,255,0.25)" : colors.surface, paddingHorizontal: 6, borderRadius: 8 }}>
              <TText variant="tiny" color={filtro === f.v ? "#FFF" : colors.textPrimary} style={{ fontWeight: "700" }}>{f.count}</TText>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {filtered.length === 0 ? (
        <Empty icon="checkmark-circle-outline" title="Sem alertas" message="Tudo em dia. Voltaremos a avisar se algo mudar." />
      ) : (
        filtered.map((a, i) => (
          <Card key={i} onPress={() => goTo(a)} testID={`alerta-${i}`}>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: sevBg(a.severidade), alignItems: "center", justifyContent: "center" }}>
                <Ionicons name={TIPO_ICONS[a.tipo] || "information-circle-outline"} size={18} color={sevColor(a.severidade)} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <TText variant="h4" style={{ fontSize: 15, flex: 1 }} numberOfLines={1}>{a.titulo}</TText>
                  <Badge label={a.severidade === "error" ? "Crítico" : a.severidade === "warning" ? "Atenção" : "Info"} bg={sevBg(a.severidade)} color={sevColor(a.severidade)} />
                </View>
                <TText variant="small" color={colors.textSecondary} style={{ marginTop: 4 }}>{a.mensagem}</TText>
                {!!a.created_at && <TText variant="tiny" color={colors.textMuted} style={{ marginTop: 6 }}>{ptDate(a.created_at)}</TText>}
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </View>
          </Card>
        ))
      )}
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}
