import React, { useState, useCallback } from "react";
import { View, ScrollView, RefreshControl, useWindowDimensions } from "react-native";
import { BarChart, PieChart } from "react-native-gifted-charts";
import { useFocusEffect } from "expo-router";
import { useTheme } from "../../src/theme/ThemeProvider";
import { TText, Card } from "../../src/components/ui";
import { apiGet } from "../../src/api/client";
import { eur, eurCompact, pct, CATEGORIA_DESPESA_LABELS } from "../../src/utils/format";

export default function Relatorios() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [obras, setObras] = useState<any[]>([]);
  const [despesas, setDespesas] = useState<any[]>([]);
  const [faturas, setFaturas] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    const [o, d, f] = await Promise.all([
      apiGet<any[]>("/obras"),
      apiGet<any[]>("/despesas"),
      apiGet<any[]>("/faturas"),
    ]);
    setObras(o); setDespesas(d); setFaturas(f);
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  // Despesas por categoria
  const porCategoria: Record<string, number> = {};
  despesas.forEach((d) => {
    porCategoria[d.categoria] = (porCategoria[d.categoria] || 0) + Number(d.valor || 0);
  });
  const pieColors = ["#1B4332", "#2D6A4F", "#40916C", "#52B788", "#74C69D", "#9C3D22", "#E25822", "#ED6C02", "#0288D1", "#D32F2F", "#6A1B9A"];
  const pieData = Object.entries(porCategoria).map(([k, v], i) => ({
    value: v,
    color: pieColors[i % pieColors.length],
    text: "",
    label: CATEGORIA_DESPESA_LABELS[k] || k,
  }));
  const totalCat = pieData.reduce((s, x) => s + x.value, 0);

  // Análise por obra
  const obrasAnalise = obras.map((o) => {
    const custo = despesas.filter((d) => d.obra_id === o.id).reduce((s, d) => s + Number(d.valor || 0), 0);
    const comissao = Number(o.valor_venda_estimado || 0) * Number(o.comissao_imobiliaria || 0) / 100;
    const lucro = Number(o.valor_venda_estimado || 0) - Number(o.valor_aquisicao || 0) - custo - comissao;
    const invest = Number(o.valor_aquisicao || 0) + custo;
    const roi = invest > 0 ? (lucro / invest) * 100 : 0;
    return { ...o, custo, comissao, lucro, invest, roi };
  });

  const chartWidth = Math.min(width - 56, 540);

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 16, gap: 16 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View>
        <TText variant="label" color={colors.textSecondary}>Análise financeira</TText>
        <TText variant="h2">Relatórios</TText>
      </View>

      {/* Despesas por categoria */}
      {pieData.length > 0 && (
        <Card>
          <TText variant="h4" style={{ marginBottom: 12 }}>Despesas por categoria</TText>
          <View style={{ alignItems: "center", marginBottom: 12 }}>
            <PieChart
              data={pieData}
              donut
              radius={90}
              innerRadius={60}
              centerLabelComponent={() => (
                <View style={{ alignItems: "center" }}>
                  <TText variant="tiny" color={colors.textMuted}>Total</TText>
                  <TText variant="mono" style={{ fontSize: 14 }}>{eurCompact(totalCat)}</TText>
                </View>
              )}
            />
          </View>
          {pieData.sort((a, b) => b.value - a.value).map((p, i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 6, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.border }}>
              <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: p.color, marginRight: 10 }} />
              <TText variant="small" style={{ flex: 1 }}>{p.label}</TText>
              <TText variant="mono" style={{ fontSize: 13 }}>{eur(p.value)}</TText>
              <TText variant="tiny" color={colors.textMuted} style={{ marginLeft: 8, width: 50, textAlign: "right" }}>{pct((p.value / totalCat) * 100)}</TText>
            </View>
          ))}
        </Card>
      )}

      {/* Por obra */}
      <Card>
        <TText variant="h4" style={{ marginBottom: 12 }}>Rentabilidade por obra</TText>
        {obrasAnalise.map((o, i) => (
          <View key={o.id} style={{ paddingVertical: 10, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: colors.border }}>
            <TText variant="h4" style={{ fontSize: 15 }}>{o.nome}</TText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14, marginTop: 8 }}>
              <View>
                <TText variant="tiny" color={colors.textMuted}>Investimento</TText>
                <TText variant="mono" style={{ fontSize: 13 }}>{eur(o.invest)}</TText>
              </View>
              <View>
                <TText variant="tiny" color={colors.textMuted}>Venda est.</TText>
                <TText variant="mono" style={{ fontSize: 13 }}>{eur(o.valor_venda_estimado)}</TText>
              </View>
              <View>
                <TText variant="tiny" color={colors.textMuted}>Comissão</TText>
                <TText variant="mono" style={{ fontSize: 13, color: colors.accent }}>{eur(o.comissao)}</TText>
              </View>
              <View>
                <TText variant="tiny" color={colors.textMuted}>Lucro est.</TText>
                <TText variant="mono" style={{ fontSize: 13, color: o.lucro > 0 ? colors.success : colors.error }}>{eur(o.lucro)}</TText>
              </View>
              <View>
                <TText variant="tiny" color={colors.textMuted}>ROI</TText>
                <TText variant="mono" style={{ fontSize: 13, color: o.roi > 0 ? colors.success : colors.error }}>{pct(o.roi)}</TText>
              </View>
            </View>
          </View>
        ))}
      </Card>

      <View style={{ height: 30 }} />
    </ScrollView>
  );
}
