import React, { useState, useEffect } from "react";
import { View } from "react-native";
import { useTheme } from "../../src/theme/ThemeProvider";
import { TText, Button, Input, Select, Sheet, ConfirmDialog, Badge } from "../../src/components/ui";
import { ListScreen } from "../../src/components/ListScreen";
import { apiPost, apiPut, apiDel } from "../../src/api/client";

type Fornecedor = {
  id: string; nome: string; nif?: string; contacto_pessoa?: string;
  email?: string; telefone?: string; morada?: string; categoria?: string;
  prazo_entrega_dias?: number; condicoes_pagamento?: string;
  avaliacao?: number; notas?: string;
};

const CATEGORIAS = [
  "construcao", "eletricidade", "canalizacao", "carpintaria", "pintura",
  "revestimentos", "materiais", "projeto", "licencas", "outros",
].map((v) => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }));

export default function FornecedoresScreen() {
  const { colors } = useTheme();
  const [detail, setDetail] = useState<Fornecedor | null | undefined>(undefined);
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [form, setForm] = useState<any>({});

  useEffect(() => {
    if (detail === undefined) return;
    setForm(detail || { nome: "", nif: "", email: "", telefone: "", categoria: "construcao", prazo_entrega_dias: "30", avaliacao: "0" });
  }, [detail]);

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        ...form,
        prazo_entrega_dias: parseInt(form.prazo_entrega_dias || 0) || 0,
        avaliacao: parseFloat(form.avaliacao || 0),
      };
      if (detail?.id) await apiPut(`/fornecedores/${detail.id}`, payload);
      else await apiPost("/fornecedores", payload);
      setDetail(undefined);
      setReload((r) => r + 1);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Erro ao guardar");
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!detail?.id) return;
    await apiDel(`/fornecedores/${detail.id}`);
    setConfirmDel(false);
    setDetail(undefined);
    setReload((r) => r + 1);
  };

  return (
    <>
      <ListScreen<Fornecedor>
        title="Fornecedores"
        endpoint="/fornecedores"
        testIdPrefix="fornecedores"
        addLabel="Novo"
        searchFields={["nome", "nif", "email", "categoria"] as any}
        onOpenDetail={(i) => setDetail(i)}
        reloadToken={reload}
        renderItem={(item) => (
          <View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
              <View style={{ flex: 1 }}>
                <TText variant="h4" numberOfLines={1}>{item.nome}</TText>
                {!!item.nif && <TText variant="tiny" color={colors.textMuted}>NIF {item.nif}</TText>}
              </View>
              {!!item.categoria && <Badge label={item.categoria} />}
            </View>
            <View style={{ flexDirection: "row", gap: 14, marginTop: 8, flexWrap: "wrap" }}>
              {!!item.email && <TText variant="small" color={colors.textSecondary}>✉ {item.email}</TText>}
              {!!item.telefone && <TText variant="small" color={colors.textSecondary}>☎ {item.telefone}</TText>}
              {item.avaliacao ? <TText variant="small" color={colors.warning}>★ {item.avaliacao.toFixed(1)}</TText> : null}
            </View>
          </View>
        )}
      />
      <Sheet visible={detail !== undefined} onClose={() => setDetail(undefined)} title={detail ? "Editar fornecedor" : "Novo fornecedor"}>
        <Input label="Nome *" value={form.nome || ""} onChangeText={(v) => setForm({ ...form, nome: v })} testID="forn-nome" />
        <Input label="NIF" value={form.nif || ""} onChangeText={(v) => setForm({ ...form, nif: v })} keyboardType="numeric" />
        <Input label="Pessoa de contacto" value={form.contacto_pessoa || ""} onChangeText={(v) => setForm({ ...form, contacto_pessoa: v })} />
        <Input label="Email" value={form.email || ""} onChangeText={(v) => setForm({ ...form, email: v })} keyboardType="email-address" />
        <Input label="Telefone" value={form.telefone || ""} onChangeText={(v) => setForm({ ...form, telefone: v })} keyboardType="phone-pad" />
        <Input label="Morada" value={form.morada || ""} onChangeText={(v) => setForm({ ...form, morada: v })} />
        <Select label="Categoria" value={form.categoria || "construcao"} onChange={(v) => setForm({ ...form, categoria: v })} options={CATEGORIAS} />
        <Input label="Prazo de entrega (dias)" value={String(form.prazo_entrega_dias ?? "")} onChangeText={(v) => setForm({ ...form, prazo_entrega_dias: v })} keyboardType="numeric" />
        <Input label="Condições de pagamento" value={form.condicoes_pagamento || ""} onChangeText={(v) => setForm({ ...form, condicoes_pagamento: v })} />
        <Input label="Avaliação (0-5)" value={String(form.avaliacao ?? "")} onChangeText={(v) => setForm({ ...form, avaliacao: v })} keyboardType="decimal-pad" />
        <Input label="Notas" value={form.notas || ""} onChangeText={(v) => setForm({ ...form, notas: v })} multiline numberOfLines={3} />
        <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
          {detail?.id && <Button title="Eliminar" variant="danger" onPress={() => setConfirmDel(true)} />}
          <View style={{ flex: 1 }} />
          <Button title="Cancelar" variant="secondary" onPress={() => setDetail(undefined)} />
          <Button title="Guardar" onPress={save} loading={saving} testID="forn-save" />
        </View>
      </Sheet>
      <ConfirmDialog visible={confirmDel} title="Eliminar fornecedor" message="Esta acção é irreversível." onConfirm={remove} onClose={() => setConfirmDel(false)} />
    </>
  );
}
