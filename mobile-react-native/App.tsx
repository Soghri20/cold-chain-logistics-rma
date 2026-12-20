import { useMemo, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StatusBar, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { driverApi, errorMessage, login, type Session } from './src/api';
import { DriverWorkspace } from './src/DriverWorkspace';
import { Backdrop, Brand, Button, Glass, Message, images, styles } from './src/ui';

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
      <Backdrop>
        <SafeAreaView style={styles.safe}>
          <StatusBar barStyle="dark-content" />
          {session && api ? <DriverWorkspace api={api} name={session.user.fullName} logout={() => {
            setSession(null);
            setNotice('');
          }} /> : <SignIn notice={notice} signedIn={(next) => {
            setNotice('');
            setSession(next);
          }} />}
        </SafeAreaView>
      </Backdrop>
    </SafeAreaProvider>
  );
}

function SignIn({ notice, signedIn }: { notice: string; signedIn: (session: Session) => void }) {
  // En développement, « admin / admin » est pré-rempli et ouvre le compte chauffeur de démo.
  const [email, setEmail] = useState(__DEV__ ? 'admin' : '');
  const [password, setPassword] = useState(__DEV__ ? 'admin' : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    setError('');
    if (!email.trim() || !password) {
      setError('Saisissez votre adresse e-mail et votre mot de passe.');
      return;
    }
    setBusy(true);
    try {
      const account = __DEV__ && email.trim().toLowerCase() === 'admin' ? 'driver@coldchain.local' : email;
      const session = await login(account, password);
      if (session.user.role !== 'Driver') {
        setError('Connectez-vous avec un compte chauffeur.');
        return;
      }
      signedIn(session);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.content, { gap: 20 }]} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Brand light />
          <Text accessibilityRole="header" style={styles.heroTitle}>Espace chauffeur</Text>
          <Text style={styles.heroLead}>Démarrez vos trajets, confirmez la livraison et déclarez une avarie depuis la route</Text>
          <Image source={images.truck} style={styles.heroImage} resizeMode="contain" accessibilityIgnoresInvertColors />
        </View>
        <Glass style={[styles.card, { padding: 20, gap: 16 }]}>
          <Text style={styles.subtitle}>Connexion</Text>
          <Message error>{error || notice}</Message>
          <View style={styles.fields}>
            <Text style={styles.label} nativeID="email-label">Adresse e-mail</Text>
            <TextInput accessibilityLabel="Adresse e-mail" accessibilityLabelledBy="email-label" style={styles.input} value={email}
              onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
              autoComplete="email" textContentType="username" editable={!busy} returnKeyType="next" />
          </View>
          <View style={styles.fields}>
            <Text style={styles.label} nativeID="password-label">Mot de passe</Text>
            <TextInput accessibilityLabel="Mot de passe" accessibilityLabelledBy="password-label" style={styles.input} value={password}
              onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password"
              editable={!busy} returnKeyType="go" onSubmitEditing={submit} />
          </View>
          {__DEV__ ? <Text style={styles.note}>Démo locale : admin / admin ouvre le compte chauffeur</Text> : null}
          <Button onPress={submit} disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</Button>
        </Glass>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
