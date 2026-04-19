import React, { useState, useEffect } from "react";
import { View, Linking, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../src/theme/ThemeProvider";
import { TText, Button, Input, Select, Sheet, ConfirmDialog, Card, Badge } from "../../src/components/ui";
import { ListScreen, EstadoBadge } from "../../src/components/ListScreen";
import { apiPost, apiPut, apiDel } from "../../src/api/client";
import { ptDate, TIPO_PEDIDO_LABELS, eur } from "../../src/utils/format";

type Lead = {
  id: string; nome: string; empresa?: string; email: string; telefone?: string;
  tipo_pedido: string; imovel_obra?: string; mensagem: string;
  orcamento_estimado?: number; estado: string; created_at?: string;
};

const ESTADOS = [
  { value: "novo", label: "Novo" },
  { value: "em_analise", label: "Em análise" },
  { value: "respondido", label: "Respondido" },
  { value: "fechado", label: "Fechado" },
];

export default function LeadsScreen() {
  const { colors } = useTheme();
  const [detail, setDetail] = useState<Lead | null | undefined>(undefined);
  const [form, setForm] = useState<any>({});
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    if (detail === undefined) return;
    setForm(detail || {});
  }, [detail]);

  const save = async () => {
    if (!detail?.id) return;
    setSaving(true);
    try {
      const { id, _id, created_at, ...rest } = form;
      await apiPut(`/leads/${detail.id}`, rest);
      setDetail(undefined);
      setReload((r) => r + 1);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Erro");
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!detail?.id) return;
    await apiDel(`/leads/${detail.id}`);
    setConfirmDel(false); setDetail(undefined); setReload((r) => r + 1);
  };

  return (
    <>
      <ListScreen<Lead>
        title="Leads"
        endpoint="/leads"
        testIdPrefix="leads"
        searchFields={["nome", "email", "empresa", "mensagem"] as any}
        filterStates={ESTADOS}
        onOpenDetail={(i) => setDetail(i)}
        reloadToken={reload}
        renderItem={(item) => (
          <View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <TText variant="h4">{item.nome}</TText>
                  {item.empresa && <TText variant="small" color={colors.textMuted}>· {item.empresa}</TText>}
                </View>
                <TText variant="tiny" color={colors.textMuted}>{item.email} · {ptDate(item.created_at)}</TText>
              </View>
              <EstadoBadge estado={item.estado} />
            </View>
            <View style={{ flexDirection: "row", gap: 6, marginTop: 6 }}>
              <Badge label={TIPO_PEDIDO_LABELS[item.tipo_pedido] || item.tipo_pedido} bg={colors.surfaceAlt} />
              {!!item.orcamento_estimado && <Badge label={eur(item.orcamento_estimado)} color={colors.primary} bg={colors.surfaceAlt} />}
            </View>
            <TText variant="small" color={colors.textSecondary} numberOfLines={2} style={{ marginTop: 6 }}>{item.mensagem}</TText>
          </View>
        )}
      />
      <Sheet visible={detail !== undefined} onClose={() => setDetail(undefined)} title="Detalhe da lead">
        {detail && (
          <>
            <Card style={{ marginBottom: 12 }}>
              <TText variant="label" color={colors.textSecondary}>Contacto</TText>
              <TText variant="h3" style={{ marginTop: 4 }}>{detail.nome}</TText>
              {detail.empresa && <TText variant="small" color={colors.textSecondary}>{detail.empresa}</TText>}
              <TouchableOpacity onPress={() => Linking.openURL(`mailto:${detail.email}`)} style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 }}>
                <Ionicons name="mail-outline" size={16} color={colors.primary} />
                <TText variant="body" color={colors.primary}>{detail.email}</TText>
              </TouchableOpacity>
              {detail.telefone && (
                <TouchableOpacity onPress={() => Linking.openURL(`tel:${detail.telefone}`)} style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
                  <Ionicons name="call-outline" size={16} color={colors.primary} />
                  <TText variant="body" color={colors.primary}>{detail.telefone}</TText>
                </TouchableOpacity>
              )}
            </Card>
            <Card style={{ marginBottom: 12 }}>
              <TText variant="label" color={colors.textSecondary}>Pedido</TText>
              <View style={{ flexDirection: "row", gap: 6, marginTop: 6, marginBottom: 8 }}>
                <Badge label={TIPO_PEDIDO_LABELS[detail.tipo_pedido] || detail.tipo_pedido} />
                {detail.orcamento_estimado ? <Badge label={eur(detail.orcamento_estimado)} /> : null}
              </View>
              {detail.imovel_obra && <TText variant="small" color={colors.textSecondary}>Imóvel: {detail.imovel_obra}</TText>}
              <TText variant="body" style={{ marginTop: 8 }}>{detail.mensagem}</TText>
            </Card>
            <Select label="Estado" value={form.estado || "novo"} onChange={(v) => setForm({ ...form, estado: v })} options={ESTADOS} />
            <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
              <Button title="Eliminar" variant="danger" onPress={() => setConfirmDel(true)} />
              <View style={{ flex: 1 }} />
              <Button title="Cancelar" variant="secondary" onPress={() => setDetail(undefined)} />
              <Button title="Atualizar estado" onPress={save} loading={saving} />
            </View>
          </>
        )}
      </Sheet>
      <ConfirmDialog visible={confirmDel} title="Eliminar lead" message="Esta acção é irreversível." onConfirm={remove} onClose={() => setConfirmDel(false)} />
    </>
  );
}
