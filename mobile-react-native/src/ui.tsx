import { type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

export const colors = {
  background: '#eff4fb', paper: '#fff', ink: '#13284a', muted: '#526786',
  accent: '#1554cf', edge: '#d5e0ef', alert: '#9b3024', navy: '#0c2348',
  navyMuted: '#c9d8ef', bluePale: '#e8f1ff'
};

export const tripStates = {
  Planned: 'Planifié', InTransit: 'En cours', Delivered: 'Livré', Cancelled: 'Annulé'
};
export const coverageStates = { Active: 'Active', Expired: 'Expirée', Cancelled: 'Annulée' };
export const risks = { Faible: 'Faible', Modere: 'Modéré', Eleve: 'Élevé' };
export const claimStates = { Submitted: 'Déclarée', UnderReview: 'En instruction', Closed: 'Clôturée' };
const dates = new Intl.DateTimeFormat('fr-MA', { dateStyle: 'medium', timeStyle: 'short' });
export const formatDate = (date: string) => dates.format(new Date(date));
export const asPercent = new Intl.NumberFormat('fr-MA', { style: 'percent', maximumFractionDigits: 2 });

export function Brand() {
  return (
    <View style={styles.brand}>
      <View accessible={false} style={styles.brandMark}>
        <View style={[styles.brandStroke, styles.brandStrokeTop]} />
        <View style={[styles.brandStroke, styles.brandStrokeBottom]} />
      </View>
      <Text style={styles.brandName}>ColdChain</Text>
    </View>
  );
}

export function Button({ children, onPress, secondary = false, quiet = false, disabled = false }:
  { children: string; onPress: () => void; secondary?: boolean; quiet?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [
        styles.button, secondary && styles.secondary, quiet && styles.quiet,
        disabled ? styles.disabled : pressed && styles.pressed
      ]}>
      <Text style={[styles.buttonText, secondary && styles.secondaryText, quiet && styles.quietText]}>{children}</Text>
    </Pressable>
  );
}

export function Choice({ label, selected, disabled, onPress }:
  { label: string; selected: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" aria-checked={selected} accessibilityState={{ checked: selected, disabled }}
      disabled={disabled} onPress={onPress}
      style={[styles.choice, selected && styles.choiceSelected, disabled && styles.disabled]}>
      <Text style={[styles.choiceText, selected && styles.secondaryText]}>{label}</Text>
    </Pressable>
  );
}

export function Message({ children, error = false }: { children: string; error?: boolean }) {
  if (!children) return null;
  return <Text accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite"
    style={[styles.message, error && styles.error]}>{children}</Text>;
}

