import React, { useEffect, useState, useCallback } from "react";
import { View, ScrollView, RefreshControl, useWindowDimensions, Dimensions } from "react-native";
import { useFocusEffect } from "expo-router";
import { BarChart, LineChart } from "react-native-gifted-charts";
import { useTheme } from "../../src/theme/ThemeProvider";
import { TText, Card, Badge } from "../../src/components/ui";
import { apiGet } from "../../src/api/client";
import { eur, eurCompact, pct } from "../../src/utils/format";
import { SPACING } from "../../src/theme/tokens";
import { Ionicons } from "@expo/vector-icons";

type KPIs = {
  obras_ativas: number;
  custo_previsto: number;
  custo_real: number;
  orcamento_consumido_pct: number;
  valor_faturado: number;
  valor_pago: number;
  valor_pendente: number;
  lucro_estimado: number;
  roi: number;
  investimento_total: number;
  leads_novas: number;
  alertas: { tipo: string; mensagem: string; id: string }[];
  gastos_por_mes: { mes: string; valor: number }[];
  por_obra: { obra_id: string; nome: string; previsto: number; real: number }[];
};

const KPI = ({ label, value, icon, color, testID }: any) => {
  const { colors } = useTheme();
  return (
    <Card style={{ flex: 1, minWidth: 160, minHeight: 110 }} testID={testID}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
        <TText variant="label" color={colors.textSecondary}>{label}</TText>
        <Ionicons name={icon} size={18} color={color || colors.primary} />
      </View>
      <TText variant="mono" style={{ fontSize: 22, marginTop: 10 }}>{value}</TText>
    </Card>
  );
};

export default function Dashboard() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [data, setData] = useState<KPIs | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const r = await apiGet<KPIs>("/dashboard/kpis");
      setData(r);
    } catch (e) {
      console.warn("kpis error", e);
    }
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const chartWidth = Math.min(width - 56, 600);
  const gastosData = (data?.gastos_por_mes || []).map((g) => ({
    value: g.valor,
    label: g.mes.slice(5) + "/" + g.mes.slice(2, 4),
    frontColor: colors.primary,
  }));
  const obrasData = data?.por_obra || [];
  const barData = obrasData.flatMap((o, i) => [
    { value: o.previsto, label: o.nome.slice(0, 8), frontColor: colors.info, spacing: 2, labelWidth: 70 },
    { value: o.real, frontColor: colors.accent, spacing: 20 },
  ]);

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 16, gap: 16 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      testID="dashboard-scroll"
    >
      <View>
        <TText variant="label" color={colors.textSecondary}>Visão geral</TText>
        <TText variant="h2" style={{ marginTop: 4 }}>Painel de Gestão</TText>
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        <KPI label="Obras ativas" value={data?.obras_ativas ?? 0} icon="business-outline" color={colors.info} testID="kpi-obras-ativas" />
        <KPI label="Custo previsto" value={eurCompact(data?.custo_previsto)} icon="calculator-outline" testID="kpi-custo-previsto" />
        <KPI label="Custo real" value={eurCompact(data?.custo_real)} icon="trending-up-outline" color={colors.accent} testID="kpi-custo-real" />
        <KPI label="Orçamento usado" value={pct(data?.orcamento_consumido_pct)} icon="pie-chart-outline" color={colors.warning} testID="kpi-orcamento-pct" />
        <KPI label="Valor pago" value={eurCompact(data?.valor_pago)} icon="checkmark-circle-outline" color={colors.success} testID="kpi-pago" />
        <KPI label="Valor pendente" value={eurCompact(data?.valor_pendente)} icon="time-outline" color={colors.error} testID="kpi-pendente" />
        <KPI label="Lucro estimado" value={eurCompact(data?.lucro_estimado)} icon="cash-outline" color={colors.success} testID="kpi-lucro" />
        <KPI label="ROI" value={pct(data?.roi)} icon="podium-outline" color={colors.primary} testID="kpi-roi" />
      </View>

      {/* Alertas */}
      {data?.alertas && data.alertas.length > 0 && (
        <Card>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <Ionicons name="warning-outline" size={20} color={colors.warning} />
            <TText variant="h4">Alertas ({data.alertas.length})</TText>
          </View>
          {data.alertas.slice(0, 8).map((a, i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.border }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: a.tipo === "fatura_vencida" ? colors.error : a.tipo === "derrapagem" ? colors.warning : colors.info }} />
              <TText variant="small" style={{ flex: 1 }}>{a.mensagem}</TText>
              <Badge label={a.tipo.replace("_", " ")} />
            </View>
          ))}
        </Card>
      )}

      {/* Chart: gastos por mês */}
      {gastosData.length > 0 && (
        <Card>
          <TText variant="h4" style={{ marginBottom: 10 }}>Gastos por mês</TText>
          <View style={{ paddingTop: 10 }}>
            <BarChart
              data={gastosData}
              barWidth={28}
              spacing={16}
              barBorderRadius={3}
              yAxisTextStyle={{ color: colors.textSecondary, fontSize: 10 }}
              xAxisLabelTextStyle={{ color: colors.textSecondary, fontSize: 10 }}
              noOfSections={4}
              yAxisColor={colors.border}
              xAxisColor={colors.border}
              width={chartWidth}
              height={180}
            />
          </View>
        </Card>
      )}

      {/* Chart: previsto vs real por obra */}
      {obrasData.length > 0 && (
        <Card>
          <TText variant="h4" style={{ marginBottom: 4 }}>Custo previsto vs real por obra</TText>
          <View style={{ flexDirection: "row", gap: 12, marginBottom: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <View style={{ width: 10, height: 10, backgroundColor: colors.info }} />
              <TText variant="tiny">Previsto</TText>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <View style={{ width: 10, height: 10, backgroundColor: colors.accent }} />
              <TText variant="tiny">Real</TText>
            </View>
          </View>
          <BarChart
            data={barData}
            barWidth={24}
            barBorderRadius={3}
            yAxisTextStyle={{ color: colors.textSecondary, fontSize: 10 }}
            xAxisLabelTextStyle={{ color: colors.textSecondary, fontSize: 9 }}
            noOfSections={4}
            yAxisColor={colors.border}
            xAxisColor={colors.border}
            width={chartWidth}
            height={180}
          />
        </Card>
      )}

      <View style={{ height: 30 }} />
    </ScrollView>
  );
}
