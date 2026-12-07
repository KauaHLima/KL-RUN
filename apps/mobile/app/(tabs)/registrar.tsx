import * as React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { manualActivityRequestSchema } from '@cadencia/contracts';
import { calculatePaceSecPerKm, formatPaceSecPerKm } from '@cadencia/domain/shared/units';
import { apiFetch } from '../../src/lib/api';

export default function RegisterScreen() {
  const [distanceM, setDistanceM] = React.useState('5000');
  const [durationS, setDurationS] = React.useState('1500');
  const [status, setStatus] = React.useState<string | null>(null);

  const pace = calculatePaceSecPerKm(Number(distanceM), Number(durationS));

  async function handleSubmit() {
    const parsed = manualActivityRequestSchema.safeParse({
      startedAtIso: new Date().toISOString(),
      distanceM: Number(distanceM),
      durationS: Number(durationS),
    });
    if (!parsed.success) {
      setStatus('Verifique distância e tempo.');
      return;
    }
    try {
      await apiFetch('/api/v1/athlete/activities', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });
      setStatus('Corrida registrada com sucesso.');
    } catch {
      setStatus('Erro ao registrar corrida.');
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Distância (m)</Text>
      <TextInput keyboardType="number-pad" value={distanceM} onChangeText={setDistanceM} style={styles.input} />
      <Text style={styles.label}>Tempo (s)</Text>
      <TextInput keyboardType="number-pad" value={durationS} onChangeText={setDurationS} style={styles.input} />
      <Text>Ritmo: {pace ? formatPaceSecPerKm(pace) : '--:--/km'}</Text>
      <Pressable onPress={handleSubmit} style={styles.button}>
        <Text style={styles.buttonText}>Registrar corrida</Text>
      </Pressable>
      {status ? <Text style={styles.status}>{status}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 10 },
  label: { fontSize: 13, fontWeight: '600', color: '#101820' },
  input: { backgroundColor: '#FFF', borderWidth: 1, borderColor: '#D0D7CE', borderRadius: 10, padding: 10 },
  button: { backgroundColor: '#0E5A64', borderRadius: 10, padding: 14, alignItems: 'center' },
  buttonText: { color: '#FFF', fontWeight: '700' },
  status: { color: '#0E5A64', fontSize: 13 },
});
