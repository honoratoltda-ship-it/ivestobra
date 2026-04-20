import React, { useEffect, useState } from "react";
import { View, TouchableOpacity, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../src/theme/ThemeProvider";
import { TText, Button, Input, Select, Sheet, ConfirmDialog, Card } from "../../src/components/ui";
import { ListScreen, EstadoBadge } from "../../src/components/ListScreen";
import { FilePicker } from "../../src/components/FilePicker";
import { apiGet, apiPost, apiPut, apiDel } from "../../src/api/client";
import { eur } from "../../src/utils/format";

type Item = { descricao: string; quantidade: number; unidade: string; preco_unitario: number; subtotal: number };
type Orcamento = {
  id: string; obra_id: string; fornecedor_id?: string; titulo: string;
  estado?: string; valor_total?: number; prazo_dias?: number;
  condicoes_pagamento?: string; notas?: string; itens?: Item[];
};

const ESTADOS = [
  { value: "pendente", label: "Pendente" },
  { value: "aprovado", label: "Aprovado" },
  { value: "rejeitado", label: "Rejeitado" },
];

export default function OrcamentosScreen() {
  const { colors } = useTheme();
  const [detail, setDetail] = useState<Orcamento | null | undefined>(undefined);
  const [form, setForm] = useState<any>({});
  const [itens, setItens] = useState<Item[]>([]);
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
    const d = detail || { obra_id: obras[0]?.value || "", titulo: "", estado: "pendente", valor_total: 0, prazo_dias: 30, condicoes_pagamento: "", notas: "", itens: [] };
    setForm(d);
    setItens((d as any).itens || []);
  }, [detail]);

  const obraMap = Object.fromEntries(obras.map((o) => [o.value, o.label]));
  const total = itens.reduce((s, i) => s + Number(i.subtotal || 0), 0);

  const updItem = (idx: number, key: keyof Item, val: any) => {
    const arr = [...itens];
    (arr[idx] as any)[key] = val;
    if (key === "quantidade" || key === "preco_unitario") {
      arr[idx].subtotal = (parseFloat(String(arr[idx].quantidade)) || 0) * (parseFloat(String(arr[idx].preco_unitario)) || 0);
    }
    setItens(arr);
  };
  const addItem = () => setItens([...itens, { descricao: "", quantidade: 1, unidade: "un", preco_unitario: 0, subtotal: 0 }]);
  const delItem = (idx: number) => setItens(itens.filter((_, i) => i !== idx));

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        ...form,
        prazo_dias: parseInt(form.prazo_dias || 0) || 0,
        valor_total: total,
        itens: itens.map((i) => ({
          ...i,
          quantidade: parseFloat(String(i.quantidade)) || 0,
          preco_unitario: parseFloat(String(i.preco_unitario)) || 0,
          subtotal: parseFloat(String(i.subtotal)) || 0,
        })),
      };
      if (!payload.fornecedor_id) delete payload.fornecedor_id;
      if (detail?.id) await apiPut(`/orcamentos/${detail.id}`, payload);
      else await apiPost("/orcamentos", payload);
      setDetail(undefined);
      setReload((r) => r + 1);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Erro");
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!detail?.id) return;
    await apiDel(`/orcamentos/${detail.id}`);
    setConfirmDel(false); setDetail(undefined); setReload((r) => r + 1);
  };

  return (
    <>
      <ListScreen<Orcamento>
        title="Orçamentos"
        endpoint="/orcamentos"
        testIdPrefix="orcamentos"
        addLabel="Novo orçamento"
        searchFields={["titulo"] as any}
        filterStates={ESTADOS}
        onOpenDetail={(i) => setDetail(i)}
        reloadToken={reload}
        renderItem={(item) => (
          <View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
              <View style={{ flex: 1 }}>
                <TText variant="h4" numberOfLines={1}>{item.titulo}</TText>
                <TText variant="tiny" color={colors.textMuted}>{obraMap[item.obra_id] || "—"}</TText>
              </View>
              <EstadoBadge estado={item.estado || "pendente"} />
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8 }}>
              <TText variant="tiny" color={colors.textSecondary}>{item.itens?.length || 0} itens · {item.prazo_dias || 0} dias</TText>
              <TText variant="mono" style={{ fontSize: 16, color: colors.primary }}>{eur(item.valor_total)}</TText>
            </View>
          </View>
        )}
      />
      <Sheet visible={detail !== undefined} onClose={() => setDetail(undefined)} title={detail ? "Editar orçamento" : "Novo orçamento"}>
        <Select label="Obra *" value={form.obra_id || ""} onChange={(v) => setForm({ ...form, obra_id: v })} options={obras} />
        <Select label="Fornecedor" value={form.fornecedor_id || ""} onChange={(v) => setForm({ ...form, fornecedor_id: v })} options={forns} />
        <Input label="Título *" value={form.titulo || ""} onChangeText={(v) => setForm({ ...form, titulo: v })} />
        <Select label="Estado" value={form.estado || "pendente"} onChange={(v) => setForm({ ...form, estado: v })} options={ESTADOS} />
        <Input label="Prazo (dias)" value={String(form.prazo_dias ?? "")} onChangeText={(v) => setForm({ ...form, prazo_dias: v })} keyboardType="numeric" />
        <Input label="Condições de pagamento" value={form.condicoes_pagamento || ""} onChangeText={(v) => setForm({ ...form, condicoes_pagamento: v })} />

        <View style={{ marginTop: 8, marginBottom: 12 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <TText variant="h4">Itens</TText>
            <Button title="Adicionar" size="sm" icon="add" onPress={addItem} />
          </View>
          {itens.length === 0 && <TText variant="small" color={colors.textSecondary}>Sem itens. Adicione pelo menos um.</TText>}
          {itens.map((it, idx) => (
            <Card key={idx} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
                <TText variant="label" color={colors.textSecondary}>Item {idx + 1}</TText>
                <TouchableOpacity onPress={() => delItem(idx)}>
                  <Ionicons name="trash-outline" size={18} color={colors.error} />
                </TouchableOpacity>
              </View>
              <Input label="Descrição" value={it.descricao} onChangeText={(v) => updItem(idx, "descricao", v)} />
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}><Input label="Qtd" value={String(it.quantidade)} onChangeText={(v) => updItem(idx, "quantidade", v)} keyboardType="decimal-pad" /></View>
                <View style={{ flex: 1 }}><Input label="Un." value={it.unidade} onChangeText={(v) => updItem(idx, "unidade", v)} /></View>
                <View style={{ flex: 1.5 }}><Input label="Preço un (€)" value={String(it.preco_unitario)} onChangeText={(v) => updItem(idx, "preco_unitario", v)} keyboardType="decimal-pad" /></View>
              </View>
              <TText variant="small" color={colors.textSecondary} style={{ marginTop: 4 }}>Subtotal: {eur(it.subtotal)}</TText>
            </Card>
          ))}
          <View style={{ alignItems: "flex-end", marginTop: 8 }}>
            <TText variant="label" color={colors.textSecondary}>Total</TText>
            <TText variant="mono" style={{ fontSize: 20, color: colors.primary }}>{eur(total)}</TText>
          </View>
        </View>

        <Input label="Notas" value={form.notas || ""} onChangeText={(v) => setForm({ ...form, notas: v })} multiline numberOfLines={3} />
        <FilePicker
          label="Anexo do orçamento"
          value={form.anexo_base64}
          fileName={form.anexo_nome}
          onChange={(b64, nome) => setForm({ ...form, anexo_base64: b64, anexo_nome: nome })}
          testID="orcamento-anexo"
        />
        <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
          {detail?.id && <Button title="Eliminar" variant="danger" onPress={() => setConfirmDel(true)} />}
          <View style={{ flex: 1 }} />
          <Button title="Cancelar" variant="secondary" onPress={() => setDetail(undefined)} />
          <Button title="Guardar" onPress={save} loading={saving} />
        </View>
      </Sheet>
      <ConfirmDialog visible={confirmDel} title="Eliminar orçamento" message="Esta acção é irreversível." onConfirm={remove} onClose={() => setConfirmDel(false)} />
    </>
  );
}
