import React, { useEffect, useState } from "react";
import { View, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../src/theme/ThemeProvider";
import { TText, Button, Input, Select, Sheet, ConfirmDialog, Card, Badge } from "../../src/components/ui";
import { ListScreen, EstadoBadge } from "../../src/components/ListScreen";
import { apiGet, apiPost, apiPut, apiDel } from "../../src/api/client";
import { eur } from "../../src/utils/format";

type Proposta = { fornecedor_id: string; preco: number; prazo_dias: number; condicoes?: string; observacoes?: string };
type Cotacao = {
  id: string; obra_id: string; fase_id?: string; titulo: string;
  descricao?: string; propostas?: Proposta[]; estado?: string;
};

const ESTADOS = [
  { value: "aberta", label: "Aberta" },
  { value: "fechada", label: "Fechada" },
];

export default function CotacoesScreen() {
  const { colors } = useTheme();
  const [detail, setDetail] = useState<Cotacao | null | undefined>(undefined);
  const [form, setForm] = useState<any>({});
  const [propostas, setPropostas] = useState<Proposta[]>([]);
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [obras, setObras] = useState<{ value: string; label: string }[]>([]);
  const [forns, setForns] = useState<any[]>([]);
  const fornOpts = forns.map((f) => ({ value: f.id, label: f.nome }));

  useEffect(() => {
    apiGet<any[]>("/obras").then((r) => setObras(r.map((o) => ({ value: o.id, label: o.nome }))));
    apiGet<any[]>("/fornecedores").then(setForns);
  }, []);

  useEffect(() => {
    if (detail === undefined) return;
    const d = detail || { obra_id: obras[0]?.value || "", titulo: "", descricao: "", propostas: [], estado: "aberta" };
    setForm(d);
    setPropostas((d as any).propostas || []);
  }, [detail]);

  const fornMap = Object.fromEntries(forns.map((f) => [f.id, f.nome]));
  const obraMap = Object.fromEntries(obras.map((o) => [o.value, o.label]));

  const precos = propostas.map((p) => Number(p.preco || 0)).filter((x) => x > 0);
  const menorPreco = precos.length ? Math.min(...precos) : 0;

  const updP = (idx: number, key: keyof Proposta, val: any) => {
    const arr = [...propostas];
    (arr[idx] as any)[key] = val;
    setPropostas(arr);
  };
  const addP = () => setPropostas([...propostas, { fornecedor_id: forns[0]?.id || "", preco: 0, prazo_dias: 30, condicoes: "", observacoes: "" }]);
  const delP = (idx: number) => setPropostas(propostas.filter((_, i) => i !== idx));

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        ...form,
        propostas: propostas.map((p) => ({
          ...p,
          preco: parseFloat(String(p.preco)) || 0,
          prazo_dias: parseInt(String(p.prazo_dias)) || 0,
        })),
      };
      if (detail?.id) await apiPut(`/cotacoes/${detail.id}`, payload);
      else await apiPost("/cotacoes", payload);
      setDetail(undefined);
      setReload((r) => r + 1);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Erro");
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!detail?.id) return;
    await apiDel(`/cotacoes/${detail.id}`);
    setConfirmDel(false); setDetail(undefined); setReload((r) => r + 1);
  };

  return (
    <>
      <ListScreen<Cotacao>
        title="Cotações"
        endpoint="/cotacoes"
        testIdPrefix="cotacoes"
        addLabel="Nova cotação"
        searchFields={["titulo", "descricao"] as any}
        filterStates={ESTADOS}
        onOpenDetail={(i) => setDetail(i)}
        reloadToken={reload}
        renderItem={(item) => {
          const p = (item.propostas || []).map((x) => Number(x.preco || 0)).filter((x) => x > 0);
          const min = p.length ? Math.min(...p) : 0;
          const max = p.length ? Math.max(...p) : 0;
          return (
            <View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                <View style={{ flex: 1 }}>
                  <TText variant="h4">{item.titulo}</TText>
                  <TText variant="tiny" color={colors.textMuted}>{obraMap[item.obra_id] || "—"}</TText>
                </View>
                <EstadoBadge estado={item.estado || "aberta"} />
              </View>
              <View style={{ flexDirection: "row", gap: 14, marginTop: 8 }}>
                <View>
                  <TText variant="tiny" color={colors.textMuted}>Propostas</TText>
                  <TText variant="mono" style={{ fontSize: 14 }}>{item.propostas?.length || 0}</TText>
                </View>
                {!!min && (
                  <View>
                    <TText variant="tiny" color={colors.textMuted}>Menor preço</TText>
                    <TText variant="mono" style={{ fontSize: 14, color: colors.success }}>{eur(min)}</TText>
                  </View>
                )}
                {!!max && max !== min && (
                  <View>
                    <TText variant="tiny" color={colors.textMuted}>Diferença</TText>
                    <TText variant="mono" style={{ fontSize: 14 }}>{(((max - min) / min) * 100).toFixed(1)}%</TText>
                  </View>
                )}
              </View>
            </View>
          );
        }}
      />
      <Sheet visible={detail !== undefined} onClose={() => setDetail(undefined)} title={detail ? "Editar cotação" : "Nova cotação"}>
        <Select label="Obra *" value={form.obra_id || ""} onChange={(v) => setForm({ ...form, obra_id: v })} options={obras} />
        <Input label="Título *" value={form.titulo || ""} onChangeText={(v) => setForm({ ...form, titulo: v })} />
        <Input label="Descrição" value={form.descricao || ""} onChangeText={(v) => setForm({ ...form, descricao: v })} multiline numberOfLines={2} />
        <Select label="Estado" value={form.estado || "aberta"} onChange={(v) => setForm({ ...form, estado: v })} options={ESTADOS} />

        <View style={{ marginTop: 8, marginBottom: 12 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <TText variant="h4">Propostas de fornecedores</TText>
            <Button title="Adicionar" size="sm" icon="add" onPress={addP} />
          </View>
          {propostas.map((p, idx) => {
            const isWinner = Number(p.preco) > 0 && Number(p.preco) === menorPreco;
            return (
              <Card key={idx} style={{ marginBottom: 8, borderColor: isWinner ? colors.success : colors.border, borderWidth: isWinner ? 2 : 1 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <TText variant="label" color={colors.textSecondary}>Proposta {idx + 1}</TText>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    {isWinner && <Badge label="Menor preço" bg="#E8F5E9" color={colors.success} />}
                    <TouchableOpacity onPress={() => delP(idx)}>
                      <Ionicons name="trash-outline" size={18} color={colors.error} />
                    </TouchableOpacity>
                  </View>
                </View>
                <Select label="Fornecedor" value={p.fornecedor_id} onChange={(v) => updP(idx, "fornecedor_id", v)} options={fornOpts} />
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <View style={{ flex: 1 }}><Input label="Preço (€)" value={String(p.preco)} onChangeText={(v) => updP(idx, "preco", v)} keyboardType="decimal-pad" /></View>
                  <View style={{ flex: 1 }}><Input label="Prazo (dias)" value={String(p.prazo_dias)} onChangeText={(v) => updP(idx, "prazo_dias", v)} keyboardType="numeric" /></View>
                </View>
                <Input label="Condições" value={p.condicoes || ""} onChangeText={(v) => updP(idx, "condicoes", v)} />
                <Input label="Observações" value={p.observacoes || ""} onChangeText={(v) => updP(idx, "observacoes", v)} multiline numberOfLines={2} />
              </Card>
            );
          })}
        </View>

        <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
          {detail?.id && <Button title="Eliminar" variant="danger" onPress={() => setConfirmDel(true)} />}
          <View style={{ flex: 1 }} />
          <Button title="Cancelar" variant="secondary" onPress={() => setDetail(undefined)} />
          <Button title="Guardar" onPress={save} loading={saving} />
        </View>
      </Sheet>
      <ConfirmDialog visible={confirmDel} title="Eliminar cotação" message="Esta acção é irreversível." onConfirm={remove} onClose={() => setConfirmDel(false)} />
    </>
  );
}
