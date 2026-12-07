import { useQuery } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';
import { formatPaceSecPerKm } from '@cadencia/domain/shared/units';
import { apiFetch } from '../../src/lib/api';

interface ProgressResponse {
  volume: { weeklyDistanceM: number; monthlyDistanceM: number };
  avgPaceSecPerKm: number | null;
  adherence: { ratePercent: number };
}

export default function ProgressScreen() {
  const query = useQuery({
    queryKey: ['mobile-progress'],
    queryFn: () => apiFetch<ProgressResponse>('/api/v1/athlete/progress'),
  });

  if (query.isLoading) return <Text style={styles.msg}>Carregando progresso...</Text>;
  if (query.isError || !query.data) return <Text style={styles.err}>Erro ao carregar progresso.</Text>;

  return (
    <View style={styles.container}>
      <Text style={styles.kpi}>Semana: {(query.data.volume.weeklyDistanceM / 1000).toFixed(1)} km</Text>
      <Text style={styles.kpi}>Mês: {(query.data.volume.monthlyDistanceM / 1000).toFixed(1)} km</Text>
      <Text style={styles.kpi}>
        Ritmo médio: {query.data.avgPaceSecPerKm ? formatPaceSecPerKm(query.data.avgPaceSecPerKm) : '--:--/km'}
      </Text>
      <Text style={styles.kpi}>Aderência: {query.data.adherence.ratePercent}%</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 12 },
  kpi: { fontSize: 18, fontWeight: '700', color: '#101820' },
  msg: { padding: 20, color: '#46535F' },
  err: { padding: 20, color: '#D9482B' },
});
