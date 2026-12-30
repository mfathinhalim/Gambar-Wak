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
import { getImageDimensions, saveToLibrary, shareImage } from "@/lib/media";
import type { ImageDimensions, UpscaleMode, UpscaleScale } from "@/lib/types";
import { upscaleImage } from "@/lib/upscale";
import { ImageBackground } from "expo-image";

type Phase = "empty" | "ready" | "working" | "done";

const SCALE_OPTIONS: { label: string; value: UpscaleScale }[] = [
  { label: "2x", value: 2 },
  { label: "3x", value: 3 },
  { label: "4x", value: 4 },
];

const MODE_OPTIONS: { label: string; value: UpscaleMode }[] = [
  { label: "Cepat (Offline)", value: "lanczos" },
  { label: "AI (ESRGAN)", value: "ai" },
];

const SHARPEN_OPTIONS: { label: string; value: number }[] = [
  { label: "Rendah", value: 0.15 },
  { label: "Sedang", value: 0.35 },
  { label: "Tinggi", value: 0.65 },
];

export default function UpscaleScreen() {
  const [source, setSource] = useState<string | null>(null);
  const [sourceSize, setSourceSize] = useState<ImageDimensions | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [resultSize, setResultSize] = useState<ImageDimensions | null>(null);
  const [phase, setPhase] = useState<Phase>("empty");
  const [scale, setScale] = useState<UpscaleScale>(2);
  const [mode, setMode] = useState<UpscaleMode>("lanczos");
  const [sharpen, setSharpen] = useState<number>(0.35);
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
      setResultSize(null);
      setPhase("ready");

      if (asset.width && asset.height) {
        setSourceSize({
          width: asset.width,
          height: asset.height,
        });
      } else {
        try {
          setSourceSize(await getImageDimensions(asset.uri));
        } catch {
          setSourceSize(null);
        }
      }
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
      const out = await upscaleImage(source, {
        scale,
        mode,
        sharpen,
        onProgress: (text) => setStatus(text),
      });
      setResult(out.uri);
      setResultSize({ width: out.width, height: out.height });
      if (out.originalWidth && out.originalHeight) {
        setSourceSize({ width: out.originalWidth, height: out.originalHeight });
      }
      setPhase("done");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Proses gagal, coba lagi.");
      setPhase("ready");
    }
  }

  async function handleSave() {
    if (!result) return;
    try {
      const msg = await saveToLibrary(result, `upscale-${scale}x.png`);
      setNotice(msg);
      void showInterstitial();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Gagal menyimpan.");
    }
  }

  async function handleShare() {
    if (!result) return;
    try {
      await shareImage(result, `upscale-${scale}x.png`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Gagal membagikan.");
    }
  }

  function reset() {
    setSource(null);
    setSourceSize(null);
    setResult(null);
    setResultSize(null);
    setNotice(null);
    setPhase("empty");
    setPeekOriginal(false);
  }

  const busy = phase === "working";
  const previewUri = peekOriginal ? source : (result ?? source);
  const previewSize = sourceSize
    ? (() => {
        let w = Math.round(sourceSize.width * scale);
        let h = Math.round(sourceSize.height * scale);
        const maxSide = Math.max(w, h);
        if (maxSide > 4096) {
          const factor = 4096 / maxSide;
          w = Math.max(1, Math.round(w * factor));
          h = Math.max(1, Math.round(h * factor));
        }
        return { width: w, height: h };
      })()
    : null;
  const targetLabel =
    sourceSize && previewSize && phase !== "done"
      ? `${sourceSize.width}×${sourceSize.height} → ${previewSize.width}×${previewSize.height}`
      : null;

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
            source={require("@/assets/images/image_upscaler.jpg")}
            style={styles.header}
            imageStyle={{
              opacity: 0.4,
              borderRadius: Spacing.three,
            }}
            contentFit="cover"
          >
            <ThemedText type="subtitle" style={styles.headerTitle}>
              Image Upscale
            </ThemedText>

            <ThemedText style={styles.headerSubtitle}>
              Perbagus Kualitas Gambar Gratis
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

          {(targetLabel || (sourceSize && resultSize)) && (
            <ThemedText
              type="small"
              themeColor="textSecondary"
              style={styles.meta}
            >
              {resultSize && sourceSize
                ? `${sourceSize.width}×${sourceSize.height} → ${resultSize.width}×${resultSize.height}`
                : targetLabel}
            </ThemedText>
          )}

          {notice && (
            <ThemedView type="backgroundElement" style={styles.notice}>
              <ThemedText type="small">{notice}</ThemedText>
            </ThemedView>
          )}

          {(phase === "ready" || busy) && (
            <View style={styles.options}>
              <OptionRow
                label="Skala"
                options={SCALE_OPTIONS}
                value={scale}
                onChange={setScale}
                disabled={busy}
              />
              <OptionRow
                label="Metode"
                options={MODE_OPTIONS}
                value={mode}
                onChange={setMode}
                disabled={busy}
              />
              {mode === "lanczos" && (
                <OptionRow
                  label="Ketajaman"
                  options={SHARPEN_OPTIONS}
                  value={sharpen}
                  onChange={setSharpen}
                  disabled={busy}
                />
              )}
            </View>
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
                  label={busy ? "Memproses…" : `Upscale ${scale}x`}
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
                <ActionButton
                  label="Upscale Ulang"
                  onPress={() => {
                    setResult(null);
                    setResultSize(null);
                    setPhase("ready");
                  }}
                />
                <ActionButton label="Reset" onPress={reset} />
              </>
            )}
          </View>
        </ScrollView>
        <AdBanner placement="bannerUpscale" />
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
  scroll: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    gap: Spacing.three,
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
  meta: { textAlign: "center" },
  notice: {
    padding: Spacing.two,
    borderRadius: Spacing.two,
  },
  options: { gap: Spacing.two },
  actions: { gap: Spacing.two },
});