export function Loading() {
  return <ActivityIndicator accessibilityLabel="Chargement" color={colors.accent} style={styles.loading} />;
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function Fact({ label, children }: { label: string; children: string }) {
  return <View style={styles.fact}><Text style={styles.muted}>{label}</Text><Text style={styles.factValue}>{children}</Text></View>;
}

export function Status({ children, complete = false }: { children: string; complete?: boolean }) {
  return <Text style={[styles.tag, complete && styles.complete]}>{children}</Text>;
}

export function Route({ origin, destination, onDark = false, heading = false }:
  { origin: string; destination: string; onDark?: boolean; heading?: boolean }) {
  return (
    <View style={styles.route} accessible accessibilityRole={heading ? 'header' : undefined}
      accessibilityLabel={origin + ' → ' + destination}>
      <View style={styles.routeTrack} accessible={false}>
        <View style={[styles.routePoint, onDark && styles.lightPoint]} />
        <View style={[styles.routeRail, onDark && styles.lightRail]} />
        <View style={[styles.routeEnd, onDark && styles.lightEnd]} />
      </View>
      <View style={styles.routeStops}>
        <Text style={[styles.routeCity, onDark && styles.routeCityOnDark]}>{origin}</Text>
        <Text style={[styles.routeCity, onDark && styles.routeCityOnDark]}>{destination}</Text>
      </View>
    </View>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 18, gap: 13 },
  loginContent: { maxWidth: 480, paddingTop: 24, gap: 0 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  heading: { color: colors.ink, fontSize: 29, lineHeight: 35, fontWeight: '800', letterSpacing: -1 },
  subtitle: { color: colors.ink, fontSize: 17, fontWeight: '700', letterSpacing: -.25 },
  text: { color: colors.ink, fontSize: 15, lineHeight: 23 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 21, flexShrink: 1 },
  meta: { color: colors.muted, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  tag: { alignSelf: 'flex-start', color: '#17458e', fontWeight: '700', fontSize: 12, backgroundColor: colors.bluePale, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20 },
  complete: { color: '#205a48', backgroundColor: '#e4f2ec' },
  message: { color: '#17458e', backgroundColor: colors.bluePale, borderRadius: 8, padding: 9, lineHeight: 21, fontWeight: '600' },
  error: { color: colors.alert, backgroundColor: '#fcebe8' },
  card: { borderColor: colors.edge, borderWidth: 1, borderRadius: 11, backgroundColor: colors.paper, padding: 15, gap: 10 },
  cardPressed: { borderColor: colors.accent, backgroundColor: '#f5f9ff' },
  fact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  factValue: { color: colors.ink, fontWeight: '600', textAlign: 'right', flexShrink: 1, fontSize: 14, lineHeight: 21, fontVariant: ['tabular-nums'] },
  fields: { gap: 8 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choice: { minHeight: 44, minWidth: 88, flexGrow: 1, borderColor: colors.edge, borderWidth: 1, borderRadius: 7, padding: 8, justifyContent: 'center', alignItems: 'center' },
  choiceSelected: { borderColor: colors.accent, backgroundColor: colors.bluePale },
  choiceText: { color: colors.ink, fontWeight: '600', textAlign: 'center' },
  input: { color: colors.ink, borderWidth: 1, borderColor: '#bdcce1', borderRadius: 7, backgroundColor: colors.paper, paddingHorizontal: 12, paddingVertical: 10, minHeight: 47, fontSize: 16 },
  button: { minHeight: 44, backgroundColor: colors.accent, borderColor: colors.accent, borderWidth: 1, borderRadius: 7, padding: 10, alignItems: 'center', justifyContent: 'center' },
  secondary: { backgroundColor: colors.paper, borderColor: '#bdcce1' },
  quiet: { backgroundColor: 'transparent', borderColor: 'transparent' },
  buttonText: { color: colors.paper, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  secondaryText: { color: '#154899' },
  quietText: { color: '#154899' },
  disabled: { opacity: .57 },
  pressed: { opacity: .79 },
  loading: { padding: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: { width: 30, height: 30, borderRadius: 7, backgroundColor: '#2466e9', position: 'relative' },
  brandStroke: { position: 'absolute', width: 13, height: 5, borderColor: '#fff', borderWidth: 1.6, borderRadius: 5, transform: [{ rotate: '-35deg' }] },
  brandStrokeTop: { left: 6, top: 8 },
  brandStrokeBottom: { right: 6, bottom: 8 },
  brandName: { fontSize: 19, fontWeight: '800', letterSpacing: -.5, color: '#fff' },
  masthead: { backgroundColor: colors.navy, padding: 17, borderRadius: 11, gap: 12 },
  mastheadTitle: { color: '#fff' },
  onNavyMuted: { color: colors.navyMuted, fontSize: 14, lineHeight: 20 },
  loginHeader: { backgroundColor: colors.navy, padding: 22, gap: 10, borderTopLeftRadius: 12, borderTopRightRadius: 12 },
  loginPanel: { backgroundColor: '#fff', borderColor: colors.edge, borderWidth: 1, borderBottomLeftRadius: 12, borderBottomRightRadius: 12, padding: 21, gap: 14 },
  loginLabel: { fontWeight: '600', color: colors.ink },
  route: { flexDirection: 'row', alignSelf: 'stretch', gap: 11, minHeight: 49 },
  routeTrack: { width: 9, alignItems: 'center', paddingTop: 7, paddingBottom: 7 },
  routePoint: { width: 8, height: 8, borderWidth: 2, borderColor: colors.accent, borderRadius: 8 },
  routeEnd: { width: 8, height: 8, borderRadius: 2, backgroundColor: colors.accent },
  routeRail: { width: 1, flexGrow: 1, backgroundColor: '#a1b9df' },
  lightPoint: { borderColor: '#9bc2ff' },
  lightRail: { backgroundColor: '#6d91c8' },
  lightEnd: { backgroundColor: '#9bc2ff' },
  routeStops: { flex: 1, gap: 4 },
  routeCity: { color: colors.ink, fontSize: 17, fontWeight: '700', lineHeight: 22, letterSpacing: -.3 },
  routeCityOnDark: { color: '#fff', fontSize: 22, lineHeight: 28 },
  footerBar: { borderTopColor: colors.edge, borderTopWidth: 1, backgroundColor: colors.paper },
  footerContent: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 10, gap: 7 },
  separator: { borderTopColor: colors.edge, borderTopWidth: 1, marginVertical: 2 }
});
