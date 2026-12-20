import { useMemo, useState } from 'react';
import { Image, StatusBar, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { driverApi, type Session } from './src/api';
import { SignIn } from './src/SignIn';
import { DriverWorkspace } from './src/DriverWorkspace';
import { colors, images, styles } from './src/ui';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [notice, setNotice] = useState('');
  const api = useMemo(() => {
    if (!session) return null;
    return driverApi(session.accessToken, () => {
      setSession((current) => current === session ? null : current);
      setNotice('Session expirée. Reconnectez-vous.');
    });
  }, [session]);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.safe, { backgroundColor: session ? colors.canvas : colors.night }]}>
        {session && api ? (
          <Image source={images.backdrop} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="cover" aria-hidden />
        ) : null}
        <StatusBar barStyle={session ? "dark-content" : "light-content"} />
        {session && api ? <DriverWorkspace api={api} name={session.user.fullName} logout={() => {
          setSession(null);
          setNotice('');
        }} /> : <SignIn notice={notice} signedIn={(next) => {
          setNotice('');
          setSession(next);
        }} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
