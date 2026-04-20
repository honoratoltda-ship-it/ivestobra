import React, { useState } from "react";
import { View, ScrollView, TouchableOpacity, Linking, KeyboardAvoidingView, Platform, Alert } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../src/theme/ThemeProvider";
import { TText, Button, Input, Select, Card, Screen } from "../src/components/ui";
import { apiGet, apiPost } from "../src/api/client";
import { FilePicker } from "../src/components/FilePicker";

const CONTACT_EMAIL = "honoratoimv@gmail.com";
const CONTACT_PHONE = "+351918139370";

export default function Contacto() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ tipo?: string }>();
  const [form, setForm] = useState({
    nome: "",
    empresa: "",
    email: "",
    telefone: "",
    tipo_pedido: params?.tipo || "contacto",
    imovel_obra: "",
    mensagem: "",
    orcamento_estimado: "",
  });
  const [anexo, setAnexo] = useState<{ b64: string | null; nome: string | null }>({ b64: null, nome: null });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string>("");

  const upd = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    setError("");
    if (!form.nome.trim() || !form.email.trim() || !form.mensagem.trim()) {
      setError("Por favor, preencha o nome, email e mensagem.");
      return;
    }
    setLoading(true);
    try {
      const payload: any = {
        nome: form.nome, empresa: form.empresa, email: form.email.toLowerCase().trim(),
        telefone: form.telefone, tipo_pedido: form.tipo_pedido,
        imovel_obra: form.imovel_obra, mensagem: form.mensagem,
      };
      if (form.orcamento_estimado) payload.orcamento_estimado = parseFloat(form.orcamento_estimado);
      if (anexo.b64) {
        payload.anexo_base64 = anexo.b64;
        payload.anexo_nome = anexo.nome;
      }
      await apiPost("/public/leads", payload);
      setSuccess(true);
    } catch (e: any) {
      setError(e?.response?.data?.detail || "Não foi possível enviar o pedido. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <Screen>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={{ flex: 1, padding: 24, justifyContent: "center", alignItems: "center" }}>
            <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.success, alignItems: "center", justifyContent: "center", marginBottom: 20 }}>
              <Ionicons name="checkmark" size={40} color="#FFF" />
            </View>
            <TText variant="h2" style={{ textAlign: "center", marginBottom: 8 }}>Pedido enviado!</TText>
            <TText variant="body" color={colors.textSecondary} style={{ textAlign: "center", marginBottom: 32 }}>
              Obrigado por nos contactar. Entraremos em contacto consigo nas próximas 24 horas úteis.
            </TText>
            <Button title="Voltar ao início" onPress={() => router.replace("/")} testID="btn-voltar-inicio" />
          </View>
        </SafeAreaView>
      </Screen>
    );
  }

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <View style={{ flexDirection: "row", alignItems: "center", padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          <TouchableOpacity onPress={() => router.back()} testID="btn-voltar">
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <TText variant="h3" style={{ marginLeft: 12 }}>Contacto / Proposta</TText>
        </View>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
            <Card style={{ marginBottom: 20 }}>
              <TText variant="label" color={colors.textSecondary}>Contacto direto</TText>
              <TouchableOpacity onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}`)} style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 }} testID="contact-email">
                <Ionicons name="mail-outline" size={18} color={colors.primary} />
                <TText variant="body" color={colors.primary}>{CONTACT_EMAIL}</TText>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => Linking.openURL(`tel:${CONTACT_PHONE}`)} style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6 }} testID="contact-phone">
                <Ionicons name="call-outline" size={18} color={colors.primary} />
                <TText variant="body" color={colors.primary}>{CONTACT_PHONE}</TText>
              </TouchableOpacity>
            </Card>

            <TText variant="h3" style={{ marginBottom: 16 }}>Preencha o formulário</TText>

            <Input label="Nome *" value={form.nome} onChangeText={(v) => upd("nome", v)} testID="input-nome" />
            <Input label="Empresa" value={form.empresa} onChangeText={(v) => upd("empresa", v)} testID="input-empresa" />
            <Input label="Email *" value={form.email} onChangeText={(v) => upd("email", v)} keyboardType="email-address" testID="input-email" />
            <Input label="Telefone" value={form.telefone} onChangeText={(v) => upd("telefone", v)} keyboardType="phone-pad" testID="input-telefone" />
            <Select
              label="Tipo de pedido *"
              value={form.tipo_pedido}
              onChange={(v) => upd("tipo_pedido", v)}
              options={[
                { value: "contacto", label: "Contacto" },
                { value: "proposta", label: "Proposta" },
                { value: "orcamento", label: "Orçamento" },
                { value: "fornecedor", label: "Fornecedor" },
              ]}
              testID="select-tipo"
            />
            <Input label="Imóvel / obra" value={form.imovel_obra} onChangeText={(v) => upd("imovel_obra", v)} placeholder="Ex: Apartamento T2 Campo de Ourique" testID="input-imovel" />
            <Input label="Orçamento estimado (€)" value={form.orcamento_estimado} onChangeText={(v) => upd("orcamento_estimado", v)} keyboardType="decimal-pad" testID="input-orcamento" />
            <Input label="Mensagem *" value={form.mensagem} onChangeText={(v) => upd("mensagem", v)} multiline numberOfLines={5} testID="input-mensagem" />
            <FilePicker
              label="Anexo (opcional)"
              value={anexo.b64}
              fileName={anexo.nome}
              onChange={(b64, nome) => setAnexo({ b64, nome })}
              testID="contacto-anexo"
            />

            {error ? <TText variant="small" color={colors.error} style={{ marginBottom: 12 }}>{error}</TText> : null}

            <Button title="Enviar pedido" onPress={submit} loading={loading} size="lg" testID="btn-submit" icon="send-outline" />
            <TText variant="tiny" color={colors.textMuted} style={{ textAlign: "center", marginTop: 12 }}>
              * campos obrigatórios
            </TText>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Screen>
  );
}
