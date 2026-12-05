import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { exercisesApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme';
import { Exercise, ExerciseProgression } from '../types';
import { formatShortDate } from '../utils/format';

export function ProgressScreen() {
  const { user, logout, updateUnits } = useAuth();
  const unit = user?.weightUnit ?? 'kg';

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [progression, setProgression] = useState<ExerciseProgression | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingProg, setLoadingProg] = useState(false);

  const loadExercises = useCallback(async () => {
    try {
      const res = await exercisesApi.list();
      setExercises(res.exercises);
      const firstWithStats = res.exercises.find((e) => e.stats !== null) ?? res.exercises[0];
      if (firstWithStats) {
        setSelectedId(firstWithStats.id);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExercises();
  }, [loadExercises]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    setLoadingProg(true);
    exercisesApi
      .progression(selectedId)
      .then((res) => {
        if (active) setProgression(res);
      })
      .finally(() => {
        if (active) setLoadingProg(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const max1RM =
    progression && progression.sessions.length > 0
      ? Math.max(...progression.sessions.map((s) => s.max1RM))
      : 1;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Lift Progression</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {exercises.map((ex) => {
            const active = ex.id === selectedId;
            return (
              <Pressable
                key={ex.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedId(ex.id)}
              >
                <Text style={[styles.chipText, active && { color: colors.bg }]}>{ex.name}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {loadingProg ? (
        <ActivityIndicator color={colors.primary} style={{ marginVertical: 30 }} />
      ) : progression && progression.sessions.length > 0 ? (
        <>
          {progression.overloadDelta && (
            <View style={styles.deltaCard}>
              <Text style={styles.deltaTitle}>Latest Session Overload</Text>
              <View style={styles.deltaRow}>
                <Text style={styles.deltaItem}>
                  Top Weight: {progression.overloadDelta.weightDiff >= 0 ? '+' : ''}
                  {progression.overloadDelta.weightDiff} {unit}
                </Text>
                <Text style={styles.deltaItem}>
                  Est 1RM: {progression.overloadDelta.estimated1RMDiff >= 0 ? '+' : ''}
                  {progression.overloadDelta.estimated1RMDiff} {unit}
                </Text>
              </View>
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Estimated 1RM Trend ({unit})</Text>
            <View style={styles.chart}>
              {progression.sessions.slice(-8).map((s) => {
                const heightPct = Math.max(15, Math.round((s.max1RM / max1RM) * 100));
                return (
                  <View key={s.workoutId} style={styles.barCol}>
                    <Text style={styles.barValue}>{Math.round(s.max1RM)}</Text>
                    <View style={[styles.bar, { height: `${heightPct}%` }]} />
                    <Text style={styles.barDate}>{formatShortDate(s.date)}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          {progression.sessions
            .slice()
            .reverse()
            .map((s) => (
              <View key={s.workoutId} style={styles.sessionRow}>
                <View>
                  <Text style={styles.sessionTitle}>{s.title}</Text>
                  <Text style={styles.sessionSub}>{formatShortDate(s.date)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.sessionTop}>
                    Top: {s.topWeight}
                    {unit} × {s.topReps}
                  </Text>
                  <Text style={styles.sessionSub}>
                    e1RM {s.max1RM}
                    {unit} • Vol {Math.round(s.totalVolume)}
                  </Text>
                </View>
              </View>
            ))}
        </>
      ) : (
        <View style={styles.card}>
          <Text style={{ color: colors.textMuted }}>
            No sessions logged for this exercise yet. Log it in the Gym tab to see your overload curve.
          </Text>
        </View>
      )}

      <Text style={[styles.heading, { marginTop: 22 }]}>Preferences & Account</Text>
      <View style={styles.card}>
        <Text style={styles.prefLabel}>Weight Unit</Text>
        <View style={styles.toggleRow}>
          {(['kg', 'lbs'] as const).map((u) => (
            <Pressable
              key={u}
              style={[styles.toggleBtn, user?.weightUnit === u && styles.toggleActive]}
              onPress={() => updateUnits({ weightUnit: u })}
            >
              <Text style={[styles.toggleText, user?.weightUnit === u && { color: colors.bg }]}>
                {u.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.prefLabel, { marginTop: 12 }]}>Distance Unit</Text>
        <View style={styles.toggleRow}>
          {(['km', 'mi'] as const).map((u) => (
            <Pressable
              key={u}
              style={[styles.toggleBtn, user?.distanceUnit === u && styles.toggleActive]}
              onPress={() => updateUnits({ distanceUnit: u })}
            >
              <Text style={[styles.toggleText, user?.distanceUnit === u && { color: colors.bg }]}>
                {u.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable style={styles.logoutBtn} onPress={logout}>
          <Text style={styles.logoutText}>Sign Out ({user?.email})</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 36 },
  center: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center', alignItems: 'center' },
  heading: { color: colors.text, fontSize: 20, fontWeight: '800', marginBottom: 10 },
  chip: {
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  deltaCard: {
    backgroundColor: colors.primaryDim,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  deltaTitle: { color: colors.primary, fontSize: 12, fontWeight: '800', marginBottom: 4 },
  deltaRow: { flexDirection: 'row', justifyContent: 'space-between' },
  deltaItem: { color: colors.text, fontSize: 14, fontWeight: '700' },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 14,
  },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: '700', marginBottom: 12 },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 150,
    gap: 8,
    paddingTop: 18,
  },
  barCol: { flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end' },
  barValue: { color: colors.textMuted, fontSize: 10, marginBottom: 4 },
  bar: { width: '70%', backgroundColor: colors.primary, borderRadius: 6 },
  barDate: { color: colors.textMuted, fontSize: 9, marginTop: 4 },
  sessionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 13,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sessionTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  sessionSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  sessionTop: { color: colors.primary, fontSize: 14, fontWeight: '700' },
  prefLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '600', marginBottom: 6 },
  toggleRow: { flexDirection: 'row', gap: 10 },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: colors.cardElevated,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggleActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  toggleText: { color: colors.textMuted, fontWeight: '700' },
  logoutBtn: {
    marginTop: 18,
    backgroundColor: colors.dangerDim,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  logoutText: { color: colors.danger, fontWeight: '700' },
});
