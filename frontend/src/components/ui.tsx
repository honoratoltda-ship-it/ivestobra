import React from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator,
  Modal, ScrollView, Pressable, ViewStyle, TextStyle, Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../theme/ThemeProvider";
import { SPACING, RADIUS, FONT, ThemeColors } from "../theme/tokens";

// ===== TEXT =====
export const TText = ({
  children, variant = "body", color, style, numberOfLines, testID,
}: {
  children: React.ReactNode;
  variant?: "h1" | "h2" | "h3" | "h4" | "body" | "small" | "tiny" | "label" | "mono";
  color?: string;
  style?: TextStyle | TextStyle[];
  numberOfLines?: number;
  testID?: string;
}) => {
  const { colors } = useTheme();
  const variants: Record<string, TextStyle> = {
    h1: { fontSize: FONT.h1, fontWeight: "700", letterSpacing: -0.5 },
    h2: { fontSize: FONT.h2, fontWeight: "700", letterSpacing: -0.3 },
    h3: { fontSize: FONT.h3, fontWeight: "600" },
    h4: { fontSize: FONT.h4, fontWeight: "600" },
    body: { fontSize: FONT.body, fontWeight: "400", lineHeight: 22 },
    small: { fontSize: FONT.small, fontWeight: "400" },
    tiny: { fontSize: FONT.tiny, fontWeight: "500" },
    label: { fontSize: FONT.tiny, fontWeight: "700", letterSpacing: 1.5, textTransform: "uppercase" },
    mono: {
      fontSize: FONT.body,
      fontWeight: "600",
      fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
    },
  };
  return (
    <Text
      numberOfLines={numberOfLines}
      testID={testID}
      style={[{ color: color || colors.textPrimary }, variants[variant], style]}
    >
      {children}
    </Text>
  );
};

// ===== BUTTON =====
export const Button = ({
  title, onPress, variant = "primary", icon, loading, disabled, style, testID, size = "md",
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline";
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  testID?: string;
  size?: "sm" | "md" | "lg";
}) => {
  const { colors } = useTheme();
  const sizePad: any = {
    sm: { paddingVertical: 8, paddingHorizontal: 12, fontSize: 13 },
    md: { paddingVertical: 12, paddingHorizontal: 18, fontSize: 14 },
    lg: { paddingVertical: 16, paddingHorizontal: 24, fontSize: 16 },
  };
  const pad = sizePad[size];
  const bg =
    variant === "primary" ? colors.primary
    : variant === "danger" ? colors.error
    : variant === "secondary" ? colors.surfaceAlt
    : variant === "outline" ? "transparent"
    : "transparent";
  const fg =
    variant === "primary" || variant === "danger" ? "#FFFFFF"
    : variant === "outline" ? colors.primary
    : colors.textPrimary;
  const border =
    variant === "outline" ? colors.primary
    : variant === "secondary" ? colors.border
    : "transparent";
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      style={[
        {
          backgroundColor: bg,
          borderColor: border,
          borderWidth: variant === "outline" || variant === "secondary" ? 1 : 0,
          paddingVertical: pad.paddingVertical,
          paddingHorizontal: pad.paddingHorizontal,
          borderRadius: RADIUS.sm,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={pad.fontSize + 2} color={fg} />}
          <Text style={{ color: fg, fontWeight: "600", fontSize: pad.fontSize }}>{title}</Text>
        </>
      )}
    </TouchableOpacity>
  );
};

// ===== INPUT =====
export const Input = ({
  label, value, onChangeText, placeholder, secure, keyboardType, multiline, numberOfLines, style, testID, error,
}: {
  label?: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  secure?: boolean;
  keyboardType?: "default" | "email-address" | "numeric" | "phone-pad" | "decimal-pad";
  multiline?: boolean;
  numberOfLines?: number;
  style?: ViewStyle;
  testID?: string;
  error?: string;
}) => {
  const { colors } = useTheme();
  return (
    <View style={[{ marginBottom: SPACING.md }, style]}>
      {label && (
        <TText variant="label" color={colors.textSecondary} style={{ marginBottom: 6 }}>
          {label}
        </TText>
      )}
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        secureTextEntry={secure}
        keyboardType={keyboardType || "default"}
        multiline={multiline}
        numberOfLines={numberOfLines}
        style={{
          backgroundColor: colors.surface,
          borderColor: error ? colors.error : colors.border,
          borderWidth: 1,
          borderRadius: RADIUS.sm,
          color: colors.textPrimary,
          paddingHorizontal: 12,
          paddingVertical: 10,
          minHeight: multiline ? (numberOfLines || 3) * 22 : 44,
          fontSize: 15,
          textAlignVertical: multiline ? "top" : "center",
        }}
      />
      {error && (
        <TText variant="tiny" color={colors.error} style={{ marginTop: 4 }}>
          {error}
        </TText>
      )}
    </View>
  );
};

