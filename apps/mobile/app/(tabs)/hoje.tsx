import { useQuery } from '@tanstack/react-query';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatWorkoutPreview } from '@cadencia/domain/workouts/preview';
import type { WorkoutStructureV1 } from '@cadencia/domain/workouts/schema';
import type { PaceZone } from '@cadencia/domain/zones/calculator';
import { apiFetch } from '../../src/lib/api';

interface TodayResponse {
  todayIso: string;
  workout: {
    id: string;
    title: string;
    plannedDistanceM: number;
    plannedDurationS: number;
    structure: WorkoutStructureV1;
    zones: PaceZone[];
  } | null;
}

export default function TodayScreen() {
  const query = useQuery({
    queryKey: ['mobile-today'],
    queryFn: () => apiFetch<TodayResponse>('/api/v1/athlete/today'),
  });

  if (query.isLoading) return <Text style={styles.msg}>Carregando treino de hoje...</Text>;
  if (query.isError) return <Text style={styles.err}>Não foi possível carregar o treino.</Text>;
  const wo = query.data?.workout;
  if (!wo) return <Text style={styles.msg}>Dia de descanso.</Text>;

  const lines = formatWorkoutPreview(wo.structure, wo.zones);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{wo.title}</Text>
      {lines.map((line, idx) => (
        <View key={idx} style={styles.step}>
          <Text>{idx + 1}. {line}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10 },
  title: { fontSize: 22, fontWeight: '700', color: '#101820' },
  step: { backgroundColor: '#FFF', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#D0D7CE' },
  msg: { padding: 20, color: '#46535F' },
  err: { padding: 20, color: '#D9482B' },
});
