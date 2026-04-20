import React, { useState } from "react";
import { View, TouchableOpacity, Platform, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useTheme } from "../theme/ThemeProvider";
import { TText, Button } from "./ui";
import { RADIUS } from "../theme/tokens";

type Props = {
  label?: string;
  value?: string | null;
  fileName?: string | null;
  onChange: (base64: string | null, name: string | null) => void;
  maxMB?: number;
  testID?: string;
};

// Returns data URI base64 string, plus file name
export const FilePicker: React.FC<Props> = ({ label = "Anexo", value, fileName, onChange, maxMB = 5, testID }) => {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(false);

  const pick = async () => {
    try {
      setLoading(true);
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/*"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) {
        setLoading(false);
        return;
      }
      const asset = result.assets[0];
      const sizeMB = (asset.size || 0) / 1024 / 1024;
      if (sizeMB > maxMB) {
        Alert.alert("Ficheiro demasiado grande", `O ficheiro tem ${sizeMB.toFixed(1)}MB. Máximo permitido: ${maxMB}MB.`);
        setLoading(false);
        return;
      }
      let dataUri: string;
      if (Platform.OS === "web") {
        // asset.file is a Web File
        const file: any = (asset as any).file;
        if (file) {
          dataUri = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(new Error("read error"));
            reader.readAsDataURL(file);
          });
        } else {
          dataUri = asset.uri;
        }
      } else {
        // Native: read file as base64 via fetch
        const resp = await fetch(asset.uri);
        const blob = await resp.blob();
        dataUri = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error("read error"));
          reader.readAsDataURL(blob);
        });
      }
      onChange(dataUri, asset.name);
    } catch (e: any) {
      Alert.alert("Erro", e?.message || "Não foi possível carregar o ficheiro");
    } finally {
      setLoading(false);
    }
  };

  const clear = () => onChange(null, null);

  return (
    <View style={{ marginBottom: 16 }}>
      {label && (
        <TText variant="label" color={colors.textSecondary} style={{ marginBottom: 6 }}>
          {label}
        </TText>
      )}
      {value ? (
        <View
          style={{
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: RADIUS.sm,
            padding: 12,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
          }}
        >
          <Ionicons name="document-attach-outline" size={22} color={colors.primary} />
          <TText variant="small" style={{ flex: 1 }} numberOfLines={1}>
            {fileName || "Anexo"}
          </TText>
          <TouchableOpacity onPress={pick} testID={`${testID}-replace`} style={{ padding: 4 }}>
            <Ionicons name="refresh-outline" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={clear} testID={`${testID}-remove`} style={{ padding: 4 }}>
            <Ionicons name="close-circle-outline" size={20} color={colors.error} />
          </TouchableOpacity>
        </View>
      ) : (
        <Button
          title={loading ? "A carregar..." : "Carregar ficheiro"}
          icon="cloud-upload-outline"
          variant="outline"
          onPress={pick}
          loading={loading}
          testID={testID}
        />
      )}
      <TText variant="tiny" color={colors.textMuted} style={{ marginTop: 4 }}>
        PDF ou imagem · máx. {maxMB}MB
      </TText>
    </View>
  );
};
