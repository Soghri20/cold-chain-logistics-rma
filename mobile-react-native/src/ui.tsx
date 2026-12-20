import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Image, LayoutAnimation, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View, type ImageStyle, type StyleProp, type ViewStyle
} from 'react-native';
import { BlurView } from 'expo-blur';
import { MotionPanel, PressFeedback, useReducedMotion } from './motion';
import type { RiskLevel, Trip } from './api';

// La menthe indique les actions. Le bleu nuit structure le trajet et la connexion.
export const colors = {
  canvas: '#E4ECF2', paper: '#FFFFFF', raised: '#edf1f5',
  night: '#0B1640', nightInk: '#FFFFFF', nightMuted: '#c5d1e8', mint: '#3DDC97', mintPressed: '#6DE6B2',
  ink: '#0B1640', ink2: '#40506c', ink3: '#56647c',
  line: 'rgba(11, 22, 64, 0.08)', lineStrong: 'rgba(11, 22, 64, 0.16)',
  accent: '#087350', accentSoft: '#ddf8eb', accentWash: '#eefbf5',
  good: '#1f9d6b', warn: '#d98a00', alert: '#d93a2b', alertText: '#b42318', alertSoft: '#fdecea',
  zone: 'rgba(11, 22, 64, 0.08)'
};

export const images = {
  logo: require('../assets/logo.png'),
  logoLight: require('../assets/logo-light.png'),
  truck: require('../assets/truck-studio.webp'),
  cab: require('../assets/truck-cab.webp'),
  backdrop: require('../assets/backdrop.webp')
};

// Icônes lucide rendues en PNG noir, teintées par tintColor
const icons = {
  send: require('../assets/icons/send.png'),
  search: require('../assets/icons/search.png'),
  'chevron-down': require('../assets/icons/chevron-down.png'),
  'chevron-left': require('../assets/icons/chevron-left.png'),
  check: require('../assets/icons/check.png'),
  book: require('../assets/icons/book.png'),
  refresh: require('../assets/icons/refresh.png'),
  logout: require('../assets/icons/logout.png'),
  truck: require('../assets/icons/truck.png'),
  alert: require('../assets/icons/alert.png'),
  x: require('../assets/icons/x.png')
};
export type IconName = keyof typeof icons;

export const tripStates = {
  Planned: 'Planifié', InTransit: 'En cours', Delivered: 'Livré', Cancelled: 'Annulé'
};
export const coverageStates = { Active: 'Active', Expired: 'Expirée', Cancelled: 'Annulée' };
export const risks = { Faible: 'Faible', Modere: 'Modéré', Eleve: 'Élevé' };
export const claimStates = { Submitted: 'Déclarée', UnderReview: 'En instruction', Closed: 'Clôturée' };
const dates = new Intl.DateTimeFormat('fr-MA', { dateStyle: 'medium', timeStyle: 'short' });
export const formatDate = (date: string) => dates.format(new Date(date));
export const asPercent = new Intl.NumberFormat('fr-MA', { style: 'percent', maximumFractionDigits: 2 });
export const decimal = new Intl.NumberFormat('fr-MA', { maximumFractionDigits: 2 });
export const searchKey = (text: string) => text.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{Diacritic}/gu, '');

type Tone = 'neutral' | 'info' | 'good' | 'warn' | 'alert';
const toneColor: Record<Tone, string> = {
  neutral: '#9aa3b5', info: colors.accent, good: colors.good, warn: colors.warn, alert: colors.alert
};
export const tripTone = (status: keyof typeof tripStates): Tone =>
  status === 'InTransit' ? 'info' : status === 'Delivered' ? 'good' : 'neutral';
export const claimTone = (status: keyof typeof claimStates): Tone =>
  status === 'Submitted' ? 'warn' : status === 'UnderReview' ? 'info' : 'good';

const native = Platform.OS !== 'web';
function animateLayout() {
  if (native) LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity'));
}

