import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useTheme } from "../../src/theme/ThemeProvider";
import { TText, Button, Input, Select, Sheet, ConfirmDialog, Badge } from "../../src/components/ui";
import { ListScreen } from "../../src/components/ListScreen";
import { apiGet, apiPost, apiPut, apiDel } from "../../src/api/client";
import { eur, ptDate, CATEGORIA_DESPESA_LABELS } from "../../src/utils/format";

type Despesa = {
  id: string; obra_id: string; categoria: string; descricao: string;
  valor?: number; data?: string; notas?: string;
};

const CATEGORIAS = Object.entries(CATEGORIA_DESPESA_LABELS).map(([v, l]) => ({ value: v, label: l }));

export default function CustosScreen() {
  const { colors } = useTheme();
  const [detail, setDetail] = useState<Despesa | null | undefined>(undefined);
  const [form, setForm] = useState<any>({});
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [obras, setObras] = useState<{ value: string; label: string }[]>([]);

  useEffect(() => {
    apiGet<any[]>("/obras").then((r) => setObras(r.map((o) => ({ value: o.id, label: o.nome }))));
  }, []);

  useEffect(() => {
    if (detail === undefined) return;
    setForm(detail || { obra_id: obras[0]?.value || "", categoria: "materiais", descricao: "", valor: "0", data: "" });
  }, [detail]);

  const obraMap = Object.fromEntries(obras.map((o) => [o.value, o.label]));

  const save = async () => {
    setSaving(true);
    try {
      const payload = { ...form, valor: parseFloat(form.valor || 0) };
      if (detail?.id) await apiPut(`/despesas/${detail.id}`, payload);
      else await apiPost("/despesas", payload);
      setDetail(undefined);
      setReload((r) => r + 1);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Erro");
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!detail?.id) return;
    await apiDel(`/despesas/${detail.id}`);
    setConfirmDel(false); setDetail(undefined); setReload((r) => r + 1);
  };

  return (
    <>
      <ListScreen<Despesa>
        title="Custos"
        endpoint="/despesas"
        testIdPrefix="custos"
        addLabel="Novo custo"
        searchFields={["descricao", "categoria"] as any}
        onOpenDetail={(i) => setDetail(i)}
        reloadToken={reload}
        renderItem={(item) => (
          <View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <View style={{ flex: 1 }}>
                <TText variant="h4" numberOfLines={1}>{item.descricao}</TText>
                <TText variant="tiny" color={colors.textMuted}>{obraMap[item.obra_id] || "—"} · {ptDate(item.data)}</TText>
              </View>
              <TText variant="mono" style={{ fontSize: 16, color: colors.accent }}>{eur(item.valor)}</TText>
            </View>
            <View style={{ marginTop: 6 }}>
              <Badge label={CATEGORIA_DESPESA_LABELS[item.categoria] || item.categoria} />
            </View>
          </View>
        )}
      />
      <Sheet visible={detail !== undefined} onClose={() => setDetail(undefined)} title={detail ? "Editar custo" : "Novo custo"}>
        <Select label="Obra *" value={form.obra_id || ""} onChange={(v) => setForm({ ...form, obra_id: v })} options={obras} />
        <Select label="Categoria *" value={form.categoria || "materiais"} onChange={(v) => setForm({ ...form, categoria: v })} options={CATEGORIAS} />
        <Input label="Descrição *" value={form.descricao || ""} onChangeText={(v) => setForm({ ...form, descricao: v })} />
        <Input label="Valor (€) *" value={String(form.valor ?? "")} onChangeText={(v) => setForm({ ...form, valor: v })} keyboardType="decimal-pad" />
        <Input label="Data" value={form.data || ""} onChangeText={(v) => setForm({ ...form, data: v })} placeholder="2025-04-15" />
        <Input label="Notas" value={form.notas || ""} onChangeText={(v) => setForm({ ...form, notas: v })} multiline numberOfLines={2} />
        <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
          {detail?.id && <Button title="Eliminar" variant="danger" onPress={() => setConfirmDel(true)} />}
          <View style={{ flex: 1 }} />
          <Button title="Cancelar" variant="secondary" onPress={() => setDetail(undefined)} />
          <Button title="Guardar" onPress={save} loading={saving} />
        </View>
      </Sheet>
      <ConfirmDialog visible={confirmDel} title="Eliminar custo" message="Esta acção é irreversível." onConfirm={remove} onClose={() => setConfirmDel(false)} />
    </>
  );
}
