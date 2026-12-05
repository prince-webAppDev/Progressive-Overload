import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { runsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme';
import { RunLog, RunType } from '../types';
import { formatDelta, formatDuration, formatPace, formatShortDate } from '../utils/format';

const RUN_TYPES: RunType[] = ['EASY', 'TEMPO', 'INTERVAL', 'LONG', 'RACE', 'RECOVERY'];

export function RunScreen() {
  const { user } = useAuth();
  const distUnit = user?.distanceUnit ?? 'km';

  const [runs, setRuns] = useState<RunLog[]>([]);
  const [weeklySummary, setWeeklySummary] = useState<{
    thisWeekKm: number;
    lastWeekKm: number;
    weeklyOverloadPct: number | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState('Morning Easy Run');
  const [runType, setRunType] = useState<RunType>('EASY');
  const [distanceKm, setDistanceKm] = useState('');
  const [minutes, setMinutes] = useState('');
  const [seconds, setSeconds] = useState('0');
  const [elevation, setElevation] = useState('');
  const [avgHr, setAvgHr] = useState('');
  const [saving, setSaving] = useState(false);

  const loadRuns = useCallback(async () => {
    try {
      const res = await runsApi.list();
      setRuns(res.runs);
      setWeeklySummary(res.weeklySummary);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to load runs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  const distNum = Number(distanceKm) || 0;
  const totalSec = (Number(minutes) || 0) * 60 + (Number(seconds) || 0);
  const previewPace = distNum > 0 && totalSec > 0 ? totalSec / distNum : 0;

  const handleSaveRun = async () => {
    if (!title.trim()) {
      Alert.alert('Missing title', 'Please enter a run title.');
      return;
    }
    if (distNum <= 0 || totalSec <= 0) {
      Alert.alert('Invalid input', 'Enter a positive distance and duration.');
      return;
    }

    setSaving(true);
    try {
      const res = await runsApi.create({
        title: title.trim(),
        runType,
        distanceKm: distNum,
        durationSeconds: Math.round(totalSec),
        elevationGainM: elevation ? Math.round(Number(elevation)) : undefined,
        avgHeartRate: avgHr ? Math.round(Number(avgHr)) : undefined,
      });
      setDistanceKm('');
      setMinutes('');
      setSeconds('0');
      setElevation('');
      setAvgHr('');
      await loadRuns();
      Alert.alert(res.run.isPR ? 'New Running PR!' : 'Run Logged', `Pace: ${formatPace(res.run.paceSecPerKm)} /km`);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to log run');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await runsApi.remove(id);
      await loadRuns();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not delete run');
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {weeklySummary && (
        <View style={styles.banner}>
          <View>
            <Text style={styles.bannerLabel}>WEEKLY RUNNING VOLUME</Text>
            <Text style={styles.bannerValue}>
              {weeklySummary.thisWeekKm} {distUnit}
            </Text>
          </View>
          <View style={styles.deltaBadge}>
            <Text style={styles.deltaText}>{formatDelta(weeklySummary.weeklyOverloadPct)}</Text>
          </View>
        </View>
      )}

      <Text style={styles.heading}>Log Run</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Run Title</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="Tempo 5K"
          placeholderTextColor={colors.textMuted}
        />

        <Text style={styles.label}>Run Type</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {RUN_TYPES.map((t) => {
              const active = runType === t;
              return (
                <Pressable
                  key={t}
                  style={[styles.typeChip, active && styles.typeChipActive]}
                  onPress={() => setRunType(t)}
                >
                  <Text style={[styles.typeText, active && { color: colors.bg }]}>{t}</Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.label}>Distance ({distUnit})</Text>
            <TextInput
              style={styles.input}
              value={distanceKm}
              onChangeText={setDistanceKm}
              keyboardType="decimal-pad"
              placeholder="5.0"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.label}>Minutes</Text>
            <TextInput
              style={styles.input}
              value={minutes}
              onChangeText={setMinutes}
              keyboardType="numeric"
              placeholder="25"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.label}>Seconds</Text>
            <TextInput
              style={styles.input}
              value={seconds}
              onChangeText={setSeconds}
              keyboardType="numeric"
              placeholder="30"
              placeholderTextColor={colors.textMuted}
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.label}>Elevation (m, opt)</Text>
            <TextInput
              style={styles.input}
              value={elevation}
              onChangeText={setElevation}
              keyboardType="numeric"
              placeholder="45"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <View style={styles.col}>
            <Text style={styles.label}>Avg HR (bpm, opt)</Text>
            <TextInput
              style={styles.input}
              value={avgHr}
              onChangeText={setAvgHr}
              keyboardType="numeric"
              placeholder="152"
              placeholderTextColor={colors.textMuted}
            />
          </View>
        </View>

        {previewPace > 0 && (
          <View style={styles.pacePreview}>
            <Text style={styles.paceText}>Estimated Pace: {formatPace(previewPace)} /km</Text>
          </View>
        )}

        <Pressable
          style={[styles.saveBtn, saving && { opacity: 0.6 }]}
          onPress={handleSaveRun}
          disabled={saving}
        >
          <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save Run'}</Text>
        </Pressable>
      </View>

      <Text style={styles.heading}>Run History</Text>
      {runs.length === 0 ? (
        <View style={styles.card}>
          <Text style={{ color: colors.textMuted }}>No runs logged yet.</Text>
        </View>
      ) : (
        runs.map((r) => (
          <View key={r.id} style={styles.runCard}>
            <View style={styles.runHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.runTitle}>{r.title}</Text>
                <Text style={styles.runMeta}>
                  {r.runType} • {formatShortDate(r.date)}
                </Text>
              </View>
              {r.isPR && (
                <View style={styles.prTag}>
                  <Text style={styles.prTagText}>PR</Text>
                </View>
              )}
              <Pressable onPress={() => handleDelete(r.id)} style={{ marginLeft: 10 }}>
                <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>Del</Text>
              </Pressable>
            </View>
            <View style={styles.metricsRow}>
              <Text style={styles.metric}>{r.distanceKm} {distUnit}</Text>
              <Text style={styles.metric}>{formatDuration(r.durationSeconds)}</Text>
              <Text style={[styles.metric, { color: colors.accent }]}>
                {formatPace(r.paceSecPerKm)} /km
              </Text>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center', alignItems: 'center' },
  banner: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  bannerLabel: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
  bannerValue: { color: colors.text, fontSize: 22, fontWeight: '800', marginTop: 2 },
  deltaBadge: { backgroundColor: colors.accentDim, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  deltaText: { color: colors.accent, fontWeight: '700', fontSize: 12 },
  heading: { color: colors.text, fontSize: 20, fontWeight: '800', marginBottom: 10 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
  },
  label: { color: colors.textMuted, fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: {
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    marginBottom: 12,
  },
  typeChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  typeChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  typeText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 10 },
  col: { flex: 1 },
  pacePreview: {
    backgroundColor: colors.accentDim,
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    alignItems: 'center',
  },
  paceText: { color: colors.accent, fontWeight: '700', fontSize: 14 },
  saveBtn: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  saveText: { color: colors.bg, fontWeight: '800', fontSize: 15 },
  runCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  runHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  runTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  runMeta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  prTag: { backgroundColor: colors.goldDim, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  prTagText: { color: colors.gold, fontSize: 11, fontWeight: '800' },
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  metric: { color: colors.text, fontSize: 14, fontWeight: '700' },
});