export function Icon({ name, size = 18, color = colors.ink3, style }:
  { name: IconName; size?: number; color?: string; style?: StyleProp<ImageStyle> }) {
  return <Image source={icons[name]} style={[{ width: size, height: size, tintColor: color }, style]}
    accessibilityIgnoresInvertColors aria-hidden />;
}

export function Surface({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.surface, style]}>{children}</View>;
}

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <View style={styles.brand} accessible accessibilityLabel="ColdChain">
      <Image source={light ? images.logoLight : images.logo} style={styles.logo} accessibilityIgnoresInvertColors />
      <Text style={[styles.brandName, light && styles.onAccent]}>ColdChain</Text>
    </View>
  );
}

export function Button({ children, onPress, secondary = false, quiet = false, disabled = false, label, icon }:
  { children: string; onPress: () => void; secondary?: boolean; quiet?: boolean; disabled?: boolean; label?: string; icon?: IconName }) {
  const textColor = quiet ? colors.accent : secondary ? colors.ink : colors.night;
  return (
    <PressFeedback accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
      disabled={disabled} onPress={onPress} hitSlop={quiet ? 8 : 0}
      style={({ pressed }) => [
        styles.button, secondary && styles.secondary, quiet && styles.quiet,
        pressed && !disabled && (secondary ? styles.secondaryPressed : quiet ? styles.quietPressed : styles.primaryPressed),
        disabled && styles.disabled
      ]}>
      {icon ? <Icon name={icon} size={18} color={quiet ? colors.accent : secondary ? colors.ink2 : colors.night} /> : null}
      <Text style={[styles.buttonText, { color: textColor }, quiet && styles.quietText]}>{children}</Text>
    </PressFeedback>
  );
}

export function IconButton({ icon, label, onPress, disabled = false }:
  { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} hitSlop={4} style={({ pressed }) => [styles.iconButton, pressed && styles.quietPressed, disabled && styles.disabled]}>
      <Icon name={icon} size={20} color={colors.ink2} />
    </Pressable>
  );
}

export function CtaButton({ label, onPress, disabled = false, busy = false }:
  { label: string; onPress: () => void; disabled?: boolean; busy?: boolean }) {
  return (
    <PressFeedback accessibilityRole="button" accessibilityState={{ disabled, busy }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.primaryPressed, disabled && !busy && styles.disabled]}>
      {busy ? <ActivityIndicator color={colors.night} size="small" /> : null}
      <Text style={styles.buttonText}>{label}</Text>
    </PressFeedback>
  );
}

