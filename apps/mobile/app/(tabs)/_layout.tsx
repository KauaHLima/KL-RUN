import { Tabs } from 'expo-router';

export default function AthleteTabsLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: '#0E5A64' }}>
      <Tabs.Screen name="hoje" options={{ title: 'Hoje' }} />
      <Tabs.Screen name="semana" options={{ title: 'Semana' }} />
      <Tabs.Screen name="registrar" options={{ title: 'Registrar' }} />
      <Tabs.Screen name="progresso" options={{ title: 'Progresso' }} />
      <Tabs.Screen name="feedback" options={{ title: 'Feedback' }} />
    </Tabs>
  );
}
