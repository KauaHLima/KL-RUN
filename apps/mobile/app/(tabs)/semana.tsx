import { useQuery } from '@tanstack/react-query';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { apiFetch } from '../../src/lib/api';

interface ScheduleResponse {
  weekWorkouts: Array<{ id: string; scheduledOn: string; title: string; status: string }>;
}

export default function WeekScreen() {
  const query = useQuery({
    queryKey: ['mobile-week'],
    queryFn: () => apiFetch<ScheduleResponse>('/api/v1/athlete/schedule'),
  });

  if (query.isLoading) return <Text style={styles.msg}>Carregando semana...</Text>;
  if (query.isError) return <Text style={styles.err}>Erro ao carregar semana.</Text>;

  return (
    <FlatList
      contentContainerStyle={styles.container}
      data={query.data?.weekWorkouts ?? []}
      keyExtractor={(item) => item.id}
      ListEmptyComponent={<Text style={styles.msg}>Nenhum treino nesta semana.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.date}>{item.scheduledOn}</Text>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.status}>{item.status}</Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10 },
  card: { backgroundColor: '#FFF', padding: 14, borderRadius: 10, borderWidth: 1, borderColor: '#D0D7CE' },
  date: { fontSize: 12, color: '#46535F' },
  title: { fontSize: 15, fontWeight: '700', color: '#101820' },
  status: { fontSize: 12, color: '#0E5A64', marginTop: 4 },
  msg: { padding: 20, color: '#46535F' },
  err: { padding: 20, color: '#D9482B' },
});
