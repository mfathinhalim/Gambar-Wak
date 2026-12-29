import { ImageBackground } from "expo-image";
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
import { BottomTabInset, MaxContentWidth, Spacing } from "@/constants/theme";
import { showInterstitial } from "@/lib/admob";
import { compressImage } from "@/lib/compress";
import { formatBytes, formatExtension } from "@/lib/image-ops";
import {
  getFileSize,
  getImageDimensions,
  saveToLibrary,
  shareImage,
} from "@/lib/media";
import type {
  CompressFormat,
  CompressResult,
  ImageDimensions,
} from "@/lib/types";

type Phase = "empty" | "ready" | "working" | "done";

const FORMAT_OPTIONS: { label: string; value: CompressFormat }[] = [
  { label: "JPEG", value: "image/jpeg" },
  { label: "WebP", value: "image/webp" },
  { label: "PNG", value: "image/png" },
];

const QUALITY_OPTIONS: { label: string; value: number }[] = [
  { label: "Rendah", value: 0.45 },
  { label: "Sedang", value: 0.72 },
  { label: "Tinggi", value: 0.88 },
];

const MAX_SIZE_OPTIONS: { label: string; value: number }[] = [
  { label: "Asli", value: 0 },
  { label: "1600", value: 1600 },
  { label: "1080", value: 1080 },
  { label: "720", value: 720 },
];

export default function CompressScreen() {
  const [source, setSource] = useState<string | null>(null);
  const [sourceSize, setSourceSize] = useState<ImageDimensions | null>(null);
  const [sourceBytes, setSourceBytes] = useState<number>(0);
  const [result, setResult] = useState<CompressResult | null>(null);
  const [phase, setPhase] = useState<Phase>("empty");
  const [format, setFormat] = useState<CompressFormat>("image/jpeg");
  const [quality, setQuality] = useState<number>(0.72);
  const [maxDimension, setMaxDimension] = useState<number>(0);
  const [status, setStatus] = useState<string>("Memproses…");
  const [notice, setNotice] = useState<string | null>(null);
  const [peekOriginal, setPeekOriginal] = useState(false);

  async function pick(fromCamera: boolean) {
    setNotice(null);
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return setNotice("Izin kamera dibutuhkan.");
      } else if (Platform.OS !== "web") {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) return setNotice("Izin galeri dibutuhkan.");
      }

      const picked = fromCamera
        ? await ImagePicker.launchCameraAsync({ quality: 1 })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 1,
          });

      const asset = picked.assets?.[0];
      if (picked.canceled || !asset) return;

      setSource(asset.uri);
      setResult(null);
      setPhase("ready");

      if (asset.width && asset.height) {
        setSourceSize({ width: asset.width, height: asset.height });
      } else {
        try {
          setSourceSize(await getImageDimensions(asset.uri));
        } catch {
          setSourceSize(null);
        }
      }

      if (asset.fileSize) {
        setSourceBytes(asset.fileSize);
      } else {
        try {
          setSourceBytes(await getFileSize(asset.uri));
        } catch {
          setSourceBytes(0);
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
      const out = await compressImage(source, {
        format,
        quality,
        maxDimension,
        onProgress: (text) => setStatus(text),
      });
      setResult(out);
      if (out.originalWidth && out.originalHeight) {
        setSourceSize({ width: out.originalWidth, height: out.originalHeight });
      }
      if (out.originalBytes > 0) {
        setSourceBytes(out.originalBytes);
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
      const ext = formatExtension(result.format);
      const msg = await saveToLibrary(result.uri, `compress.${ext}`);
      setNotice(msg);
      void showInterstitial();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Gagal menyimpan.");
    }
  }

  async function handleShare() {
    if (!result) return;
    try {
      const ext = formatExtension(result.format);
      await shareImage(result.uri, `compress.${ext}`, result.format);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Gagal membagikan.");
    }
  }

  function reset() {
    setSource(null);
    setSourceSize(null);
    setSourceBytes(0);
    setResult(null);
    setNotice(null);
    setPhase("empty");
    setPeekOriginal(false);
  }

  const busy = phase === "working";
  const previewUri = peekOriginal ? source : (result?.uri ?? source);

  const savedPercent =
    result && sourceBytes > 0
      ? Math.round(((sourceBytes - result.compressedBytes) / sourceBytes) * 100)
      : null;

  const metaText = (() => {
    if (result) {
      const sizeDiff =
        sourceBytes > 0
          ? `${formatBytes(sourceBytes)} → ${formatBytes(result.compressedBytes)}`
          : formatBytes(result.compressedBytes);
      const pctLabel =
        savedPercent !== null
          ? savedPercent >= 0
            ? ` (-${savedPercent}%)`
            : ` (+${Math.abs(savedPercent)}%)`
          : "";
      return `${sizeDiff}${pctLabel} · ${result.width}×${result.height}`;
    }
    if (sourceSize || sourceBytes > 0) {
      const parts: string[] = [];
      if (sourceBytes > 0) parts.push(formatBytes(sourceBytes));
      if (sourceSize) parts.push(`${sourceSize.width}×${sourceSize.height}`);
      return parts.join(" · ");
    }
    return null;
  })();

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
            source={require("@/assets/images/kompres.jpg")}
            style={styles.header}
            imageStyle={{
              opacity: 0.4,
              borderRadius: Spacing.three,
            }}
            contentFit="cover"
          >
            <ThemedText type="subtitle" style={styles.headerTitle}>
              Compress Image
            </ThemedText>

            <ThemedText style={styles.headerSubtitle}>
              Perkecil ukuran file gratis & lokal tanpa batas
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

          {metaText && (
            <ThemedText
              type="small"
              themeColor="textSecondary"
              style={styles.meta}
            >
              {metaText}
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
                label="Format"
                options={FORMAT_OPTIONS}
                value={format}
                onChange={setFormat}
                disabled={busy}
              />
              {format !== "image/png" && (
                <OptionRow
                  label="Kualitas"
                  options={QUALITY_OPTIONS}
                  value={quality}
                  onChange={setQuality}
                  disabled={busy}
                />
              )}
              <OptionRow
                label="Maks sisi (px)"
                options={MAX_SIZE_OPTIONS}
                value={maxDimension}
                onChange={setMaxDimension}
                disabled={busy}
              />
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
                  label={busy ? "Memproses…" : "Kompres Gambar"}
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
                <ActionButton
                  label={`Simpan ${formatExtension(result?.format ?? format).toUpperCase()}`}
                  onPress={handleSave}
                  primary
                />
                <ActionButton label="Bagikan" onPress={handleShare} />
                <ActionButton
                  label="Kompres Ulang"
                  onPress={() => {
                    setResult(null);
                    setPhase("ready");
                  }}
                />
                <ActionButton label="Reset" onPress={reset} />
              </>
            )}
          </View>

          <AdBanner placement="bannerCompress" />
        </ScrollView>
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
  },
  title: {
    fontSize: 25,
    fontWeight: "bold",
  },
  scroll: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.five,
    gap: Spacing.three,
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
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "700",
  },
  headerSubtitle: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 14,
  },
  stage: { height: 280 },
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
