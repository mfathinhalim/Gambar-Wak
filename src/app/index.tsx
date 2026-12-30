import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AdBanner } from "@/components/ad-banner";
import { ActionButton, OptionRow } from "@/components/simple-controls";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { showInterstitial } from "@/lib/admob";
import {
  removeBackground,
  saveToLibrary,
  shareImage,
} from "@/lib/background-removal";
import type { RemovalModel } from "@/lib/types";
import { ImageBackground } from "expo-image";

type Phase = "empty" | "ready" | "working" | "done";

const CHECKER = Array.from({ length: 96 }, (_, i) => i);

const MODEL_OPTIONS: { label: string; value: RemovalModel }[] = [
  { label: "Cepat (~40 MB)", value: "isnet_quint8" },
  { label: "Detail (~80 MB)", value: "isnet_fp16" },
];

function Checkerboard() {
  return (
    <View style={styles.checker}>
      {CHECKER.map((i) => (
        <View
          key={i}
          style={[
            styles.checkerCell,
            {
              backgroundColor:
                (Math.floor(i / 12) + i) % 2 ? "#00000018" : "#00000006",
            },
          ]}
        />
      ))}
    </View>
  );
}

export default function RemoveBgScreen() {
  const [source, setSource] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("empty");
  const [model, setModel] = useState<RemovalModel>("isnet_quint8");
  const [status, setStatus] = useState<string>("Memproses…");
  const [notice, setNotice] = useState<string | null>(null);
  const [peekOriginal, setPeekOriginal] = useState(false);

  async function pick(fromCamera: boolean) {
    setNotice(null);

    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();

        if (!perm.granted) {
          setNotice("Izin kamera dibutuhkan.");
          return;
        }
      }

      const picked = fromCamera
        ? await ImagePicker.launchCameraAsync({
            quality: 1,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsEditing: false,
            quality: 1,
          });

      if (picked.canceled || !picked.assets?.[0]) return;

      const asset = picked.assets[0];

      setSource(asset.uri);
      setResult(null);
      setPhase("ready");
    } catch {
      setNotice("Gagal membuka pemilih gambar.");
    }
  }

  async function run() {
    if (!source || phase === "working") return;
    setNotice(null);
    setPhase("working");
    setStatus("Menyiapkan…");
    try {
      const out = await removeBackground(source, {
        model,
        onProgress: (text) => setStatus(text),
      });
      setResult(out);
      setPhase("done");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Proses gagal, coba lagi.");
      setPhase("ready");
    }
  }

  async function handleSave() {
    if (!result) return;
    try {
      const msg = await saveToLibrary(result, "hapus-bg.png");
      setNotice(msg);
      void showInterstitial();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Gagal menyimpan.");
    }
  }

  async function handleShare() {
    if (!result) return;
    try {
      await shareImage(result, "hapus-bg.png");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Gagal membagikan.");
    }
  }

  function reset() {
    setSource(null);
    setResult(null);
    setNotice(null);
    setPhase("empty");
    setPeekOriginal(false);
  }

  const busy = phase === "working";
  const previewUri = peekOriginal ? source : (result ?? source);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView
        style={styles.safeArea}
        edges={["bottom", "left", "right", "top"]}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <ThemedText style={styles.title}>GambarWak</ThemedText>
          <ImageBackground
            source={require("@/assets/images/background_remover.jpg")}
            style={styles.header}
            imageStyle={{
              opacity: 0.4,
              borderRadius: Spacing.three,
            }}
            contentFit="cover"
          >
            <ThemedText type="subtitle" style={styles.headerTitle}>
              BG Remover
            </ThemedText>

            <ThemedText style={styles.headerSubtitle}>
              Hapus Background Gratis No Limit
            </ThemedText>
          </ImageBackground>

          <View style={styles.stage}>
            {previewUri ? (
              <Pressable
                style={styles.canvas}
                onPressIn={() => result && setPeekOriginal(true)}
                onPressOut={() => setPeekOriginal(false)}
                disabled={!result}
              >
                <Checkerboard />
                <Image
                  source={{ uri: previewUri }}
                  style={styles.image}
                  resizeMode="contain"
                />
                {result && !busy && (
                  <View style={styles.hint}>
                    <ThemedText type="small">
                      {peekOriginal ? "Asli" : "Tahan untuk lihat asli"}
                    </ThemedText>
                  </View>
                )}
                {busy && (
                  <View style={styles.overlay}>
                    <ActivityIndicator />
                    <ThemedText type="small">{status}</ThemedText>
                  </View>
                )}
              </Pressable>
            ) : (
              <Pressable style={styles.empty} onPress={() => pick(false)}>
                <ThemedText type="default">Belum ada gambar</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  Ketuk untuk memilih gambar
                </ThemedText>
              </Pressable>
            )}
          </View>

          {notice && (
            <ThemedView type="backgroundElement" style={styles.notice}>
              <ThemedText type="small">{notice}</ThemedText>
            </ThemedView>
          )}

          {(phase === "ready" || phase === "working") && (
            <OptionRow
              label="Model"
              options={MODEL_OPTIONS}
              value={model}
              onChange={setModel}
              disabled={busy}
            />
          )}

          <View style={styles.actions}>
            {phase === "empty" && (
              <>
                <ActionButton
                  label="Pilih Gambar"
                  onPress={() => pick(false)}
                  primary
                />
                {Platform.OS !== "web" && (
                  <ActionButton label="Ambil Foto" onPress={() => pick(true)} />
                )}
              </>
            )}

            {(phase === "ready" || busy) && (
              <>
                <ActionButton
                  label={busy ? "Memproses…" : "Hapus Background"}
                  onPress={run}
                  primary
                  disabled={busy}
                />
                <ActionButton
                  label="Ganti Gambar"
                  onPress={reset}
                  disabled={busy}
                />
              </>
            )}

            {phase === "done" && (
              <>
                <ActionButton label="Simpan PNG" onPress={handleSave} primary />
                <ActionButton label="Bagikan" onPress={handleShare} />
                <ActionButton label="Reset" onPress={reset} />
              </>
            )}
          </View>
        </ScrollView>
        <AdBanner placement="bannerRemoveBg" />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center" },
  safeArea: {
    flex: 1,
    width: "100%",
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    gap: Spacing.three,
  },
  scroll: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    gap: Spacing.three,
  },
  title: {
    fontSize: 25,
    fontWeight: "bold",
  },
  header: {
    height: 160,
    padding: Spacing.four,
    gap: Spacing.two,
    justifyContent: "flex-end",
    borderRadius: Spacing.three,
    overflow: "hidden",
  },

  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
  },

  headerSubtitle: {
    fontSize: 14,
  },
  stage: { flex: 1, minHeight: 220 },
  canvas: {
    flex: 1,
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: "rgba(127,127,127,0.3)",
    overflow: "hidden",
    justifyContent: "center",
  },
  checker: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  checkerCell: { width: `${100 / 12}%`, height: `${100 / 8}%` },
  image: { width: "100%", height: "100%" },
  hint: {
    position: "absolute",
    bottom: Spacing.two,
    alignSelf: "center",
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.one,
    backgroundColor: "rgba(127,127,127,0.35)",
  },
  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.two,
    backgroundColor: "rgba(127,127,127,0.3)",
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.one,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(127,127,127,0.45)",
    borderRadius: Spacing.two,
    padding: Spacing.four,
  },
  notice: {
    padding: Spacing.two,
    borderRadius: Spacing.two,
  },
  actions: { gap: Spacing.two },
});