export function Choice({ label, selected, disabled, onPress, equalWidth = false }:
  { label: string; selected: boolean; disabled: boolean; onPress: () => void; equalWidth?: boolean }) {
  return (
    <Pressable accessibilityRole="radio" aria-checked={selected} accessibilityState={{ checked: selected, disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.choice, equalWidth && styles.choiceHalf, selected && styles.choiceSelected, pressed && !selected && styles.choicePressed, disabled && styles.disabled]}>
      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text>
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

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Surface style={[styles.card, style]}>{children}</Surface>;
}

export function SectionTitle({ children, note }: { children: string; note?: string }) {
  return (
    <View style={styles.sectionTitle}>
      <Text accessibilityRole="header" style={styles.subtitle}>{children}</Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
    </View>
  );
}

// Libellé de groupe, comme les rubriques de la barre latérale du back-office
export function Fact({ label, children }: { label: string; children: string }) {
  return <View style={styles.fact}><Text style={styles.factLabel}>{label}</Text><Text style={styles.factValue}>{children}</Text></View>;
}

// Statut : point de couleur + libellé, pas de pastille
export function Status({ children, tone = 'neutral' }: { children: string; tone?: Tone }) {
  return (
    <View style={styles.status}>
      <View style={[styles.statusDot, { backgroundColor: toneColor[tone] }]} />
      <Text style={styles.statusText}>{children}</Text>
    </View>
  );
}

// Signature : origine ○ — ● destination
function Route({ origin, destination, heading = false }:
  { origin: string; destination: string; heading?: boolean }) {
  return (
    <View style={styles.route} accessible accessibilityRole={heading ? 'header' : undefined}
      accessibilityLabel={origin + ' vers ' + destination}>
      <View style={styles.routeTrack}>
        <View style={styles.routeStart} />
        <View style={styles.routeRail} />
        <View style={styles.routeEnd} />
      </View>
      <View style={styles.routeStops}>
        <Text style={styles.routeCity}>{origin}</Text>
        <Text style={styles.routeCity}>{destination}</Text>
      </View>
    </View>
  );
}

export function RouteBanner({ trip, label, action, onOpen }:
  { trip: Trip; label?: string; action?: string; onOpen?: () => void }) {
  return (
    <MotionPanel>
      <View style={styles.routeBanner}>
        <Image source={images.backdrop} style={styles.routeTexture} resizeMode="cover" aria-hidden />
        <View style={styles.top}>
          <Text style={styles.routeLabel}>{label ?? 'Trajet #' + trip.id}</Text>
          <Text style={styles.routeStatus}>{tripStates[trip.status]}</Text>
        </View>
        <Route origin={trip.origin} destination={trip.destination} heading />
        <Text style={styles.routeMeta}>{formatDate(trip.plannedDepartureUtc) + ' · ' + trip.vehiclePlate}</Text>
        <Text style={styles.routeMeta}>{decimal.format(trip.distanceKm) + ' km · ' + trip.cargoCategoryLabel}</Text>
        {action && onOpen ? <PressFeedback accessibilityRole="button" onPress={onOpen}
          style={({ pressed }) => [styles.routeAction, pressed && styles.routeActionPressed]}>
          <Text style={styles.routeActionText}>{action}</Text>
          <Icon name="chevron-left" color={colors.night} style={styles.routeArrow} />
        </PressFeedback> : null}
      </View>
    </MotionPanel>
  );
}

// Jauge du risque d’avarie : seuils du modèle à 25 % et 65 %
export function RiskGauge({ probability, level }: { probability: number; level: RiskLevel }) {
  const zones: { level: RiskLevel; flex: number; color: string }[] = [
    { level: 'Faible', flex: 25, color: colors.good },
    { level: 'Modere', flex: 40, color: colors.warn },
    { level: 'Eleve', flex: 35, color: colors.alert }
  ];
  const position = Math.min(100, Math.max(0, probability * 100));
  return (
    <View accessible accessibilityRole="image"
      accessibilityLabel={'Risque d’avarie ' + asPercent.format(probability) + ', niveau ' + risks[level].toLowerCase() + ' (seuils 25 % et 65 %)'}>
      <View style={styles.riskFigure}>
        <Text style={styles.riskValue}>{asPercent.format(probability)}</Text>
        <Text style={styles.riskLabel}>{'risque d’avarie · ' + risks[level]}</Text>
      </View>
      <View style={styles.riskScale}>
        {zones.map((zone, index) => (
          <View key={zone.level} style={[styles.riskZone, { flex: zone.flex, backgroundColor: zone.level === level ? zone.color : colors.zone },
            index === 0 && styles.riskZoneFirst, index === 2 && styles.riskZoneLast]} />
        ))}
        <View style={[styles.riskMarker, { left: `${position}%` }]} />
      </View>
      <View style={styles.riskTicks}>
        <Text style={[styles.tick, { left: 0 }]}>0</Text>
        <Text style={[styles.tick, styles.tickAt, { left: '25%' }]}>25 %</Text>
        <Text style={[styles.tick, styles.tickAt, { left: '65%' }]}>65 %</Text>
        <Text style={[styles.tick, styles.tickEnd]}>100 %</Text>
      </View>
    </View>
  );
}

// Bandeau explicatif : visuel 3D du camion + texte court
export function Guide({ title, steps, image }: { title: string; steps: [string, string][]; image: number }) {
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  return (
    <Surface>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={'Comment ça marche, ' + title}
        onPress={() => { if (!reduced) animateLayout(); setOpen((current) => !current); }}
        style={({ pressed }) => [styles.guideHead, pressed && styles.rowPressed]}>
        <View style={styles.guideMark}><Icon name="book" size={18} color={colors.accent} /></View>
        <View style={styles.grow}>
          <Text style={styles.rowTitle}>Comment ça marche</Text>
          <Text style={styles.note}>{title}</Text>
        </View>
        <Icon name="chevron-down" color={colors.ink3} style={open && styles.flipped} />
      </Pressable>
      {open ? <View style={styles.guideBody}>
        <Image source={image} style={styles.guideImage} resizeMode="contain" accessibilityIgnoresInvertColors />
        {steps.map(([name, text], index) => (
          <View key={name} style={styles.guideStep}>
            <View style={styles.guideNumber}><Text style={styles.guideNumberText}>{index + 1}</Text></View>
            <View style={styles.grow}>
              <Text style={styles.rowTitle}>{name}</Text>
              <Text style={styles.note}>{text}</Text>
            </View>
          </View>
        ))}
      </View> : null}
    </Surface>
  );
}

// Prochaine étape : ce qu’il reste à faire, avec l’action principale
export function NextStep({ title, text, tone, children }: { title: string; text?: string; tone?: 'done' | 'warn'; children?: ReactNode }) {
  return (
    <View style={[styles.nextStep, tone === 'done' && styles.nextDone, tone === 'warn' && styles.nextWarn]}
      accessibilityLabel={tone === 'done' ? 'État' : 'Prochaine étape'}>
      <Text style={[styles.nextLabel, tone === 'done' && { color: colors.ink3 }, tone === 'warn' && { color: '#8f5b00' }]}>
        {tone === 'done' ? 'État' : 'Prochaine étape'}
      </Text>
      <Text style={styles.nextTitle}>{title}</Text>
      {text ? <Text style={styles.nextText}>{text}</Text> : null}
      {children ? <View style={styles.nextActions}>{children}</View> : null}
    </View>
  );
}

// Étape repliable : numéro (ou coche une fois faite), titre, résumé visible même replié
const stepStates = { done: 'terminée', current: 'en cours', todo: 'à venir' };
export function Step({ number, title, summary, state = 'todo', defaultOpen = false, last = false, children }:
  { number: number; title: string; summary: string; state?: keyof typeof stepStates; defaultOpen?: boolean; last?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const reduced = useReducedMotion();
  return (
    <View>
      {!last ? <View style={styles.stepLine} /> : null}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
        accessibilityLabel={title + ', étape ' + number + ' ' + stepStates[state] + ', ' + summary}
        onPress={() => { if (!reduced) animateLayout(); setOpen((current) => !current); }}
        style={({ pressed }) => [styles.stepHead, pressed && styles.rowPressed]}>
        <View style={[styles.stepMarker, state === 'done' && styles.stepDone, state === 'current' && styles.stepCurrent]}>
          {state === 'done' ? <Icon name="check" size={14} color={colors.night} />
            : <Text style={[styles.stepNumber, state === 'current' && { color: colors.accent }]}>{number}</Text>}
        </View>
        <View style={styles.grow}>
          <Text style={styles.rowTitle}>{title}</Text>
          <Text style={styles.stepSummary}>{summary}</Text>
        </View>
        <Icon name="chevron-down" color={colors.ink3} style={open && styles.flipped} />
      </Pressable>
      {open ? <View style={styles.stepBody}>{children}</View> : null}
    </View>
  );
}

export function Avatar({ name, onPress }: { name: string; onPress: () => void }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={'Compte de ' + name} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [styles.avatar, pressed && { opacity: 0.8 }]}>
      <Text style={styles.avatarText}>{initials}</Text>
    </Pressable>
  );
}

