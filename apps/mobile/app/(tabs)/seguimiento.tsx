import { computeExportAggregates, computeMetrics } from "@bookshelf/shared";
import { useRouter, type Href } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { ConnectionBanner } from "@/components/ConnectionBanner";
import { EmptyState } from "@/components/EmptyState";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { ShelfLoadError } from "@/features/catalog/components/ShelfLoadError";
import { ShelfSkeleton } from "@/features/catalog/components/ShelfSkeleton";
import { useCatalog } from "@/features/catalog/lib/use-catalog";
import { AuthorRow } from "@/features/dashboard/components/AuthorRow";
import { AuthorSheet } from "@/features/dashboard/components/AuthorSheet";
import { CurrentlyReading } from "@/features/dashboard/components/CurrentlyReading";
import { DecadeHistogram } from "@/features/dashboard/components/DecadeHistogram";
import { DecadeSheet } from "@/features/dashboard/components/DecadeSheet";
import { publicationDecades } from "@/features/dashboard/components/PublicationYears";
import { RecentReadings } from "@/features/dashboard/components/RecentReadings";
import { MetricTiles, RatingSummary, StatusBreakdown } from "@/features/dashboard/components/StatusBreakdown";
import { TopYearsSection } from "@/features/dashboard/components/TopYearsSection";
import {
  DASHBOARD_SEGMENTS,
  averageRating,
  booksForAuthor,
  buildDashboardRows,
  countDistinctAuthors,
  type DashboardRow,
  type DashboardSegment,
} from "@/features/dashboard/lib/dashboard-rows";
import { EMPTY_QUERY } from "@/lib/query";
import { useTabTopInset } from "@/lib/safe-area";
import { spacing, typography, useThemeColors } from "@/lib/theme";

export default function DashboardScreen() {
  const colors = useThemeColors();
  const router = useRouter();
  const listRef = useRef<FlatList<DashboardRow>>(null);
  const [segment, setSegment] = useState<DashboardSegment>("resumen");
  const [openDecade, setOpenDecade] = useState<{ key: number | null; initialYear?: number | null } | null>(null);
  const [openAuthor, setOpenAuthor] = useState<{ name: string; count: number } | null>(null);
  const { entries, isPending, isError, offline, isRefreshing, refetch } = useCatalog(EMPTY_QUERY);
  const metrics = useMemo(() => computeMetrics(entries), [entries]);
  const { recurringAuthors } = useMemo(() => computeExportAggregates(entries), [entries]);
  const totalAuthors = useMemo(() => countDistinctAuthors(entries), [entries]);
  const rating = useMemo(() => averageRating(entries), [entries]);
  const decades = useMemo(() => publicationDecades(entries), [entries]);
  const activeDecade = useMemo(
    () => (openDecade === null ? null : decades.find((decade) => decade.decade === openDecade.key) ?? null),
    [decades, openDecade],
  );
  const yearsTotal = useMemo(
    () => decades.reduce((sum, decade) => (decade.decade === null ? sum : sum + decade.total), 0),
    [decades],
  );
  const authorBooks = useMemo(() => (openAuthor === null ? [] : booksForAuthor(entries, openAuthor.name)), [entries, openAuthor]);

  const onSegmentChange = useCallback((next: DashboardSegment) => {
    setSegment(next);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  const openBookFromSheet = useCallback((clientId: string) => {
    setOpenDecade(null);
    setOpenAuthor(null);
    router.navigate(`/book/${clientId}` as Href);
  }, [router]);

  const openTopYear = useCallback((year: number | null) => {
    const target = year === null ? null : Math.floor(year / 10) * 10;
    const found = decades.find((decade) => decade.decade === target);
    if (found !== undefined) setOpenDecade({ key: found.decade, initialYear: year });
  }, [decades]);

  const rows = useMemo(
    () => buildDashboardRows({
      segment,
      isPending,
      isError,
      decades,
      recurringAuthors,
      totalAuthors,
      readingCount: metrics.byStatus.reading,
      rating,
      totalBooks: metrics.total,
    }),
    [decades, isError, isPending, metrics.byStatus.reading, metrics.total, rating, recurringAuthors, segment, totalAuthors],
  );

  const renderRow = useCallback(
    ({ item }: { item: DashboardRow }) => {
      switch (item.kind) {
        case "state": return isPending ? <ShelfSkeleton variant="metric" /> : <ShelfLoadError message="No pudimos cargar tu seguimiento." onRetry={() => void refetch()} />;
        case "summary-empty": return <EmptyState title="Tu biblioteca está vacía." detail="Escanea o registra tu primer libro para ver tu progreso." />;
        case "reading": return <CurrentlyReading entries={entries} />;
        case "status": return <StatusBreakdown metrics={metrics} />;
        case "rating": return <RatingSummary rating={item.rating} />;
        case "recent": return <RecentReadings entries={entries} />;
        case "years-heading": return (
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>Por año de publicación</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>Según el año de edición de cada ejemplar.</Text>
          </View>
        );
        case "histogram": return <DecadeHistogram decades={decades} selected={activeDecade} onSelect={(decade) => setOpenDecade({ key: decade.decade })} />;
        case "top-years": return <TopYearsSection years={item.years} total={item.total} maxCount={item.maxCount} caption={item.caption} onSelectYear={openTopYear} />;
        case "years-empty": return <EmptyState title="Aún no hay libros con año de publicación." />;
        case "authors-heading": return (
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>Autores recurrentes</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{item.subtitle}</Text>
          </View>
        );
        case "author": return <AuthorRow name={item.name} count={item.count} maxCount={item.maxCount} first={item.first} onPress={() => setOpenAuthor({ name: item.name, count: item.count })} />;
        case "author-empty": return <EmptyState title="Todavía no hay autores recurrentes." />;
      }
    },
    [activeDecade, colors, decades, entries, isPending, metrics, openTopYear, refetch],
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: useTabTopInset() }]}>
      <ScreenHeader title="Progreso" />
      <View style={[styles.fixed, { borderBottomColor: colors.separator }]}>
        {isPending || isError ? null : <MetricTiles metrics={metrics} />}
        <SegmentedControl label="Vista de Progreso" options={DASHBOARD_SEGMENTS} value={segment} onChange={onSegmentChange} />
      </View>
      <View style={styles.notices}>
        <ConnectionBanner cached={offline} style={styles.banner} />
      </View>
      <FlatList
        ref={listRef}
        style={{ backgroundColor: colors.background }}
        data={rows}
        renderItem={renderRow}
        keyExtractor={(row) => row.key}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refetch} tintColor={colors.primary} colors={[colors.primary]} />}
        contentContainerStyle={[styles.container, segment === "anios" && styles.containerTight, { paddingBottom: spacing.xxl }]}
      />
      <DecadeSheet decade={activeDecade} initialYear={openDecade?.initialYear} entries={entries} onSelectBook={openBookFromSheet} onClose={() => setOpenDecade(null)} total={yearsTotal} />
      <AuthorSheet author={openAuthor} books={authorBooks} onSelectBook={openBookFromSheet} onClose={() => setOpenAuthor(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  fixed: { paddingHorizontal: spacing.lg, gap: spacing.md, paddingBottom: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  notices: { paddingHorizontal: spacing.lg },
  banner: { marginTop: spacing.sm },
  container: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.xl },
  containerTight: { gap: spacing.md },
  heading: { gap: spacing.xs },
});
