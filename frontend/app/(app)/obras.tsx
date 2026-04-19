import React, { useState, useEffect } from "react";
import { View, ScrollView } from "react-native";
import { useTheme } from "../../src/theme/ThemeProvider";
import { TText, Button, Input, Select, Sheet, ConfirmDialog } from "../../src/components/ui";
import { ListScreen, EstadoBadge } from "../../src/components/ListScreen";
import { apiPost, apiPut, apiDel } from "../../src/api/client";
import { eur, ptDate, ESTADO_LABELS } from "../../src/utils/format";
import { useAuth, isWriter } from "../../src/auth/AuthProvider";

type Obra = {
  id: string;
  nome: string; referencia?: string; morada?: string; tipo_imovel?: string;
  area_m2?: number; data_inicio?: string; duracao_meses?: number; data_fim_estimada?: string;
  valor_aquisicao?: number; valor_venda_estimado?: number;
  comissao_imobiliaria?: number; margem_alvo?: number;
  observacoes?: string; estado?: string;
};

const ESTADOS = [
  { value: "planeamento", label: "Planeamento" },
  { value: "em_curso", label: "Em curso" },
  { value: "pausada", label: "Pausada" },
  { value: "concluida", label: "Concluída" },
  { value: "vendida", label: "Vendida" },
];

