import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useTheme } from "../../src/theme/ThemeProvider";
import { TText, Button, Input, Select, Sheet, ConfirmDialog } from "../../src/components/ui";
import { ListScreen, EstadoBadge } from "../../src/components/ListScreen";
import { FilePicker } from "../../src/components/FilePicker";
import { apiGet, apiPost, apiPut, apiDel } from "../../src/api/client";
import { eur, ptDate } from "../../src/utils/format";

type Fatura = {
  id: string; obra_id: string; fase_id?: string; fornecedor_id?: string;
  numero: string; data_emissao?: string; data_vencimento?: string;
  subtotal?: number; iva?: number; total?: number; estado?: string; notas?: string;
};

const ESTADOS = [
  { value: "pendente", label: "Pendente" },
  { value: "pago", label: "Pago" },
  { value: "vencido", label: "Vencido" },
  { value: "parcial", label: "Parcial" },
];

export default function FaturasScreen() {
  const { colors } = useTheme();
  const [detail, setDetail] = useState<Fatura | null | undefined>(undefined);
  const [form, setForm] = useState<any>({});
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [obras, setObras] = useState<{ value: string; label: string }[]>([]);
  const [forns, setForns] = useState<{ value: string; label: string }[]>([]);

  useEffect(() => {
    apiGet<any[]>("/obras").then((r) => setObras(r.map((o) => ({ value: o.id, label: o.nome }))));
    apiGet<any[]>("/fornecedores").then((r) => setForns([{ value: "", label: "— Nenhum —" }, ...r.map((f) => ({ value: f.id, label: f.nome }))]));
  }, []);

  useEffect(() => {
    if (detail === undefined) return;
    setForm(detail || { obra_id: obras[0]?.value || "", numero: "", estado: "pendente", subtotal: "0", iva: "0", total: "0" });
  }, [detail]);

  const obraMap = Object.fromEntries(obras.map((o) => [o.value, o.label]));

  const save = async () => {
    setSaving(true);
    try {
      const sub = parseFloat(form.subtotal || 0);
      const iva = parseFloat(form.iva || 0);
      const total = parseFloat(form.total || 0) || (sub + iva);
      const payload = { ...form, subtotal: sub, iva, total };
      if (!payload.fornecedor_id) delete payload.fornecedor_id;
      if (!payload.fase_id) delete payload.fase_id;
      if (detail?.id) await apiPut(`/faturas/${detail.id}`, payload);
      else await apiPost("/faturas", payload);
      setDetail(undefined);
      setReload((r) => r + 1);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Erro");
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!detail?.id) return;
    await apiDel(`/faturas/${detail.id}`);
    setConfirmDel(false); setDetail(undefined); setReload((r) => r + 1);
  };

  return (
    <>
      <ListScreen<Fatura>
        title="Faturas"
        endpoint="/faturas"
        testIdPrefix="faturas"
        addLabel="Nova fatura"
        searchFields={["numero"] as any}
        filterStates={ESTADOS}
        onOpenDetail={(i) => setDetail(i)}
        reloadToken={reload}
        renderItem={(item) => (
          <View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
              <View style={{ flex: 1 }}>
                <TText variant="h4">{item.numero}</TText>
                <TText variant="tiny" color={colors.textMuted}>{obraMap[item.obra_id] || "—"}</TText>
              </View>
              <EstadoBadge estado={item.estado || "pendente"} />
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8 }}>
              <View>
                <TText variant="tiny" color={colors.textMuted}>Vencimento</TText>
                <TText variant="small">{ptDate(item.data_vencimento)}</TText>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <TText variant="tiny" color={colors.textMuted}>Total</TText>
                <TText variant="mono" style={{ fontSize: 16, color: colors.primary }}>{eur(item.total)}</TText>
              </View>
            </View>
          </View>
        )}
      />
      <Sheet visible={detail !== undefined} onClose={() => setDetail(undefined)} title={detail ? "Editar fatura" : "Nova fatura"}>
        <Select label="Obra *" value={form.obra_id || ""} onChange={(v) => setForm({ ...form, obra_id: v })} options={obras} />
        <Select label="Fornecedor" value={form.fornecedor_id || ""} onChange={(v) => setForm({ ...form, fornecedor_id: v })} options={forns} />
        <Input label="Número *" value={form.numero || ""} onChangeText={(v) => setForm({ ...form, numero: v })} />
        <Input label="Data emissão (aaaa-mm-dd)" value={form.data_emissao || ""} onChangeText={(v) => setForm({ ...form, data_emissao: v })} />
        <Input label="Data vencimento" value={form.data_vencimento || ""} onChangeText={(v) => setForm({ ...form, data_vencimento: v })} />
        <Input label="Subtotal (€)" value={String(form.subtotal ?? "")} onChangeText={(v) => setForm({ ...form, subtotal: v })} keyboardType="decimal-pad" />
        <Input label="IVA (€)" value={String(form.iva ?? "")} onChangeText={(v) => setForm({ ...form, iva: v })} keyboardType="decimal-pad" />
        <Input label="Total (€)" value={String(form.total ?? "")} onChangeText={(v) => setForm({ ...form, total: v })} keyboardType="decimal-pad" />
        <Select label="Estado" value={form.estado || "pendente"} onChange={(v) => setForm({ ...form, estado: v })} options={ESTADOS} />
        <FilePicker
          label="Anexo da fatura"
          value={form.anexo_base64}
          fileName={form.anexo_nome}
          onChange={(b64, nome) => setForm({ ...form, anexo_base64: b64, anexo_nome: nome })}
          testID="fatura-anexo"
        />
        <Input label="Notas" value={form.notas || ""} onChangeText={(v) => setForm({ ...form, notas: v })} multiline numberOfLines={2} />
        <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
          {detail?.id && <Button title="Eliminar" variant="danger" onPress={() => setConfirmDel(true)} />}
          <View style={{ flex: 1 }} />
          <Button title="Cancelar" variant="secondary" onPress={() => setDetail(undefined)} />
          <Button title="Guardar" onPress={save} loading={saving} />
        </View>
      </Sheet>
      <ConfirmDialog visible={confirmDel} title="Eliminar fatura" message="Esta acção é irreversível." onConfirm={remove} onClose={() => setConfirmDel(false)} />
    </>
  );
}
