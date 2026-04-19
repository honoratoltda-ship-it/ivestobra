import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useTheme } from "../../src/theme/ThemeProvider";
import { TText, Button, Input, Select, Sheet, ConfirmDialog } from "../../src/components/ui";
import { ListScreen, EstadoBadge } from "../../src/components/ListScreen";
import { apiGet, apiPost, apiPut, apiDel } from "../../src/api/client";
import { eur, ptDate, FASE_NOMES } from "../../src/utils/format";

type Fase = {
  id: string; obra_id: string; nome: string;
  orcamento_previsto?: number; custo_real?: number;
  data_inicio?: string; data_fim_prevista?: string; data_fim_real?: string;
  fornecedor_id?: string; percentagem?: number; notas?: string; estado?: string;
};

const ESTADOS = [
  { value: "pendente", label: "Pendente" },
  { value: "em_curso", label: "Em curso" },
  { value: "concluida", label: "Concluída" },
  { value: "atrasada", label: "Atrasada" },
];

export default function FasesScreen() {
  const { colors } = useTheme();
  const [detail, setDetail] = useState<Fase | null | undefined>(undefined);
  const [form, setForm] = useState<any>({});
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [obras, setObras] = useState<{ value: string; label: string }[]>([]);
  const [fornOpts, setFornOpts] = useState<{ value: string; label: string }[]>([]);

  useEffect(() => {
    apiGet<any[]>("/obras").then((r) => setObras(r.map((o) => ({ value: o.id, label: o.nome }))));
    apiGet<any[]>("/fornecedores").then((r) => setFornOpts([{ value: "", label: "— Nenhum —" }, ...r.map((f) => ({ value: f.id, label: f.nome }))]));
  }, []);

  useEffect(() => {
    if (detail === undefined) return;
    setForm(detail || {
      obra_id: obras[0]?.value || "", nome: "Demolição",
      orcamento_previsto: "", custo_real: "0", percentagem: "0", estado: "pendente",
    });
  }, [detail]);

  const obraMap = Object.fromEntries(obras.map((o) => [o.value, o.label]));

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        ...form,
        orcamento_previsto: parseFloat(form.orcamento_previsto || 0),
        custo_real: parseFloat(form.custo_real || 0),
        percentagem: parseFloat(form.percentagem || 0),
      };
      if (!payload.fornecedor_id) delete payload.fornecedor_id;
      if (detail?.id) await apiPut(`/fases/${detail.id}`, payload);
      else await apiPost("/fases", payload);
      setDetail(undefined);
      setReload((r) => r + 1);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Erro ao guardar");
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!detail?.id) return;
    await apiDel(`/fases/${detail.id}`);
    setConfirmDel(false);
    setDetail(undefined);
    setReload((r) => r + 1);
  };

  return (
    <>
      <ListScreen<Fase>
        title="Fases"
        endpoint="/fases"
        testIdPrefix="fases"
        addLabel="Nova fase"
        searchFields={["nome"] as any}
        filterStates={ESTADOS}
        onOpenDetail={(i) => setDetail(i)}
        reloadToken={reload}
        renderItem={(item) => {
          const derrapagem = (item.custo_real || 0) > (item.orcamento_previsto || 0) * 1.05;
          return (
            <View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                <View style={{ flex: 1 }}>
                  <TText variant="h4">{item.nome}</TText>
                  <TText variant="tiny" color={colors.textMuted}>{obraMap[item.obra_id] || "—"}</TText>
                </View>
                <EstadoBadge estado={item.estado || "pendente"} />
              </View>
              <View style={{ height: 6, backgroundColor: colors.surfaceAlt, borderRadius: 3, marginVertical: 6 }}>
                <View style={{ width: `${Math.min(item.percentagem || 0, 100)}%`, height: 6, backgroundColor: colors.primary, borderRadius: 3 }} />
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
                <TText variant="tiny" color={colors.textSecondary}>{item.percentagem || 0}% concluído</TText>
                <TText variant="tiny" color={colors.textMuted}>Até {ptDate(item.data_fim_prevista)}</TText>
              </View>
              <View style={{ flexDirection: "row", gap: 14, marginTop: 6 }}>
                <View>
                  <TText variant="tiny" color={colors.textMuted}>Previsto</TText>
                  <TText variant="mono" style={{ fontSize: 13 }}>{eur(item.orcamento_previsto)}</TText>
                </View>
                <View>
                  <TText variant="tiny" color={colors.textMuted}>Real</TText>
                  <TText variant="mono" style={{ fontSize: 13, color: derrapagem ? colors.error : colors.textPrimary }}>{eur(item.custo_real)}</TText>
                </View>
              </View>
            </View>
          );
        }}
      />
      <Sheet visible={detail !== undefined} onClose={() => setDetail(undefined)} title={detail ? "Editar fase" : "Nova fase"}>
        <Select label="Obra *" value={form.obra_id || ""} onChange={(v) => setForm({ ...form, obra_id: v })} options={obras} />
        <Select label="Fase *" value={form.nome || "Demolição"} onChange={(v) => setForm({ ...form, nome: v })} options={FASE_NOMES.map((n) => ({ value: n, label: n }))} />
        <Input label="Orçamento previsto (€)" value={String(form.orcamento_previsto ?? "")} onChangeText={(v) => setForm({ ...form, orcamento_previsto: v })} keyboardType="decimal-pad" />
        <Input label="Custo real (€)" value={String(form.custo_real ?? "")} onChangeText={(v) => setForm({ ...form, custo_real: v })} keyboardType="decimal-pad" />
        <Input label="Data início" value={form.data_inicio || ""} onChangeText={(v) => setForm({ ...form, data_inicio: v })} placeholder="2025-01-01" />
        <Input label="Data fim prevista" value={form.data_fim_prevista || ""} onChangeText={(v) => setForm({ ...form, data_fim_prevista: v })} placeholder="2025-02-01" />
        <Input label="Data fim real" value={form.data_fim_real || ""} onChangeText={(v) => setForm({ ...form, data_fim_real: v })} />
        <Select label="Fornecedor responsável" value={form.fornecedor_id || ""} onChange={(v) => setForm({ ...form, fornecedor_id: v })} options={fornOpts} />
        <Input label="% Concluída" value={String(form.percentagem ?? "")} onChangeText={(v) => setForm({ ...form, percentagem: v })} keyboardType="decimal-pad" />
        <Select label="Estado" value={form.estado || "pendente"} onChange={(v) => setForm({ ...form, estado: v })} options={ESTADOS} />
        <Input label="Notas" value={form.notas || ""} onChangeText={(v) => setForm({ ...form, notas: v })} multiline numberOfLines={3} />
        <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
          {detail?.id && <Button title="Eliminar" variant="danger" onPress={() => setConfirmDel(true)} />}
          <View style={{ flex: 1 }} />
          <Button title="Cancelar" variant="secondary" onPress={() => setDetail(undefined)} />
          <Button title="Guardar" onPress={save} loading={saving} />
        </View>
      </Sheet>
      <ConfirmDialog visible={confirmDel} title="Eliminar fase" message="Esta acção é irreversível." onConfirm={remove} onClose={() => setConfirmDel(false)} />
    </>
  );
}
