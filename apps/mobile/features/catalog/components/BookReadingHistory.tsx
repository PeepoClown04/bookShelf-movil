import { READING_STATE_LABELS, type ReadingSession, type ReadingState } from "@bookshelf/shared";
import { useQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useApiConfig } from "@/lib/api";
import { getSessionToken, subscribeSessionToken } from "@/lib/client";
import { fetchBookSessions } from "@/lib/offline/api-catalog";
import { spacing, typography, useThemeColors } from "@/lib/theme";

const DATE_FORMAT = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function formatSessionLabel(session: ReadingSession): string {
  const to = READING_STATE_LABELS[session.toStatus];
  if (session.fromStatus === null) {
    return `Registrado como ${to}`;
  }
  return `${READING_STATE_LABELS[session.fromStatus]} → ${to}`;
}

function formatSessionDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : DATE_FORMAT.format(date);
}

interface Props {
  clientId: string;
  currentStatus: ReadingState;
}

/**
 * Historial de transiciones de estado del ejemplar. Se degrada en silencio si no
 * hay red o la sesión no está disponible.
 */
export function BookReadingHistory({ clientId, currentStatus }: Props) {
  const colors = useThemeColors();
  const { baseUrl } = useApiConfig();
  const token = useSyncExternalStore(subscribeSessionToken, getSessionToken, getSessionToken);

  const query = useQuery({
    queryKey: ["book-sessions", clientId, token ?? "sin-cuenta", currentStatus],
    queryFn: () => fetchBookSessions(baseUrl, clientId),
    enabled: token !== null && clientId !== "",
    retry: false,
  });

  if (token === null || query.isPending || query.isError) return null;

  const sessions = query.data;

  return (
    <View style={styles.container}>
      <Text style={[typography.bodyStrong, { color: colors.text }]}>Historial de lectura</Text>
      {sessions.length === 0 ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          Aún no hay cambios de estado registrados.
        </Text>
      ) : (
        <View style={[styles.list, { borderTopColor: colors.separator }]}>
          {sessions.map((session, index) => (
            <View
              key={`${session.changedAt}:${session.toStatus}:${index}`}
              style={[styles.row, { borderBottomColor: colors.separator }]}
            >
              <View style={styles.rowHeader}>
                <Text style={[typography.body, { color: colors.text }]}>
                  {formatSessionLabel(session)}
                </Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {formatSessionDate(session.changedAt)}
                </Text>
              </View>
              {session.note !== null && session.note.trim() !== "" ? (
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {session.note}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  list: { borderTopWidth: StyleSheet.hairlineWidth },
  row: {
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
});
