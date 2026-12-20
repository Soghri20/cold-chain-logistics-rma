import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Animated, Easing, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View
} from 'react-native';
import { errorMessage, invalidCredentials, login, type Session } from './api';
import { useMotionPreference, usePasswordFeedback } from './motion';
import { CtaButton, Message, colors, images, styles } from './ui';

const top = 24;
const markSize = 48;
const curve = Easing.bezier(0.22, 0.72, 0.2, 1);

export function SignIn({ notice, signedIn }: { notice: string; signedIn: (session: Session) => void }) {
  const [email, setEmail] = useState(__DEV__ ? 'driver@coldchain.local' : '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [passwordRejected, setPasswordRejected] = useState(false);
  const [viewport, setViewport] = useState(0);
  const [introDone, setIntroDone] = useState(false);
  const editing = useRef<ComponentRef<typeof TextInput>>(null);
  const requestBusy = useRef(false);
  const timeline = useRef(new Animated.Value(0)).current;
  const motion = useMotionPreference();
  const { translateX, shake } = usePasswordFeedback();
  const canAnimate = motion === false;

  useEffect(() => {
    if (motion === true) {
      timeline.setValue(1);
      setIntroDone(true);
    }
    if (!canAnimate || !viewport || introDone) return;
    const animation = Animated.timing(timeline, {
      toValue: 1, duration: 1240, easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web', isInteraction: false
    });
    animation.start(({ finished }) => { if (finished) setIntroDone(true); });
    return () => animation.stop();
  }, [canAnimate, introDone, motion, timeline, viewport]);

  function finishIntro() {
    if (introDone) return;
    timeline.stopAnimation();
    timeline.setValue(1);
    setIntroDone(true);
  }

  async function submit() {
    if (requestBusy.current) return;
    finishIntro();
    setError('');
    setPasswordRejected(false);
    if (!email.trim() || !password) {
      setError('Saisissez votre adresse e-mail et votre mot de passe.');
      return;
    }
    requestBusy.current = true;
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
      if (invalidCredentials(failure)) {
        setPasswordRejected(true);
        shake();
      }
      setError(errorMessage(failure));
    } finally {
      requestBusy.current = false;
      setBusy(false);
    }
  }

  const from = Math.max(0, (viewport - markSize) / 2 - top);
  const staticScreen = motion === true || introDone;
  const phase = (start: number, finish: number, initial: number, end: number) => staticScreen ? end : timeline.interpolate({
    inputRange: [start, finish], outputRange: [initial, end], extrapolate: 'clamp', easing: curve
  });

  return (
    <View style={local.screen} onLayout={({ nativeEvent }) => setViewport(nativeEvent.layout.height)}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
        <Animated.View style={[local.scene, {
          top: Math.max(96, Math.min(176, viewport * 0.2)), opacity: phase(0.1, 0.58, 0, 1), transform: [{ translateY: phase(0.1, 0.68, 32, 0) }]
        }]}>
          <View style={local.routeTrack} />
          <View style={local.routeInner} />
          <View style={local.routeDot} />
          <Image source={images.truck} style={local.truck} resizeMode="contain" />
        </Animated.View>
        <Animated.View style={[local.mark, { opacity: viewport || staticScreen ? 1 : 0, transform: [
          { translateY: phase(0.39, 0.75, from, 0) },
          { scale: phase(0.39, 0.75, 1.28, 1) }
        ] }]}>
          <Image source={images.logoLight} style={local.logo} accessibilityIgnoresInvertColors />
        </Animated.View>
        <Animated.Text style={[local.wordmark, { opacity: phase(0.6, 0.8, 0, 1) }]}>ColdChain</Animated.Text>
      </View>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={local.content} keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} onScrollBeginDrag={finishIntro}>
          <Animated.View style={[local.form, {
            opacity: phase(0.64, 1, 0, 1), transform: [{ translateY: phase(0.64, 1, 28, 0) }]
          }]}>
            <Text accessibilityRole="header" style={local.title}>Espace chauffeur</Text>
            <Message error>{error || notice}</Message>
            <View style={styles.fields}>
              <Text style={local.label} nativeID="email-label">Adresse e-mail</Text>
              <TextInput accessibilityLabel="Adresse e-mail" accessibilityLabelledBy="email-label" style={local.input} value={email}
                onFocus={finishIntro} onChangeText={(value) => { setEmail(value); setPasswordRejected(false); }}
                keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email"
                textContentType="username" editable={!busy} returnKeyType="next" submitBehavior="submit"
                onSubmitEditing={() => editing.current?.focus()} />
            </View>
            <Animated.View style={[styles.fields, { transform: [{ translateX }] }]}>
              <Text style={local.label} nativeID="password-label">Mot de passe</Text>
              <TextInput ref={editing} accessibilityLabel="Mot de passe" accessibilityLabelledBy="password-label"
                style={[local.input, passwordRejected && local.rejected]} value={password}
                onFocus={finishIntro} onChangeText={(value) => { setPassword(value); setPasswordRejected(false); }}
                secureTextEntry autoComplete="current-password" textContentType="password" editable={!busy}
                returnKeyType="go" onSubmitEditing={submit} />
            </Animated.View>
            <CtaButton label={busy ? 'Connexion…' : 'Se connecter'} disabled={busy} busy={busy} onPress={submit} />
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const local = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.night, overflow: 'hidden' },
  scene: { position: 'absolute', height: 252, width: '100%', maxWidth: 600, alignSelf: 'center' },
  routeTrack: { position: 'absolute', top: 90, left: '-14%', width: '112%', height: 200, borderWidth: 1, borderColor: 'rgba(61, 220, 151, 0.4)', borderRadius: 72, transform: [{ rotate: '-19deg' }] },
  routeInner: { position: 'absolute', top: 107, left: '-10%', width: '102%', height: 166, borderWidth: 1, borderColor: 'rgba(61, 220, 151, 0.22)', borderRadius: 64, transform: [{ rotate: '-19deg' }] },
  routeDot: { position: 'absolute', top: 104, right: '19%', width: 8, height: 8, borderRadius: 4, backgroundColor: colors.mint },
  truck: { position: 'absolute', width: '81%', height: 204, alignSelf: 'center', top: 24 },
  mark: { position: 'absolute', top, alignSelf: 'center', width: markSize, height: markSize },
  logo: { width: '100%', height: '100%' },
  wordmark: { position: 'absolute', top: top + markSize + 6, alignSelf: 'center', fontSize: 21, fontWeight: '700', color: colors.nightInk },
  content: { flexGrow: 1, justifyContent: 'flex-end', alignSelf: 'center', width: '100%', maxWidth: 480, paddingTop: 286, paddingBottom: 24, paddingHorizontal: 20 },
  form: { padding: 20, backgroundColor: '#15224b', borderRadius: 18, borderWidth: 1, borderColor: '#3a506e', gap: 12 },
  title: { fontSize: 27, lineHeight: 34, fontWeight: '700', color: colors.nightInk, marginBottom: 4 },
  label: { color: colors.nightMuted, fontSize: 14, fontWeight: '500' },
  input: { minHeight: 48, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: colors.nightInk, backgroundColor: colors.night, borderColor: '#58718f', borderWidth: 1 },
  rejected: { borderColor: '#ff8377' }
});
