import * as React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { mobileSupabase } from '../../src/lib/api';
import { registerNativePushToken } from '../../src/lib/push';

export default function MobileLoginScreen() {
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  async function handleLogin() {
    setError(null);
    const { error: authErr } = await mobileSupabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (authErr) {
      setError('E-mail ou senha inválidos.');
      return;
    }
    await registerNativePushToken().catch(() => undefined);
    router.replace('/(tabs)/hoje');
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Cadência</Text>
      <TextInput
        accessibilityLabel="E-mail"
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="E-mail"
        value={email}
        onChangeText={setEmail}
        style={styles.input}
      />
      <TextInput
        accessibilityLabel="Senha"
        secureTextEntry
        placeholder="Senha"
        value={password}
        onChangeText={setPassword}
        style={styles.input}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable onPress={handleLogin} style={styles.button}>
        <Text style={styles.buttonText}>Entrar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#F4F6F3', gap: 12 },
  title: { fontSize: 28, fontWeight: '700', color: '#101820', marginBottom: 8 },
  input: { backgroundColor: '#FFF', borderWidth: 1, borderColor: '#D0D7CE', borderRadius: 10, padding: 12 },
  error: { color: '#D9482B', fontSize: 13 },
  button: { backgroundColor: '#0E5A64', borderRadius: 10, padding: 14, alignItems: 'center' },
  buttonText: { color: '#FFF', fontWeight: '700' },
});
