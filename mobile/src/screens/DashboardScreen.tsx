import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { dashboardApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme';
import { DashboardData } from '../types';
import { formatDelta, formatPace, formatShortDate } from '../utils/format';

interface Props {
  onNavigateTab: (tab: 'gym' | 'runs' | 'progress') => void;
}

export function DashboardScreen({ onNavigateTab }: Props) {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await dashboardApi.get();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
          tintColor={colors.primary}
        />
      }
    >
      <Text style={styles.greeting}>Hey, {user?.name ?? 'Athlete'}</Text>
      <Text style={styles.subGreeting}>7-Day Progressive Overload Snapshot</Text>

      {error && <Text style={styles.errorText}>{error}</Text>}

      <View style={styles.quickActions}>
        <Pressable style={[styles.actionBtn, { backgroundColor: colors.primary }]} onPress={() => onNavigateTab('gym')}>
          <Text style={styles.actionBtnText}>+ Log Gym</Text>
        </Pressable>
        <Pressable style={[styles.actionBtn, { backgroundColor: colors.accent }]} onPress={() => onNavigateTab('runs')}>
          <Text style={styles.actionBtnText}>+ Log Run</Text>
        </Pressable>
      </View>

      {data && (
        <>
          <View style={styles.grid}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>GYM VOLUME (7D)</Text>
              <Text style={styles.statValue}>
                {data.gym.thisWeekVolume.toLocaleString()} {user?.weightUnit ?? 'kg'}
              </Text>
              <Text style={styles.statMeta}>{data.gym.thisWeekWorkouts} sessions</Text>
              <View style={[styles.deltaPill, { backgroundColor: colors.primaryDim }]}>
                <Text style={[styles.deltaText, { color: colors.primary }]}>
                  {formatDelta(data.gym.overloadPct)}
                </Text>
              </View>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statLabel}>RUN DISTANCE (7D)</Text>
              <Text style={styles.statValue}>
                {data.runs.thisWeekKm} {user?.distanceUnit ?? 'km'}
              </Text>
              <Text style={styles.statMeta}>
                {data.runs.thisWeekRunCount} runs • {formatPace(data.runs.avgPaceSecPerKm)} /km
              </Text>
              <View style={[styles.deltaPill, { backgroundColor: colors.accentDim }]}>
                <Text style={[styles.deltaText, { color: colors.accent }]}>
                  {formatDelta(data.runs.overloadPct)}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Gym PRs</Text>
              <Pressable onPress={() => onNavigateTab('progress')}>
                <Text style={styles.link}>View Charts</Text>
              </Pressable>
            </View>

            {data.recentPRs.gym.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>Log your first gym session to unlock PR tracking.</Text>
              </View>
            ) : (
              data.recentPRs.gym.map((pr) => (
                <View key={pr.id} style={styles.prRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.prTitle}>{pr.exerciseName}</Text>
                    <Text style={styles.prSub}>
                      {pr.muscleGroup} • {formatShortDate(pr.date)}
                    </Text>
                  </View>
                  <View style={styles.prRight}>
                    <View style={styles.prBadge}>
                      <Text style={styles.prBadgeText}>PR</Text>
                    </View>
                    <Text style={styles.prValue}>
                      {pr.weight} {user?.weightUnit ?? 'kg'} × {pr.reps}
                    </Text>
                    <Text style={styles.prSub}>e1RM {pr.estimated1RM}</Text>
                  </View>
                </View>
              ))
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Run PRs</Text>
            {data.recentPRs.runs.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>Log your first run to track pace and distance PRs.</Text>
              </View>
            ) : (
              data.recentPRs.runs.map((pr) => (
                <View key={pr.id} style={styles.prRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.prTitle}>{pr.title}</Text>
                    <Text style={styles.prSub}>
                      {pr.runType} • {formatShortDate(pr.date)}
                    </Text>
                  </View>
                  <View style={styles.prRight}>
                    <View style={styles.prBadge}>
                      <Text style={styles.prBadgeText}>PR</Text>
                    </View>
                    <Text style={styles.prValue}>{pr.distanceKm} km</Text>
                    <Text style={styles.prSub}>{formatPace(pr.paceSecPerKm)} /km</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center', alignItems: 'center' },
  greeting: { color: colors.text, fontSize: 26, fontWeight: '800' },
  subGreeting: { color: colors.textMuted, fontSize: 13, marginTop: 2, marginBottom: 16 },
  errorText: {
    color: colors.danger,
    backgroundColor: colors.dangerDim,
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  quickActions: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  actionBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  actionBtnText: { color: colors.bg, fontWeight: '800', fontSize: 15 },
  grid: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  statCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statLabel: { color: colors.textMuted, fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  statValue: { color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 6 },
  statMeta: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
  deltaPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 10,
  },
  deltaText: { fontSize: 11, fontWeight: '700' },
  section: { marginBottom: 20 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '700', marginBottom: 8 },
  link: { color: colors.accent, fontSize: 13, fontWeight: '600' },
  emptyCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: { color: colors.textMuted, fontSize: 13 },
  prRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  prTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  prSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  prRight: { alignItems: 'flex-end' },
  prBadge: {
    backgroundColor: colors.goldDim,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    marginBottom: 3,
  },
  prBadgeText: { color: colors.gold, fontSize: 10, fontWeight: '800' },
  prValue: { color: colors.text, fontSize: 14, fontWeight: '700' },
});