export default function ObrasScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [detail, setDetail] = useState<Obra | null | undefined>(undefined);
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  const [form, setForm] = useState<any>({});

  useEffect(() => {
    if (detail === undefined) return;
    setForm(
      detail || {
        nome: "", referencia: "", morada: "", tipo_imovel: "", area_m2: "",
        data_inicio: "", duracao_meses: "", data_fim_estimada: "",
        valor_aquisicao: "", valor_venda_estimado: "",
        comissao_imobiliaria: "5", margem_alvo: "20",
        observacoes: "", estado: "planeamento",
      }
    );
  }, [detail]);

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        ...form,
        area_m2: parseFloat(form.area_m2 || 0),
        duracao_meses: parseInt(form.duracao_meses || 0) || 0,
        valor_aquisicao: parseFloat(form.valor_aquisicao || 0),
        valor_venda_estimado: parseFloat(form.valor_venda_estimado || 0),
        comissao_imobiliaria: parseFloat(form.comissao_imobiliaria || 0),
        margem_alvo: parseFloat(form.margem_alvo || 0),
      };
      if (detail?.id) {
        await apiPut(`/obras/${detail.id}`, payload);
      } else {
        await apiPost("/obras", payload);
      }
      setDetail(undefined);
      setReload((r) => r + 1);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Erro ao guardar");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!detail?.id) return;
    await apiDel(`/obras/${detail.id}`);
    setConfirmDel(false);
    setDetail(undefined);
    setReload((r) => r + 1);
  };

  return (
    <>
      <ListScreen<Obra>
        title="Obras"
        endpoint="/obras"
        testIdPrefix="obras"
        addLabel="Nova obra"
        searchFields={["nome", "referencia", "morada", "tipo_imovel"] as any}
        filterStates={ESTADOS}
        onOpenDetail={(i) => setDetail(i)}
        reloadToken={reload}
        renderItem={(item) => {
          const lucro = (item.valor_venda_estimado || 0) - (item.valor_aquisicao || 0);
          return (
            <View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
                <View style={{ flex: 1 }}>
                  <TText variant="h4" numberOfLines={1}>{item.nome}</TText>
                  <TText variant="small" color={colors.textSecondary} numberOfLines={1}>
                    {item.referencia ? `${item.referencia} · ` : ""}{item.tipo_imovel} · {item.area_m2}m²
                  </TText>
                </View>
                <EstadoBadge estado={item.estado || "planeamento"} />
              </View>
              <TText variant="small" color={colors.textSecondary} numberOfLines={1} style={{ marginBottom: 6 }}>{item.morada}</TText>
              <View style={{ flexDirection: "row", gap: 14, flexWrap: "wrap", marginTop: 4 }}>
                <View>
                  <TText variant="tiny" color={colors.textMuted}>Aquisição</TText>
                  <TText variant="mono" style={{ fontSize: 14 }}>{eur(item.valor_aquisicao)}</TText>
                </View>
                <View>
                  <TText variant="tiny" color={colors.textMuted}>Venda estimada</TText>
                  <TText variant="mono" style={{ fontSize: 14, color: colors.success }}>{eur(item.valor_venda_estimado)}</TText>
                </View>
                <View>
                  <TText variant="tiny" color={colors.textMuted}>Diferença</TText>
                  <TText variant="mono" style={{ fontSize: 14 }}>{eur(lucro)}</TText>
                </View>
              </View>
            </View>
          );
        }}
      />
      <Sheet visible={detail !== undefined} onClose={() => setDetail(undefined)} title={detail ? "Editar obra" : "Nova obra"} testID="obras-sheet">
        <Input label="Nome *" value={form.nome || ""} onChangeText={(v) => setForm({ ...form, nome: v })} testID="obra-nome" />
        <Input label="Referência" value={form.referencia || ""} onChangeText={(v) => setForm({ ...form, referencia: v })} testID="obra-ref" />
        <Input label="Morada" value={form.morada || ""} onChangeText={(v) => setForm({ ...form, morada: v })} testID="obra-morada" />
        <Input label="Tipo de imóvel" value={form.tipo_imovel || ""} onChangeText={(v) => setForm({ ...form, tipo_imovel: v })} placeholder="Ex: Apartamento T3" />
        <Input label="Área (m²)" value={String(form.area_m2 ?? "")} onChangeText={(v) => setForm({ ...form, area_m2: v })} keyboardType="decimal-pad" />
        <Input label="Data início (aaaa-mm-dd)" value={form.data_inicio || ""} onChangeText={(v) => setForm({ ...form, data_inicio: v })} placeholder="2025-01-15" />
        <Input label="Duração (meses)" value={String(form.duracao_meses ?? "")} onChangeText={(v) => setForm({ ...form, duracao_meses: v })} keyboardType="numeric" />
        <Input label="Data fim estimada" value={form.data_fim_estimada || ""} onChangeText={(v) => setForm({ ...form, data_fim_estimada: v })} placeholder="2025-09-15" />
        <Input label="Valor aquisição (€)" value={String(form.valor_aquisicao ?? "")} onChangeText={(v) => setForm({ ...form, valor_aquisicao: v })} keyboardType="decimal-pad" />
        <Input label="Valor venda estimado (€)" value={String(form.valor_venda_estimado ?? "")} onChangeText={(v) => setForm({ ...form, valor_venda_estimado: v })} keyboardType="decimal-pad" />
        <Input label="Comissão imobiliária (%)" value={String(form.comissao_imobiliaria ?? "")} onChangeText={(v) => setForm({ ...form, comissao_imobiliaria: v })} keyboardType="decimal-pad" />
        <Input label="Margem alvo (%)" value={String(form.margem_alvo ?? "")} onChangeText={(v) => setForm({ ...form, margem_alvo: v })} keyboardType="decimal-pad" />
        <Select label="Estado" value={form.estado || "planeamento"} onChange={(v) => setForm({ ...form, estado: v })} options={ESTADOS} />
        <Input label="Observações" value={form.observacoes || ""} onChangeText={(v) => setForm({ ...form, observacoes: v })} multiline numberOfLines={3} />
        <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
          {detail?.id && (
            <Button title="Eliminar" variant="danger" onPress={() => setConfirmDel(true)} testID="obra-delete" />
          )}
          <View style={{ flex: 1 }} />
          <Button title="Cancelar" variant="secondary" onPress={() => setDetail(undefined)} />
          <Button title="Guardar" onPress={save} loading={saving} testID="obra-save" />
        </View>
      </Sheet>
      <ConfirmDialog
        visible={confirmDel}
        title="Eliminar obra"
        message="Tem a certeza? Esta acção é irreversível."
        onConfirm={remove}
        onClose={() => setConfirmDel(false)}
      />
    </>
  );
}
