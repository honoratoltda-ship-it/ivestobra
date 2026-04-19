import React, { useState, useEffect, useCallback } from "react";
import { View, ScrollView, Alert } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useTheme } from "../../src/theme/ThemeProvider";
import { TText, Card, Button, Badge, Input, Select, Sheet } from "../../src/components/ui";
import { apiGet, apiPost } from "../../src/api/client";
import { useAuth, isAdmin } from "../../src/auth/AuthProvider";
import { ROLE_LABELS } from "../../src/utils/format";
import { Ionicons } from "@expo/vector-icons";

export default function Definicoes() {
  const { colors, theme, toggle } = useTheme();
  const { user, logout } = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState<any[]>([]);
  const [contact, setContact] = useState<any>({});
  const [openNew, setOpenNew] = useState(false);
  const [form, setForm] = useState<any>({ name: "", email: "", password: "", role: "leitura" });
  const [saving, setSaving] = useState(false);

  useFocusEffect(useCallback(() => {
    apiGet("/public/contact").then(setContact);
    if (isAdmin(user?.role)) apiGet<any[]>("/auth/users").then(setUsers).catch(() => {});
  }, [user]));

  const createUser = async () => {
    if (!form.name || !form.email || !form.password) {
      Alert.alert("Preencha todos os campos");
      return;
    }
    setSaving(true);
    try {
      await apiPost("/auth/register", form);
      setOpenNew(false);
      setForm({ name: "", email: "", password: "", role: "leitura" });
      const r = await apiGet<any[]>("/auth/users");
      setUsers(r);
    } catch (e: any) {
      Alert.alert("Erro", e?.response?.data?.detail || "Falha");
    } finally { setSaving(false); }
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <View>
        <TText variant="label" color={colors.textSecondary}>Configuração</TText>
        <TText variant="h2">Definições</TText>
      </View>

      <Card>
        <TText variant="h4" style={{ marginBottom: 10 }}>O meu perfil</TText>
        <TText variant="body">{user?.name}</TText>
        <TText variant="small" color={colors.textSecondary}>{user?.email}</TText>
        <View style={{ marginTop: 6 }}>
          <Badge label={ROLE_LABELS[user?.role || ""] || user?.role || ""} />
        </View>
        <Button
          title="Sair da conta"
          variant="outline"
          icon="log-out-outline"
          onPress={async () => {
            await logout();
            router.replace("/");
          }}
          style={{ marginTop: 14 }}
          testID="btn-logout-settings"
        />
      </Card>

      <Card>
        <TText variant="h4" style={{ marginBottom: 10 }}>Aparência</TText>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View>
            <TText variant="body">Tema {theme === "dark" ? "escuro" : "claro"}</TText>
            <TText variant="small" color={colors.textSecondary}>Alterne entre tema claro e escuro</TText>
          </View>
          <Button title={theme === "dark" ? "Usar claro" : "Usar escuro"} variant="secondary" onPress={toggle} icon={theme === "dark" ? "sunny" : "moon"} />
        </View>
      </Card>

      <Card>
        <TText variant="h4" style={{ marginBottom: 10 }}>Contactos oficiais</TText>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
          <Ionicons name="mail-outline" size={16} color={colors.primary} />
          <TText variant="body">{contact.email}</TText>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Ionicons name="call-outline" size={16} color={colors.primary} />
          <TText variant="body">{contact.telefone}</TText>
        </View>
      </Card>

      {isAdmin(user?.role) && (
        <Card>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <TText variant="h4">Utilizadores ({users.length})</TText>
            <Button title="Adicionar" size="sm" icon="add" onPress={() => setOpenNew(true)} testID="btn-add-user" />
          </View>
          {users.map((u) => (
            <View key={u.id} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View>
                <TText variant="body" style={{ fontWeight: "600" }}>{u.name}</TText>
                <TText variant="tiny" color={colors.textMuted}>{u.email}</TText>
              </View>
              <Badge label={ROLE_LABELS[u.role] || u.role} />
            </View>
          ))}
        </Card>
      )}

      <Card>
        <TText variant="h4" style={{ marginBottom: 10 }}>Sobre</TText>
        <TText variant="small" color={colors.textSecondary}>Gestão de Obra e Investimento v1.0</TText>
        <TText variant="small" color={colors.textSecondary} style={{ marginTop: 4 }}>Plataforma profissional para gestão integrada de obras e investimento imobiliário.</TText>
      </Card>

      <Sheet visible={openNew} onClose={() => setOpenNew(false)} title="Novo utilizador">
        <Input label="Nome *" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} testID="user-name" />
        <Input label="Email *" value={form.email} onChangeText={(v) => setForm({ ...form, email: v })} keyboardType="email-address" testID="user-email" />
        <Input label="Password *" value={form.password} onChangeText={(v) => setForm({ ...form, password: v })} secure testID="user-pw" />
        <Select
          label="Perfil"
          value={form.role}
          onChange={(v) => setForm({ ...form, role: v })}
          options={[
            { value: "admin", label: "Administrador" },
            { value: "gestor", label: "Gestor de Obra" },
            { value: "financeiro", label: "Financeiro" },
            { value: "leitura", label: "Leitura" },
          ]}
        />
        <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
          <View style={{ flex: 1 }} />
          <Button title="Cancelar" variant="secondary" onPress={() => setOpenNew(false)} />
          <Button title="Criar" onPress={createUser} loading={saving} testID="user-save" />
        </View>
      </Sheet>

      <View style={{ height: 30 }} />
    </ScrollView>
  );
}
