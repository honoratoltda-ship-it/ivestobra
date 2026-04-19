import React, { useState } from "react";
import { View, KeyboardAvoidingView, Platform, TouchableOpacity, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../src/theme/ThemeProvider";
import { useAuth } from "../src/auth/AuthProvider";
import { TText, Button, Input, Card, Screen } from "../src/components/ui";

export default function Login() {
  const { colors } = useTheme();
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const onSubmit = async () => {
    setError("");
    if (!email || !password) {
      setError("Preencha email e password.");
      return;
    }
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      router.replace("/(app)/dashboard");
    } catch (e: any) {
      setError(e?.response?.data?.detail || "Erro ao entrar.");
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (r: string) => {
    const creds: Record<string, { e: string; p: string }> = {
      admin: { e: "admin@gestao.pt", p: "Admin2026!" },
      gestor: { e: "gestor@gestao.pt", p: "Gestor2026!" },
      financeiro: { e: "financeiro@gestao.pt", p: "Financeiro2026!" },
      leitura: { e: "leitura@gestao.pt", p: "Leitura2026!" },
    };
    setEmail(creds[r].e);
    setPassword(creds[r].p);
  };

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, justifyContent: "center" }} keyboardShouldPersistTaps="handled">
            <TouchableOpacity onPress={() => router.replace("/")} style={{ position: "absolute", top: 16, left: 16, padding: 8 }} testID="btn-back-landing">
              <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
            <View style={{ alignItems: "center", marginBottom: 32 }}>
              <View style={{ width: 56, height: 56, backgroundColor: colors.primary, borderRadius: 12, alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
                <Ionicons name="business" size={28} color="#FFF" />
              </View>
              <TText variant="h2">Entrar</TText>
              <TText variant="body" color={colors.textSecondary} style={{ marginTop: 4, textAlign: "center" }}>
                Gestão de Obra e Investimento
              </TText>
            </View>
            <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" testID="input-login-email" />
            <Input label="Password" value={password} onChangeText={setPassword} secure testID="input-login-password" />
            {error ? <TText variant="small" color={colors.error} style={{ marginBottom: 12 }}>{error}</TText> : null}
            <Button title="Entrar" onPress={onSubmit} loading={loading} size="lg" testID="btn-login" icon="log-in-outline" />

            <Card style={{ marginTop: 24, backgroundColor: colors.surfaceAlt }}>
              <TText variant="label" color={colors.textSecondary} style={{ marginBottom: 8 }}>Contas de demonstração</TText>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {["admin", "gestor", "financeiro", "leitura"].map((r) => (
                  <TouchableOpacity
                    key={r}
                    onPress={() => fillDemo(r)}
                    testID={`btn-demo-${r}`}
                    style={{ paddingHorizontal: 10, paddingVertical: 6, backgroundColor: colors.surface, borderRadius: 4, borderWidth: 1, borderColor: colors.border }}
                  >
                    <TText variant="tiny">{r}</TText>
                  </TouchableOpacity>
                ))}
              </View>
            </Card>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Screen>
  );
}
