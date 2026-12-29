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
import { EditorPreview } from "@/components/editor-preview";
import {
  ActionButton,
  OptionRow,
  StepperRow,
} from "@/components/simple-controls";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { BottomTabInset, MaxContentWidth, Spacing } from "@/constants/theme";
import { showInterstitial } from "@/lib/admob";
import { DEFAULT_PHOTO_EDIT } from "@/lib/image-ops";
import { saveToLibrary, shareImage } from "@/lib/media";
import { applyPhotoEdit } from "@/lib/photo-editor";
import type { EditPreset, PhotoEditOptions } from "@/lib/types";

type Phase = "empty" | "ready" | "working" | "done";

const PRESET_OPTIONS: { label: string; value: EditPreset }[] = [
  { label: "Normal", value: "none" },
  { label: "B&W", value: "bw" },
  { label: "Sepia", value: "sepia" },
  { label: "Hangat", value: "warm" },
  { label: "Dingin", value: "cool" },
  { label: "Vivid", value: "vivid" },
];

export default function PhotoEditorScreen() {
  const [source, setSource] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("empty");
  const [edits, setEdits] = useState<PhotoEditOptions>(DEFAULT_PHOTO_EDIT);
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
      setEdits(DEFAULT_PHOTO_EDIT);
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
      const out = await applyPhotoEdit(source, edits, (text) =>
        setStatus(text),
      );
      setResult(out.uri);
      setPhase("done");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Proses gagal, coba lagi.");
      setPhase("ready");
    }
  }

  async function handleSave() {
    if (!result) return;
    try {
      const msg = await saveToLibrary(result, "edited.png");
      setNotice(msg);
      void showInterstitial();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Gagal menyimpan.");
    }
  }

  async function handleShare() {
    if (!result) return;
    try {
      await shareImage(result, "edited.png", "image/png");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Gagal membagikan.");
    }
  }

  function resetAll() {
    setSource(null);
    setResult(null);
    setEdits(DEFAULT_PHOTO_EDIT);
    setNotice(null);
    setPhase("empty");
    setPeekOriginal(false);
  }

  function rotate90() {
    setEdits((prev) => ({
      ...prev,
      rotate: ((prev.rotate + 90) % 360) as 0 | 90 | 180 | 270,
    }));
  }

  const busy = phase === "working";
  const showLiveEditor = (phase === "ready" || busy) && source !== null;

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
            source={require("@/assets/images/editor.jpg")}
            style={styles.header}
            imageStyle={{
              opacity: 0.4,
              borderRadius: Spacing.three,
            }}
            contentFit="cover"
          >
            <ThemedText type="subtitle" style={styles.headerTitle}>
              Photo Editor
            </ThemedText>

            <ThemedText style={styles.headerSubtitle}>
              Edit Foto Kamu
            </ThemedText>
          </ImageBackground>

          <View style={styles.stage}>
            {showLiveEditor ? (
              <Pressable
                style={styles.canvas}
                onPressIn={() => setPeekOriginal(true)}
                onPressOut={() => setPeekOriginal(false)}
                disabled={busy}
              >
                <EditorPreview
                  uri={source}
                  edits={edits}
                  showOriginal={peekOriginal}
                />
                {!busy && (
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
            ) : result ? (
              <Pressable
                style={styles.canvas}
                onPressIn={() => setPeekOriginal(true)}
                onPressOut={() => setPeekOriginal(false)}
              >
                <Image
                  source={{ uri: peekOriginal ? (source ?? result) : result }}
                  style={styles.image}
                  resizeMode="contain"
                />
                <View style={styles.hint}>
                  <ThemedText type="small">
                    {peekOriginal ? "Asli" : "Tahan untuk lihat asli"}
                  </ThemedText>
                </View>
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

          {(phase === "ready" || busy) && (
            <View style={styles.options}>
              <OptionRow
                label="Filter"
                options={PRESET_OPTIONS}
                value={edits.preset}
                onChange={(preset) => setEdits((prev) => ({ ...prev, preset }))}
                disabled={busy}
              />
              <StepperRow
                label="Kecerahan"
                value={edits.brightness}
                min={-100}
                max={100}
                step={10}
                onChange={(brightness) =>
                  setEdits((prev) => ({ ...prev, brightness }))
                }
                disabled={busy}
              />
              <StepperRow
                label="Kontras"
                value={edits.contrast}
                min={-100}
                max={100}
                step={10}
                onChange={(contrast) =>
                  setEdits((prev) => ({ ...prev, contrast }))
                }
                disabled={busy}
              />
              <StepperRow
                label="Saturasi"
                value={edits.saturation}
                min={-100}
                max={100}
                step={10}
                onChange={(saturation) =>
                  setEdits((prev) => ({ ...prev, saturation }))
                }
                disabled={busy}
              />
              <StepperRow
                label="Blur"
                value={edits.blur}
                min={0}
                max={10}
                step={1}
                onChange={(blur) => setEdits((prev) => ({ ...prev, blur }))}
                disabled={busy}
              />
              <View style={styles.transformRow}>
                <Pressable
                  disabled={busy}
                  onPress={rotate90}
                  style={[styles.transformBtn, busy && styles.disabled]}
                >
                  <ThemedText type="small">Putar {edits.rotate}°</ThemedText>
                </Pressable>
                <Pressable
                  disabled={busy}
                  onPress={() =>
                    setEdits((prev) => ({ ...prev, flipX: !prev.flipX }))
                  }
                  style={[
                    styles.transformBtn,
                    edits.flipX && styles.transformActive,
                    busy && styles.disabled,
                  ]}
                >
                  <ThemedText type={edits.flipX ? "smallBold" : "small"}>
                    Flip H
                  </ThemedText>
                </Pressable>
                <Pressable
                  disabled={busy}
                  onPress={() =>
                    setEdits((prev) => ({ ...prev, flipY: !prev.flipY }))
                  }
                  style={[
                    styles.transformBtn,
                    edits.flipY && styles.transformActive,
                    busy && styles.disabled,
                  ]}
                >
                  <ThemedText type={edits.flipY ? "smallBold" : "small"}>
                    Flip V
                  </ThemedText>
                </Pressable>
                <Pressable
                  disabled={busy}
                  onPress={() => setEdits(DEFAULT_PHOTO_EDIT)}
                  style={[styles.transformBtn, busy && styles.disabled]}
                >
                  <ThemedText type="small">Reset Edit</ThemedText>
                </Pressable>
              </View>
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
                  label={busy ? "Memproses…" : "Terapkan Edit"}
                  onPress={run}
                  primary
                  disabled={busy}
                />
                <ActionButton
                  label="Ganti Gambar"
                  onPress={resetAll}
                  disabled={busy}
                />
              </>
            )}

            {phase === "done" && (
              <>
                <ActionButton label="Simpan PNG" onPress={handleSave} primary />
                <ActionButton label="Bagikan" onPress={handleShare} />
                <ActionButton
                  label="Edit Ulang"
                  onPress={() => {
                    setResult(null);
                    setPhase("ready");
                  }}
                />
                <ActionButton label="Reset" onPress={resetAll} />
              </>
            )}
          </View>

          <AdBanner placement="bannerEditor" />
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
  stage: { height: 340 },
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
  notice: {
    padding: Spacing.two,
    borderRadius: Spacing.two,
  },
  options: { gap: Spacing.three },
  transformRow: { flexDirection: "row", gap: Spacing.two, flexWrap: "wrap" },
  transformBtn: {
    flexGrow: 1,
    alignItems: "center",
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.two,
    borderWidth: 1,
    borderColor: "rgba(127,127,127,0.35)",
  },
  transformActive: {
    borderColor: "rgba(127,127,127,0.9)",
    backgroundColor: "rgba(127,127,127,0.18)",
  },
  disabled: { opacity: 0.45 },
  actions: { gap: Spacing.two },
});
