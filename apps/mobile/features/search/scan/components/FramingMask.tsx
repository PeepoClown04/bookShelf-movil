import { StyleSheet, useWindowDimensions, View } from "react-native";
import { CAMERA_SCRIM, cameraColors, radius } from "@/lib/theme";

/** Ancho del recorte central respecto al ancho de pantalla. */
const FRAME_WIDTH_RATIO = 0.72;
/** Un codigo de barras es ancho y bajo: el recorte lo acompana. */
const FRAME_ASPECT = 0.45;

/** Recorte central sobre un velo oscuro: un borde fino se pierde sobre imagen en vivo. */
export function FramingMask() {
  const { width } = useWindowDimensions();
  const frameWidth = Math.round(width * FRAME_WIDTH_RATIO);
  const frameHeight = Math.round(frameWidth * FRAME_ASPECT);

  return (
    <View style={styles.mask} pointerEvents="none">
      <View style={styles.band} />
      <View style={[styles.middle, { height: frameHeight }]}>
        <View style={styles.band} />
        <View style={[styles.frame, { width: frameWidth, height: frameHeight }]} />
        <View style={styles.band} />
      </View>
      <View style={styles.band} />
    </View>
  );
}

const styles = StyleSheet.create({
  mask: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  band: { flex: 1, backgroundColor: CAMERA_SCRIM },
  middle: { flexDirection: "row" },
  frame: {
    borderWidth: 2,
    borderColor: cameraColors.guide,
    borderRadius: radius.md,
  },
});
