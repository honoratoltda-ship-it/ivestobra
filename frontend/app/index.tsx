import React, { useEffect } from "react";
import { View, ScrollView, TouchableOpacity, StyleSheet, Image, Linking, Platform, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../src/theme/ThemeProvider";
import { useAuth } from "../src/auth/AuthProvider";
import { TText, Button, Card } from "../src/components/ui";
import { SPACING, RADIUS } from "../src/theme/tokens";

const CONTACT_EMAIL = "honoratoimv@gmail.com";
const CONTACT_PHONE = "+351918139370";

export default function Landing() {
  const { colors, theme, toggle } = useTheme();
  const { user, loading } = useAuth();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width > 760;

  useEffect(() => {
    if (!loading && user) router.replace("/(app)/dashboard");
  }, [user, loading]);

  const openMail = () => Linking.openURL(`mailto:${CONTACT_EMAIL}`);
  const openPhone = () => Linking.openURL(`tel:${CONTACT_PHONE}`);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top"]}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ width: 32, height: 32, backgroundColor: colors.primary, borderRadius: 6, alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="business" size={18} color="#fff" />
            </View>
            <TText variant="h4" testID="app-title">Gestão de Obra</TText>
          </View>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <TouchableOpacity onPress={toggle} testID="theme-toggle" style={{ padding: 8 }}>
              <Ionicons name={theme === "dark" ? "sunny" : "moon"} size={20} color={colors.textPrimary} />
            </TouchableOpacity>
            <Button title="Entrar" variant="outline" size="sm" onPress={() => router.push("/login")} testID="btn-header-login" />
          </View>
        </View>

        {/* Hero */}
        <View style={[styles.hero, { paddingHorizontal: isWide ? 48 : 24 }]}>
          <Image
            source={{ uri: "https://images.pexels.com/photos/27307399/pexels-photo-27307399.jpeg" }}
            style={styles.heroImage}
          />
          <View style={[styles.heroOverlay, { backgroundColor: theme === "dark" ? "rgba(0,0,0,0.75)" : "rgba(10,20,15,0.70)" }]} />
          <View style={[styles.heroContent, { maxWidth: isWide ? 720 : "100%" }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <View style={{ width: 24, height: 1, backgroundColor: "#E25822" }} />
              <TText variant="label" color="#E25822">Gestão de obra · investimento imobiliário</TText>
            </View>
            <TText variant="h1" color="#FFFFFF" style={{ fontSize: isWide ? 48 : 36, lineHeight: isWide ? 54 : 42 }}>
              Controle cada euro, cada fase, cada retorno.
            </TText>
            <TText variant="body" color="rgba(255,255,255,0.85)" style={{ marginTop: 16, fontSize: 16, lineHeight: 24 }}>
              Plataforma profissional para investidores e gestores de obra em Portugal.
              Orçamentos, cotações, faturas, pagamentos e projeções financeiras — num único sistema.
            </TText>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 28, flexWrap: "wrap" }}>
              <Button title="Entrar" onPress={() => router.push("/login")} variant="primary" size="lg" testID="btn-hero-login" icon="log-in-outline" />
              <Button title="Pedir proposta" onPress={() => router.push("/contacto?tipo=proposta")} variant="secondary" size="lg" testID="btn-hero-proposta" style={{ backgroundColor: "rgba(255,255,255,0.12)", borderColor: "rgba(255,255,255,0.3)" }} />
              <Button title="Entrar em contacto" onPress={() => router.push("/contacto")} variant="outline" size="lg" testID="btn-hero-contacto" style={{ borderColor: "#FFFFFF" }} />
            </View>
          </View>
        </View>

        {/* Features grid */}
        <View style={[styles.section, { paddingHorizontal: isWide ? 48 : 24 }]}>
          <TText variant="label" color={colors.accent}>O que oferecemos</TText>
          <TText variant="h2" style={{ marginTop: 8, marginBottom: 28 }}>
            Uma plataforma, todo o ciclo de investimento.
          </TText>
          <View style={[styles.grid, { gap: isWide ? 20 : 12 }]}>
            {[
              { icon: "construct-outline", title: "Gestão de obra", desc: "Acompanhe fases, fornecedores, prazos e percentagem de conclusão em tempo real." },
              { icon: "calculator-outline", title: "Orçamentos & cotações", desc: "Compare propostas lado a lado, destaque automático do melhor preço." },
              { icon: "receipt-outline", title: "Faturas & pagamentos", desc: "Registe faturas, controle vencimentos, evite atrasos e derrapagens." },
              { icon: "trending-up-outline", title: "ROI & lucro", desc: "Cálculo automático de margem, comissão imobiliária e projeções financeiras." },
              { icon: "people-outline", title: "Fornecedores", desc: "Base de dados centralizada com avaliação, prazos e condições de pagamento." },
              { icon: "shield-checkmark-outline", title: "4 perfis de acesso", desc: "Administrador, gestor de obra, financeiro e leitura — segregação de funções." },
            ].map((f, i) => (
              <Card key={i} style={{ flex: isWide ? 1 : undefined, minWidth: isWide ? 280 : "100%", minHeight: 140 }}>
                <View style={{ width: 40, height: 40, borderRadius: 6, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
                  <Ionicons name={f.icon as any} size={20} color="#FFF" />
                </View>
                <TText variant="h4" style={{ marginBottom: 4 }}>{f.title}</TText>
                <TText variant="small" color={colors.textSecondary}>{f.desc}</TText>
              </Card>
            ))}
          </View>
        </View>

        {/* Contacto CTA */}
        <View style={[styles.ctaSection, { backgroundColor: colors.primary, padding: isWide ? 48 : 28 }]}>
          <View style={{ maxWidth: 760 }}>
            <TText variant="label" color="rgba(255,255,255,0.8)">Pronto para avançar?</TText>
            <TText variant="h2" color="#FFFFFF" style={{ marginTop: 8, fontSize: isWide ? 36 : 28 }}>
              Fale connosco sobre a sua próxima obra ou investimento.
            </TText>
            <View style={{ marginTop: 24, gap: 12 }}>
              <TouchableOpacity onPress={openMail} style={{ flexDirection: "row", alignItems: "center", gap: 10 }} testID="cta-email">
                <Ionicons name="mail-outline" size={20} color="#FFFFFF" />
                <TText variant="body" color="#FFFFFF">{CONTACT_EMAIL}</TText>
              </TouchableOpacity>
              <TouchableOpacity onPress={openPhone} style={{ flexDirection: "row", alignItems: "center", gap: 10 }} testID="cta-phone">
                <Ionicons name="call-outline" size={20} color="#FFFFFF" />
                <TText variant="body" color="#FFFFFF">{CONTACT_PHONE}</TText>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: "row", gap: 12, marginTop: 28, flexWrap: "wrap" }}>
              <Button title="Pedir proposta" onPress={() => router.push("/contacto?tipo=proposta")} variant="secondary" style={{ backgroundColor: "#FFFFFF" }} testID="btn-cta-proposta" />
              <Button title="Enviar mensagem" onPress={() => router.push("/contacto")} variant="outline" style={{ borderColor: "#FFFFFF" }} testID="btn-cta-mensagem" />
            </View>
          </View>
        </View>

        {/* Footer */}
        <View style={[styles.footer, { backgroundColor: colors.surfaceAlt, paddingHorizontal: isWide ? 48 : 24 }]}>
          <View style={{ flexDirection: isWide ? "row" : "column", justifyContent: "space-between", gap: 24 }}>
            <View style={{ flex: 1 }}>
              <TText variant="h4">Gestão de Obra e Investimento</TText>
              <TText variant="small" color={colors.textSecondary} style={{ marginTop: 6 }}>
                Plataforma profissional para gestão de obras e investimento imobiliário em Portugal.
              </TText>
            </View>
            <View>
              <TText variant="label" color={colors.textSecondary}>Contactos</TText>
              <TouchableOpacity onPress={openMail} style={{ marginTop: 8 }} testID="footer-email">
                <TText variant="body" color={colors.primary}>{CONTACT_EMAIL}</TText>
              </TouchableOpacity>
              <TouchableOpacity onPress={openPhone} style={{ marginTop: 4 }} testID="footer-phone">
                <TText variant="body" color={colors.primary}>{CONTACT_PHONE}</TText>
              </TouchableOpacity>
            </View>
          </View>
          <View style={{ marginTop: 24, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.border }}>
            <TText variant="tiny" color={colors.textMuted}>© {new Date().getFullYear()} Gestão de Obra e Investimento. Todos os direitos reservados.</TText>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  hero: {
    minHeight: 520,
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  heroImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  heroContent: {
    paddingVertical: 80,
    zIndex: 2,
  },
  section: {
    paddingVertical: 48,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  ctaSection: {
    paddingVertical: 48,
  },
  footer: {
    paddingVertical: 40,
  },
});
