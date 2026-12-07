import * as React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { workoutFeedbackRequestSchema } from '@cadencia/contracts';
import { apiFetch } from '../../src/lib/api';

export default function FeedbackScreen() {
  const [workoutId, setWorkoutId] = React.useState('');
  const [feeling, setFeeling] = React.useState('4');
  const [rpe, setRpe] = React.useState('6');
  const [note, setNote] = React.useState('');
  const [status, setStatus] = React.useState<string | null>(null);

  async function handleSend() {
    const parsed = workoutFeedbackRequestSchema.safeParse({
      workoutId,
      feeling: Number(feeling),
      rpe: Number(rpe),
      note,
    });
    if (!parsed.success) {
      setStatus('Verifique treino, sensação (1–6) e RPE (1–10).');
      return;
    }
    try {
      await apiFetch('/api/v1/athlete/feedbacks', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });
      setStatus('Feedback enviado ao treinador.');
      setNote('');
    } catch {
      setStatus('Não foi possível enviar o feedback.');
    }
  }

  return (
    <View style={styles.container}>
      <TextInput placeholder="ID do treino" value={workoutId} onChangeText={setWorkoutId} style={styles.input} />
      <TextInput placeholder="Sensação (1 a 6)" keyboardType="number-pad" value={feeling} onChangeText={setFeeling} style={styles.input} />
      <TextInput placeholder="RPE (1 a 10)" keyboardType="number-pad" value={rpe} onChangeText={setRpe} style={styles.input} />
      <TextInput placeholder="Observações" multiline value={note} onChangeText={setNote} style={styles.input} />
      <Pressable onPress={handleSend} style={styles.button}>
        <Text style={styles.buttonText}>Enviar feedback</Text>
      </Pressable>
      {status ? <Text style={styles.status}>{status}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 10 },
  input: { backgroundColor: '#FFF', borderWidth: 1, borderColor: '#D0D7CE', borderRadius: 10, padding: 10 },
  button: { backgroundColor: '#0E5A64', borderRadius: 10, padding: 14, alignItems: 'center' },
  buttonText: { color: '#FFF', fontWeight: '700' },
  status: { color: '#0E5A64', fontSize: 13 },
});