// ===== SELECT (dropdown) =====
export const Select = ({
  label, value, onChange, options, placeholder, testID,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  testID?: string;
}) => {
  const { colors } = useTheme();
  const [open, setOpen] = React.useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <View style={{ marginBottom: SPACING.md }}>
      {label && (
        <TText variant="label" color={colors.textSecondary} style={{ marginBottom: 6 }}>
          {label}
        </TText>
      )}
      <TouchableOpacity
        testID={testID}
        onPress={() => setOpen(true)}
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: RADIUS.sm,
          paddingHorizontal: 12,
          height: 44,
          justifyContent: "center",
          flexDirection: "row",
          alignItems: "center",
        }}
      >
        <Text style={{ color: selected ? colors.textPrimary : colors.textMuted, flex: 1, fontSize: 15 }}>
          {selected ? selected.label : placeholder || "Selecionar..."}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          onPress={() => setOpen(false)}
          style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "center", padding: 24 }}
        >
          <Pressable
            style={{ backgroundColor: colors.surface, borderRadius: RADIUS.md, maxHeight: 400, borderWidth: 1, borderColor: colors.border }}
            onPress={(e) => e.stopPropagation()}
          >
            <ScrollView>
              {options.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  style={{
                    padding: 14,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                    backgroundColor: opt.value === value ? colors.surfaceAlt : "transparent",
                  }}
                >
                  <Text style={{ color: colors.textPrimary, fontSize: 15 }}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

// ===== CARD =====
export const Card = ({
  children, style, onPress, testID,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  testID?: string;
}) => {
  const { colors } = useTheme();
  const baseStyle: ViewStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
  };
  if (onPress) {
    return (
      <TouchableOpacity testID={testID} onPress={onPress} activeOpacity={0.85} style={[baseStyle, style]}>
        {children}
      </TouchableOpacity>
    );
  }
  return <View testID={testID} style={[baseStyle, style]}>{children}</View>;
};

// ===== BADGE =====
export const Badge = ({ label, color, bg }: { label: string; color?: string; bg?: string }) => {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: bg || colors.surfaceAlt,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: RADIUS.sm,
        alignSelf: "flex-start",
      }}
    >
      <Text style={{ color: color || colors.textSecondary, fontSize: 11, fontWeight: "700", letterSpacing: 0.5, textTransform: "uppercase" }}>
        {label}
      </Text>
    </View>
  );
};

export const estadoColors = (colors: ThemeColors, estado: string): { bg: string; fg: string } => {
  const map: Record<string, { bg: string; fg: string }> = {
    planeamento: { bg: colors.surfaceAlt, fg: colors.textSecondary },
    em_curso: { bg: "#E3F2FD", fg: "#1565C0" },
    pausada: { bg: "#FFF3E0", fg: "#E65100" },
    concluida: { bg: "#E8F5E9", fg: colors.success },
    vendida: { bg: "#F3E5F5", fg: "#6A1B9A" },
    pendente: { bg: "#FFF8E1", fg: "#F57F17" },
    aprovado: { bg: "#E8F5E9", fg: colors.success },
    rejeitado: { bg: "#FFEBEE", fg: colors.error },
    pago: { bg: "#E8F5E9", fg: colors.success },
    vencido: { bg: "#FFEBEE", fg: colors.error },
    parcial: { bg: "#FFF3E0", fg: "#E65100" },
    atrasada: { bg: "#FFEBEE", fg: colors.error },
    novo: { bg: "#E3F2FD", fg: "#1565C0" },
    em_analise: { bg: "#FFF8E1", fg: "#F57F17" },
    respondido: { bg: "#E8F5E9", fg: colors.success },
    fechado: { bg: colors.surfaceAlt, fg: colors.textSecondary },
    aberta: { bg: "#E3F2FD", fg: "#1565C0" },
    fechada: { bg: colors.surfaceAlt, fg: colors.textSecondary },
  };
  return map[estado] || { bg: colors.surfaceAlt, fg: colors.textSecondary };
};

// ===== MODAL WRAPPER =====
export const Sheet = ({
  visible, onClose, title, children, testID,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  testID?: string;
}) => {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" }}>
        <View
          testID={testID}
          style={{
            backgroundColor: colors.background,
            borderTopLeftRadius: RADIUS.lg,
            borderTopRightRadius: RADIUS.lg,
            maxHeight: "92%",
            paddingBottom: 24,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              padding: 16,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          >
            <TText variant="h3">{title}</TText>
            <TouchableOpacity onPress={onClose} testID="sheet-close">
              <Ionicons name="close" size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
          <ScrollView style={{ padding: 16 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// ===== ConfirmDelete =====
export const ConfirmDialog = ({
  visible, title, message, onConfirm, onClose,
}: {
  visible: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onClose: () => void;
}) => {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: "center", padding: 24 }}>
        <View style={{ backgroundColor: colors.surface, borderRadius: RADIUS.md, padding: 20 }}>
          <TText variant="h3" style={{ marginBottom: 8 }}>{title}</TText>
          <TText variant="body" color={colors.textSecondary} style={{ marginBottom: 20 }}>{message}</TText>
          <View style={{ flexDirection: "row", gap: 8, justifyContent: "flex-end" }}>
            <Button title="Cancelar" variant="secondary" onPress={onClose} testID="confirm-cancel" />
            <Button title="Eliminar" variant="danger" onPress={onConfirm} testID="confirm-delete" />
          </View>
        </View>
      </View>
    </Modal>
  );
};

// ===== SCREEN WRAPPER =====
export const Screen = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => {
  const { colors } = useTheme();
  return <View style={[{ flex: 1, backgroundColor: colors.background }, style]}>{children}</View>;
};

// ===== EMPTY STATE =====
export const Empty = ({ icon = "folder-open-outline", title, message }: { icon?: any; title: string; message?: string }) => {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: "center", padding: 40 }}>
      <Ionicons name={icon} size={48} color={colors.textMuted} />
      <TText variant="h4" style={{ marginTop: 12 }}>{title}</TText>
      {message && <TText variant="small" color={colors.textSecondary} style={{ marginTop: 4, textAlign: "center" }}>{message}</TText>}
    </View>
  );
};
