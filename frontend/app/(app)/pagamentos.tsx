import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useTheme } from "../../src/theme/ThemeProvider";
import { TText, Button, Input, Select, Sheet, ConfirmDialog } from "../../src/components/ui";
import { ListScreen } from "../../src/components/ListScreen";
import { apiGet, apiPost, apiPut, apiDel } from "../../src/api/client";
import { eur, ptDate } from "../../src/utils/format";

type Pagamento = {
  id: string; fatura_id: string; data_pagamento?: string; valor?: number;
  metodo?: string; referencia?: string; observacoes?: string;
};

const METODOS = [
  { value: "transferencia", label: "Transferência" },
  { value: "mbway", label: "MBWay" },
  { value: "cheque", label: "Cheque" },
  { value: "numerario", label: "Numerário" },
  { value: "cartao", label: "Cartão" },
];

export default function PagamentosScreen() {
  const { colors } = useTheme();
  const [detail, setDetail] = useState<Pagamento | null | undefined>(undefined);
  const [form, setForm] = useState<any>({});
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [faturas, setFaturas] = useState<any[]>([]);
  const fatOpts = faturas.map((f) => ({ value: f.id, label: `${f.numero} · ${eur(f.total)}` }));
  const fatMap = Object.fromEntries(faturas.map((f) => [f.id, f.numero]));

  useEffect(() => {
    apiGet<any[]>("/faturas").then(setFaturas);
  }, []);

  useEffect(() => {
    if (detail === undefined) return;
    setForm(detail || { fatura_id: faturas[0]?.id || "", valor: "0", metodo: "transferencia", data_pagamento: "" });
  }, [detail]);

  const save = async () => {
    setSaving(true);
    try {
      const payload = { ...form, valor: parseFloat(form.valor || 0) };
      if (detail?.id) await apiPut(`/pagamentos/${detail.id}`, payload);
      else await apiPost("/pagamentos", payload);
      setDetail(undefined);
      setReload((r) => r + 1);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Erro");
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!detail?.id) return;
    await apiDel(`/pagamentos/${detail.id}`);
    setConfirmDel(false); setDetail(undefined); setReload((r) => r + 1);
  };

  return (
    <>
      <ListScreen<Pagamento>
        title="Pagamentos"
        endpoint="/pagamentos"
        testIdPrefix="pagamentos"
        addLabel="Novo pagamento"
        searchFields={["referencia", "observacoes"] as any}
        onOpenDetail={(i) => setDetail(i)}
        reloadToken={reload}
        renderItem={(item) => (
          <View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <View style={{ flex: 1 }}>
                <TText variant="h4">Fatura {fatMap[item.fatura_id] || "—"}</TText>
                <TText variant="tiny" color={colors.textMuted}>{ptDate(item.data_pagamento)} · {item.metodo}</TText>
              </View>
              <TText variant="mono" style={{ fontSize: 16, color: colors.success }}>{eur(item.valor)}</TText>
            </View>
            {!!item.referencia && <TText variant="small" color={colors.textSecondary} style={{ marginTop: 4 }}>Ref: {item.referencia}</TText>}
          </View>
        )}
      />
      <Sheet visible={detail !== undefined} onClose={() => setDetail(undefined)} title={detail ? "Editar pagamento" : "Novo pagamento"}>
        <Select label="Fatura *" value={form.fatura_id || ""} onChange={(v) => setForm({ ...form, fatura_id: v })} options={fatOpts} />
        <Input label="Data pagamento" value={form.data_pagamento || ""} onChangeText={(v) => setForm({ ...form, data_pagamento: v })} placeholder="2025-04-10" />
        <Input label="Valor (€) *" value={String(form.valor ?? "")} onChangeText={(v) => setForm({ ...form, valor: v })} keyboardType="decimal-pad" />
        <Select label="Método" value={form.metodo || "transferencia"} onChange={(v) => setForm({ ...form, metodo: v })} options={METODOS} />
        <Input label="Referência" value={form.referencia || ""} onChangeText={(v) => setForm({ ...form, referencia: v })} />
        <Input label="Observações" value={form.observacoes || ""} onChangeText={(v) => setForm({ ...form, observacoes: v })} multiline numberOfLines={2} />
        <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
          {detail?.id && <Button title="Eliminar" variant="danger" onPress={() => setConfirmDel(true)} />}
          <View style={{ flex: 1 }} />
          <Button title="Cancelar" variant="secondary" onPress={() => setDetail(undefined)} />
          <Button title="Guardar" onPress={save} loading={saving} />
        </View>
      </Sheet>
      <ConfirmDialog visible={confirmDel} title="Eliminar pagamento" message="Esta acção é irreversível." onConfirm={remove} onClose={() => setConfirmDel(false)} />
    </>
  );
}