export function TopBar({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <Surface style={styles.topBar}>
      <View style={styles.topBarSide}>{left}</View>
      <View style={styles.topBarRight}>{right}</View>
    </Surface>
  );
}

export type QuickAction = { key: string; group: string; icon: IconName; label: string; meta?: string; keywords?: string; run: () => void };

// Actions rapides : recherche dans les trajets et actions du contexte, regroupées
export function QuickActions({ visible, onClose, actions }: { visible: boolean; onClose: () => void; actions: QuickAction[] }) {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (visible) {
      setQuery('');
      setIndex(0);
    }
  }, [visible]);
  const results = useMemo(() => {
    const key = searchKey(query.trim().replace(/^#/, ''));
    return actions.filter((action) => !key || searchKey(action.label + ' ' + (action.meta ?? '') + ' ' + (action.keywords ?? '')).includes(key));
  }, [actions, query]);
  const groups = results.reduce<[string, QuickAction[]][]>((list, action) => {
    const group = list.find(([name]) => name === action.group);
    if (group) group[1].push(action);
    else list.push([action.group, [action]]);
    return list;
  }, []);
  const ordered = groups.flatMap(([, items]) => items);
  const highlighted = Math.min(index, ordered.length - 1);

  function run(action?: QuickAction) {
    if (!action) return;
    onClose();
    action.run();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Fermer les actions rapides" />
      <View style={styles.paletteWrap} pointerEvents="box-none">
        <BlurView intensity={100} tint="light" style={[styles.surface, styles.palette]}>
          <View style={styles.paletteField}>
            <Icon name="search" size={18} color={colors.ink3} />
            <TextInput value={query} onChangeText={(text) => { setQuery(text); setIndex(0); }} autoFocus
              placeholder="Trajet, ville ou action…" placeholderTextColor={colors.ink3} style={styles.paletteInput}
              accessibilityLabel="Rechercher un trajet ou une action" autoCorrect={false} autoCapitalize="none"
              returnKeyType="go" onSubmitEditing={() => run(ordered[highlighted])}
              onKeyPress={({ nativeEvent }) => {
                if (nativeEvent.key === 'ArrowDown') setIndex((highlighted + 1) % Math.max(1, ordered.length));
                if (nativeEvent.key === 'ArrowUp') setIndex((highlighted - 1 + ordered.length) % Math.max(1, ordered.length));
                if (nativeEvent.key === 'Escape') onClose();
              }} />
            <IconButton icon="x" label="Fermer" onPress={onClose} />
          </View>
          <ScrollView style={styles.paletteList} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 8 }}>
            {!ordered.length ? <Text style={styles.paletteEmpty}>{'Aucun résultat pour « ' + query.trim() + ' »'}</Text> : null}
            {groups.map(([name, items]) => (
              <View key={name}>
                <Text style={styles.paletteHeading}>{name}</Text>
                {items.map((action) => {
                  const selected = ordered.indexOf(action) === highlighted;
                  return (
                    <Pressable key={action.key} accessibilityRole="button" onPress={() => run(action)}
                      onHoverIn={() => setIndex(ordered.indexOf(action))}
                      style={({ pressed }) => [styles.paletteOption, (selected || pressed) && styles.paletteSelected]}>
                      <Icon name={action.icon} size={18} color={selected ? colors.accent : colors.ink3} />
                      <Text style={styles.paletteLabel} numberOfLines={1}>{action.label}</Text>
                      {action.meta ? <Text style={styles.paletteMeta} numberOfLines={1}>{action.meta}</Text> : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </ScrollView>
        </BlurView>
      </View>
    </Modal>
  );
}

export const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'transparent' },
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32, gap: 16 },
  grow: { flex: 1, minWidth: 0 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  heading: { color: colors.ink, fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.6, flexShrink: 1 },
  lead: { color: colors.ink2, fontSize: 15, lineHeight: 22 },
  subtitle: { color: colors.ink, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  text: { color: colors.ink, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.ink3, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  note: { color: colors.ink3, fontSize: 13, lineHeight: 19 },
  meta: { color: colors.ink3, fontSize: 13, fontVariant: ['tabular-nums'] },
  message: { color: colors.ink2, backgroundColor: 'rgba(255, 255, 255, 0.7)', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, lineHeight: 20, fontSize: 14, overflow: 'hidden' },
  error: { color: colors.alertText, backgroundColor: colors.alertSoft },
  surface: { backgroundColor: colors.paper, borderColor: colors.line, borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  card: { padding: 16, gap: 12 },
  rowPressed: { backgroundColor: 'rgba(255, 255, 255, 0.6)' },
  sectionTitle: { gap: 4 },
  fact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  factLabel: { color: colors.ink3, fontSize: 14, lineHeight: 20 },
  factValue: { color: colors.ink, fontWeight: '500', textAlign: 'right', flexShrink: 1, fontSize: 14, lineHeight: 20, fontVariant: ['tabular-nums'] },
  fields: { gap: 8 },
  label: { color: colors.ink2, fontSize: 13, fontWeight: '500' },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 44, minWidth: 88, flexGrow: 1, borderColor: colors.lineStrong, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255, 255, 255, 0.8)' },
  choiceHalf: { flexBasis: '46%', flexGrow: 1 },
  choiceSelected: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  choicePressed: { backgroundColor: colors.raised },
  choiceText: { color: colors.ink, fontWeight: '500', textAlign: 'center', fontSize: 14 },
  choiceTextSelected: { color: colors.accent },
  input: { color: colors.ink, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: 12, backgroundColor: 'rgba(255, 255, 255, 0.85)', paddingHorizontal: 14, paddingVertical: 12, minHeight: 48, fontSize: 16 },
  button: { flexDirection: 'row', gap: 8, minHeight: 48, backgroundColor: colors.mint, borderColor: colors.mint, borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  primaryPressed: { backgroundColor: colors.mintPressed, borderColor: colors.mintPressed },
  secondary: { backgroundColor: 'rgba(255, 255, 255, 0.8)', borderColor: colors.lineStrong },
  secondaryPressed: { backgroundColor: colors.raised },
  quiet: { minHeight: 36, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: 'transparent', borderColor: 'transparent' },
  quietPressed: { backgroundColor: 'rgba(11, 22, 64, 0.05)' },
  buttonText: { color: colors.night, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  quietText: { fontWeight: '500' },
  iconButton: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  onAccent: { color: '#fff' },
  disabled: { opacity: 0.55 },
  loading: { padding: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 32, height: 32 },
  brandName: { fontSize: 17, fontWeight: '600', letterSpacing: -0.2, color: colors.ink },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { color: colors.ink2, fontSize: 13, fontWeight: '500' },
  routeBanner: { gap: 8, padding: 20, backgroundColor: colors.night, overflow: 'hidden', borderRadius: 16 },
  routeTexture: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0.08 },
  routeLabel: { color: colors.nightMuted, fontSize: 14, fontWeight: '600' },
  routeStatus: { color: colors.mint, fontSize: 13, fontWeight: '600' },
  routeMeta: { color: colors.nightMuted, fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
  routeAction: { minHeight: 48, marginTop: 8, paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderRadius: 10, backgroundColor: colors.mint },
  routeActionPressed: { backgroundColor: colors.mintPressed },
  routeActionText: { color: colors.night, fontSize: 15, fontWeight: '700', flexShrink: 1 },
  routeArrow: { transform: [{ rotate: '180deg' }] },
  route: { flexDirection: 'row', alignSelf: 'stretch', gap: 12, marginVertical: 8 },
  routeTrack: { width: 10, alignItems: 'center', paddingVertical: 10 },
  routeStart: { width: 10, height: 10, borderWidth: 2, borderColor: colors.mint, borderRadius: 5 },
  routeRail: { width: 1, flexGrow: 1, minHeight: 16, backgroundColor: colors.mint },
  routeEnd: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.mint },
  routeStops: { flex: 1, gap: 8 },
  routeCity: { color: colors.nightInk, fontSize: 25, fontWeight: '700', lineHeight: 31, letterSpacing: -0.3 },
  riskFigure: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 },
  riskValue: { color: colors.ink, fontSize: 30, lineHeight: 34, fontWeight: '600', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  riskLabel: { color: colors.ink2, fontSize: 13 },
  riskScale: { flexDirection: 'row', gap: 2, marginTop: 14, position: 'relative' },
  riskZone: { height: 8 },
  riskZoneFirst: { borderTopLeftRadius: 4, borderBottomLeftRadius: 4 },
  riskZoneLast: { borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  riskMarker: { position: 'absolute', top: -4, width: 3, height: 16, marginLeft: -1.5, borderRadius: 2, backgroundColor: colors.ink },
  riskTicks: { height: 16, marginTop: 6, position: 'relative' },
  tick: { position: 'absolute', top: 0, color: colors.ink3, fontSize: 11, fontVariant: ['tabular-nums'] },
  tickAt: { transform: [{ translateX: -12 }] },
  tickEnd: { right: 0 },
  rowTitle: { color: colors.ink, fontSize: 15, lineHeight: 20, fontWeight: '500' },
  flipped: { transform: [{ rotate: '180deg' }] },
  guideHead: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 16, paddingVertical: 12 },
  guideMark: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  guideBody: { paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  guideImage: { width: '100%', height: 140 },
  guideStep: { flexDirection: 'row', gap: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  guideNumber: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  guideNumberText: { color: colors.accent, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  nextStep: { gap: 2, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(8, 115, 80, 0.16)', backgroundColor: colors.accentWash },
  nextDone: { borderColor: colors.line, backgroundColor: 'rgba(255, 255, 255, 0.6)' },
  nextWarn: { borderColor: 'rgba(217, 138, 0, 0.24)', backgroundColor: 'rgba(253, 244, 228, 0.9)' },
  nextLabel: { color: colors.accent, fontSize: 12, fontWeight: '500' },
  nextTitle: { color: colors.ink, fontSize: 17, lineHeight: 24, fontWeight: '600', letterSpacing: -0.2 },
  nextText: { color: colors.ink2, fontSize: 14, lineHeight: 20, marginTop: 2 },
  nextActions: { gap: 8, marginTop: 12 },
  steps: { padding: 8, gap: 2 },
  stepLine: { position: 'absolute', left: 19.5, top: 44, bottom: -14, width: 1, backgroundColor: colors.lineStrong },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, padding: 8, borderRadius: 12 },
  stepMarker: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  stepDone: { backgroundColor: colors.mint, borderColor: colors.mint },
  stepCurrent: { borderColor: colors.accent, boxShadow: '0 0 0 3px rgba(8, 115, 80, 0.14)' },
  stepNumber: { color: colors.ink3, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  stepSummary: { color: colors.ink3, fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
  stepBody: { paddingLeft: 44, paddingRight: 8, paddingBottom: 16, gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.accent, fontSize: 12, fontWeight: '600' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 56, paddingVertical: 8, paddingLeft: 12, paddingRight: 8, borderRadius: 16 },
  topBarSide: { flexShrink: 1 },
  topBarRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(11, 22, 64, 0.48)' },
  paletteWrap: { flex: 1, paddingHorizontal: 12, paddingTop: 72, alignItems: 'center' },
  palette: { width: '100%', maxWidth: 560, maxHeight: '75%', borderRadius: 20 },
  paletteField: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 16, paddingRight: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  paletteInput: { flex: 1, minHeight: 56, color: colors.ink, fontSize: 16 },
  paletteList: { flexGrow: 0 },
  paletteHeading: { color: colors.ink3, fontSize: 12, fontWeight: '500', paddingHorizontal: 10, paddingTop: 8, paddingBottom: 4 },
  paletteOption: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 10, borderRadius: 10 },
  paletteSelected: { backgroundColor: colors.accentWash },
  paletteLabel: { flexShrink: 1, color: colors.ink, fontSize: 15, fontWeight: '500' },
  paletteMeta: { marginLeft: 'auto', paddingLeft: 12, color: colors.ink3, fontSize: 12, fontVariant: ['tabular-nums'], flexShrink: 0 },
  paletteEmpty: { color: colors.ink3, textAlign: 'center', paddingVertical: 24 },
  separator: { height: 1, backgroundColor: colors.line }
});
