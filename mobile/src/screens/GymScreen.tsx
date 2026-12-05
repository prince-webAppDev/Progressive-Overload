import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { exercisesApi, workoutsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme';
import { Exercise, GymWorkout } from '../types';
import { formatShortDate } from '../utils/format';

interface DraftSet {
  key: string;
  exercise: Exercise;
  weight: string;
  reps: string;
  rpe: string;
  isWarmup: boolean;
}

export function GymScreen() {
  const { user } = useAuth();
  const unit = user?.weightUnit ?? 'kg';

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [workouts, setWorkouts] = useState<GymWorkout[]>([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState('Push / Strength Day');
  const [draftSets, setDraftSets] = useState<DraftSet[]>([]);
  const [saving, setSaving] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState('Chest');

  const loadData = useCallback(async () => {
    try {
      const [exRes, wkRes] = await Promise.all([exercisesApi.list(), workoutsApi.list()]);
      setExercises(exRes.exercises);
      setWorkouts(wkRes.workouts);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to load gym data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const addSetForExercise = (exercise: Exercise) => {
    const defaultWeight = exercise.stats?.lastWeight ? String(exercise.stats.lastWeight) : '';
    const defaultReps = exercise.stats?.lastReps ? String(exercise.stats.lastReps) : '';
    setDraftSets((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${Math.random()}`,
        exercise,
        weight: defaultWeight,
        reps: defaultReps,
        rpe: '',
        isWarmup: false,
      },
    ]);
    setPickerOpen(false);
  };

  const updateDraftSet = (key: string, patch: Partial<DraftSet>) => {
    setDraftSets((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  };

  const removeDraftSet = (key: string) => {
    setDraftSets((prev) => prev.filter((s) => s.key !== key));
  };

  const handleCreateCustomExercise = async () => {
    if (customName.trim().length < 2) {
      Alert.alert('Invalid name', 'Enter an exercise name.');
      return;
    }
    try {
      const res = await exercisesApi.create({
        name: customName.trim(),
        muscleGroup: customMuscle.trim() || 'Other',
        equipment: 'Other',
      });
      setExercises((prev) => [...prev, res.exercise]);
      setCustomName('');
      addSetForExercise(res.exercise);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not create exercise');
    }
  };

  const handleSaveWorkout = async () => {
    if (!title.trim()) {
      Alert.alert('Missing title', 'Please name your workout.');
      return;
    }
    if (draftSets.length === 0) {
      Alert.alert('No sets', 'Add at least one exercise set.');
      return;
    }

    const parsedSets = [];
    for (const s of draftSets) {
      const weight = Number(s.weight);
      const reps = Number(s.reps);
      if (Number.isNaN(weight) || weight < 0 || Number.isNaN(reps) || reps < 1) {
        Alert.alert('Invalid set', `Check weight & reps for ${s.exercise.name}`);
        return;
      }
      parsedSets.push({
        exerciseId: s.exercise.id,
        weight,
        reps: Math.round(reps),
        rpe: s.rpe ? Number(s.rpe) : undefined,
        isWarmup: s.isWarmup,
      });
    }

    setSaving(true);
    try {
      const res = await workoutsApi.create({
        title: title.trim(),
        sets: parsedSets,
      });
      setDraftSets([]);
      await loadData();
      if (res.prsCount > 0) {
        Alert.alert('New Personal Record!', `You hit ${res.prsCount} new PR(s) in this session!`);
      } else {
        Alert.alert('Saved', 'Workout logged.');
      }
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to save workout');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWorkout = async (id: string) => {
    try {
      await workoutsApi.remove(id);
      setWorkouts((prev) => prev.filter((w) => w.id !== id));
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not delete workout');
    }
  };

  const filteredExercises = exercises.filter(
    (e) =>
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.muscleGroup.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Log Gym Session</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Workout Title</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="Upper Body / Push"
          placeholderTextColor={colors.textMuted}
        />

        {draftSets.map((s, idx) => (
          <View key={s.key} style={styles.setBox}>
            <View style={styles.setHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.setName}>
                  {idx + 1}. {s.exercise.name}
                </Text>
                {s.exercise.stats ? (
                  <Text style={styles.overloadHint}>
                    Last: {s.exercise.stats.lastWeight}
                    {unit} × {s.exercise.stats.lastReps} | PR e1RM: {s.exercise.stats.best1RM}
                    {unit}
                  </Text>
                ) : (
                  <Text style={styles.overloadHint}>First time logging this lift</Text>
                )}
              </View>
              <Pressable onPress={() => removeDraftSet(s.key)}>
                <Text style={styles.removeTxt}>Remove</Text>
              </Pressable>
            </View>

            <View style={styles.setInputs}>
              <View style={styles.numCol}>
                <Text style={styles.miniLabel}>Weight ({unit})</Text>
                <TextInput
                  style={styles.miniInput}
                  value={s.weight}
                  onChangeText={(v) => updateDraftSet(s.key, { weight: v })}
                  keyboardType="numeric"
                  placeholder="60"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <View style={styles.numCol}>
                <Text style={styles.miniLabel}>Reps</Text>
                <TextInput
                  style={styles.miniInput}
                  value={s.reps}
                  onChangeText={(v) => updateDraftSet(s.key, { reps: v })}
                  keyboardType="numeric"
                  placeholder="8"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <View style={styles.numCol}>
                <Text style={styles.miniLabel}>RPE</Text>
                <TextInput
                  style={styles.miniInput}
                  value={s.rpe}
                  onChangeText={(v) => updateDraftSet(s.key, { rpe: v })}
                  keyboardType="numeric"
                  placeholder="8.5"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <Pressable
                style={[styles.warmupBtn, s.isWarmup && styles.warmupBtnActive]}
                onPress={() => updateDraftSet(s.key, { isWarmup: !s.isWarmup })}
              >
                <Text style={[styles.warmupText, s.isWarmup && { color: colors.bg }]}>W</Text>
              </Pressable>
            </View>
          </View>
        ))}

        <View style={styles.rowBtns}>
          <Pressable style={styles.addExBtn} onPress={() => setPickerOpen(true)}>
            <Text style={styles.addExText}>+ Add Set / Exercise</Text>
          </Pressable>
          <Pressable
            style={[styles.saveBtn, saving && { opacity: 0.6 }]}
            onPress={handleSaveWorkout}
            disabled={saving}
          >
            <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save Workout'}</Text>
          </Pressable>
        </View>
      </View>

      <Text style={styles.heading}>Recent Workouts</Text>
      {workouts.length === 0 ? (
        <View style={styles.card}>
          <Text style={{ color: colors.textMuted }}>No workouts logged yet.</Text>
        </View>
      ) : (
        workouts.map((w) => {
          const totalVol = w.sets.filter((s) => !s.isWarmup).reduce((a, b) => a + b.volume, 0);
          const prCount = w.sets.filter((s) => s.isPR).length;
          return (
            <View key={w.id} style={styles.historyCard}>
              <View style={styles.historyHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.historyTitle}>{w.title}</Text>
                  <Text style={styles.historyMeta}>
                    {formatShortDate(w.date)} • {w.sets.length} sets • {Math.round(totalVol)} {unit} vol
                  </Text>
                </View>
                {prCount > 0 && (
                  <View style={styles.prTag}>
                    <Text style={styles.prTagText}>{prCount} PR</Text>
                  </View>
                )}
                <Pressable onPress={() => handleDeleteWorkout(w.id)} style={{ marginLeft: 10 }}>
                  <Text style={styles.removeTxt}>Del</Text>
                </Pressable>
              </View>

              {w.sets.map((s) => (
                <Text key={s.id} style={styles.historySet}>
                  {s.exercise.name}: {s.weight}
                  {unit} × {s.reps} {s.isWarmup ? '(Warmup)' : ''} {s.isPR ? '★ PR' : ''}
                </Text>
              ))}
            </View>
          );
        })
      )}

      <Modal visible={pickerOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalTop}>
              <Text style={styles.modalTitle}>Select Exercise</Text>
              <Pressable onPress={() => setPickerOpen(false)}>
                <Text style={{ color: colors.accent, fontWeight: '700' }}>Close</Text>
              </Pressable>
            </View>

            <TextInput
              style={styles.input}
              value={search}
              onChangeText={setSearch}
              placeholder="Search exercise or muscle..."
              placeholderTextColor={colors.textMuted}
            />

            <ScrollView style={{ maxHeight: 280, marginVertical: 10 }}>
              {filteredExercises.map((ex) => (
                <Pressable
                  key={ex.id}
                  style={styles.exOption}
                  onPress={() => addSetForExercise(ex)}
                >
                  <View>
                    <Text style={styles.exName}>{ex.name}</Text>
                    <Text style={styles.exMeta}>
                      {ex.muscleGroup} • {ex.equipment}
                    </Text>
                  </View>
                  {ex.stats && (
                    <Text style={styles.exLast}>
                      Last: {ex.stats.lastWeight}
                      {unit}×{ex.stats.lastReps}
                    </Text>
                  )}
                </Pressable>
              ))}
            </ScrollView>

            <Text style={styles.miniLabel}>Or create custom exercise</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              <TextInput
                style={[styles.miniInput, { flex: 2 }]}
                value={customName}
                onChangeText={setCustomName}
                placeholder="Exercise name"
                placeholderTextColor={colors.textMuted}
              />
              <TextInput
                style={[styles.miniInput, { flex: 1 }]}
                value={customMuscle}
                onChangeText={setCustomMuscle}
                placeholder="Muscle"
                placeholderTextColor={colors.textMuted}
              />
              <Pressable style={styles.createBtn} onPress={handleCreateCustomExercise}>
                <Text style={{ color: colors.bg, fontWeight: '800' }}>Add</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center', alignItems: 'center' },
  heading: { color: colors.text, fontSize: 20, fontWeight: '800', marginBottom: 10, marginTop: 4 },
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
  setBox: {
    backgroundColor: colors.cardElevated,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  setHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  setName: { color: colors.text, fontWeight: '700', fontSize: 14 },
  overloadHint: { color: colors.primary, fontSize: 11, marginTop: 2, fontWeight: '600' },
  removeTxt: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  setInputs: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  numCol: { flex: 1 },
  miniLabel: { color: colors.textMuted, fontSize: 11, marginBottom: 4 },
  miniInput: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: colors.text,
    fontSize: 14,
  },
  warmupBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  warmupBtnActive: { backgroundColor: colors.gold, borderColor: colors.gold },
  warmupText: { color: colors.textMuted, fontWeight: '800', fontSize: 13 },
  rowBtns: { flexDirection: 'row', gap: 10, marginTop: 4 },
  addExBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  addExText: { color: colors.accent, fontWeight: '700', fontSize: 13 },
  saveBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveText: { color: colors.bg, fontWeight: '800', fontSize: 14 },
  historyCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  historyHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  historyTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  historyMeta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  prTag: {
    backgroundColor: colors.goldDim,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  prTagText: { color: colors.gold, fontSize: 11, fontWeight: '800' },
  historySet: { color: colors.textMuted, fontSize: 13, marginTop: 3 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  modalTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  exOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  exName: { color: colors.text, fontSize: 15, fontWeight: '600' },
  exMeta: { color: colors.textMuted, fontSize: 12 },
  exLast: { color: colors.primary, fontSize: 12, fontWeight: '600' },
  createBtn: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
});
