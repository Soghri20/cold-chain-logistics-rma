import { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { errorMessage, type DriverApi, type Trip } from './api';
import { MotionPanel } from './motion';
import { TripScreen } from './TripScreen';
import {
  Avatar, Brand, Guide, Icon, IconButton, Loading, Message, QuickActions, RouteBanner, Status, TopBar,
  colors, formatDate, images, styles, tripStates, tripTone, type IconName, type QuickAction
} from './ui';

const guideSteps: [string, string][] = [
  ['Démarrer', 'Confirmez le départ quand le camion quitte le quai.'],
  ['Livrer', 'Confirmez la remise de la cargaison à l’arrivée.'],
  ['Déclarer', 'Décrivez l’avarie dans la fiche du trajet. La conclusion de l’agent d’assurance y apparaîtra.']
];

type Queue = 'active' | 'history';

export function DriverWorkspace({ api, name, logout }: { api: DriverApi; name: string; logout: () => void }) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selected, setSelected] = useState<Trip | null>(null);
  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState('');
  const [palette, setPalette] = useState(false);
  const [account, setAccount] = useState(false);
  const [queue, setQueue] = useState<Queue>('active');
  const [context, setContext] = useState<QuickAction[]>([]);

  useEffect(() => {
    let active = true;
    api.trips().then((items) => {
      if (active) setTrips(items);
    }).catch((failure) => {
      if (active) setError(errorMessage(failure));
    }).finally(() => {
      if (active) setRefreshing(false);
    });
    return () => { active = false; };
  }, [api]);

  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPalette((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function refresh() {
    if (refreshing) return;
    setError('');
    setRefreshing(true);
    try {
      setTrips(await api.trips());
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setRefreshing(false);
    }
  }

  function onTripChanged(updated: Trip) {
    setTrips((current) => current.map((trip) => trip.id === updated.id ? updated : trip));
    setSelected((current) => current?.id === updated.id ? updated : current);
  }

  function showQueue(next: Queue) {
    setAccount(false);
    setSelected(null);
    setQueue(next);
  }

  const byDeparture = (a: Trip, b: Trip) => Date.parse(a.plannedDepartureUtc) - Date.parse(b.plannedDepartureUtc);
  const inTransit = trips.filter((trip) => trip.status === 'InTransit').sort(byDeparture);
  const planned = trips.filter((trip) => trip.status === 'Planned').sort(byDeparture);
  const history = trips.filter((trip) => trip.status === 'Delivered' || trip.status === 'Cancelled').sort((a, b) => byDeparture(b, a));
  const featured = inTransit[0] ?? planned[0];
  const featuredLabel = featured?.status === 'InTransit' ? 'Tournée en cours'
    : featured && Date.parse(featured.plannedDepartureUtc) < Date.now() ? 'Départ en attente' : 'Prochain départ';
  const remaining = [...inTransit, ...planned].filter((trip) => trip.id !== featured?.id);
  const displayed = queue === 'active' ? remaining : history;

  const actions: QuickAction[] = [
    ...context,
    { key: 'active', group: 'Navigation', icon: 'truck', label: 'Mes tournées', run: () => showQueue('active') },
    { key: 'history', group: 'Navigation', icon: 'book', label: 'Historique des trajets', run: () => showQueue('history') },
    { key: 'refresh', group: 'Actions', icon: 'refresh', label: 'Actualiser les trajets', run: () => { void refresh(); } },
    ...trips.map((trip) => ({
      key: 'trip-' + trip.id, group: 'Trajets', icon: 'truck' as const, label: trip.origin + ' → ' + trip.destination,
      meta: '#' + trip.id + ' · ' + tripStates[trip.status], keywords: trip.vehiclePlate + ' ' + trip.cargoCategoryLabel + ' ' + trip.id,
      run: () => setSelected(trip)
    })),
    { key: 'logout', group: 'Compte', icon: 'logout', label: 'Se déconnecter', run: logout }
  ];

  const overlays = <>
    <QuickActions visible={palette} onClose={() => setPalette(false)} actions={actions} />
    <Modal visible={account} transparent animationType="fade" onRequestClose={() => setAccount(false)}>
      <View style={local.modal}>
        <Pressable style={styles.scrim} onPress={() => setAccount(false)} accessibilityLabel="Fermer le menu du compte" />
        <SafeAreaView edges={['bottom']} style={local.sheet} accessibilityViewIsModal>
          <View style={local.sheetHeader}>
            <View style={styles.grow}>
              <Text accessibilityRole="header" style={styles.subtitle}>{name}</Text>
              <Text style={styles.muted}>Compte chauffeur</Text>
            </View>
            <IconButton icon="x" label="Fermer" onPress={() => setAccount(false)} />
          </View>
          <MenuRow icon="truck" label="Mes tournées" onPress={() => showQueue('active')} />
          <MenuRow icon="book" label="Historique des trajets" onPress={() => showQueue('history')} />
          <MenuRow icon="logout" label="Se déconnecter" onPress={logout} />
        </SafeAreaView>
      </View>
    </Modal>
  </>;

  if (selected) {
    return <>
      <TripScreen key={selected.id} api={api} initialTrip={selected} onTripChanged={onTripChanged}
        back={() => setSelected(null)} openPalette={() => setPalette(true)} setContext={setContext} />
      {overlays}
    </>;
  }

  return <>
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} stickyHeaderIndices={[0]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}>
      <TopBar left={<Brand />} right={<>
        <IconButton icon="search" label="Rechercher un trajet" onPress={() => setPalette(true)} />
        <Avatar name={name} onPress={() => setAccount(true)} />
      </>} />

      <View style={local.headingRow}>
        <Text accessibilityRole="header" style={styles.heading}>Mes tournées</Text>
        <IconButton icon="refresh" label="Actualiser les trajets" disabled={refreshing} onPress={refresh} />
      </View>

      <View accessibilityRole="tablist" accessibilityLabel="Liste des trajets" style={local.tabs}>
        <QueueTab label="En service" count={inTransit.length + planned.length} selected={queue === 'active'} onPress={() => setQueue('active')} />
        <QueueTab label="Historique" count={history.length} selected={queue === 'history'} onPress={() => setQueue('history')} />
      </View>

      <Message error>{error}</Message>
      {refreshing && !trips.length ? <Loading /> : null}

      <MotionPanel key={queue} direction={queue === 'history' ? 'forward' : 'back'}>
        <View style={local.queueContent}>
          {queue === 'active' && featured ? <RouteBanner trip={featured}
            label={featuredLabel}
            action={featured.status === 'InTransit' ? 'Reprendre le trajet' : 'Ouvrir la fiche de départ'}
            onOpen={() => setSelected(featured)} /> : null}

          {displayed.length ? <View style={local.list}>
            {queue === 'active' ? <Text accessibilityRole="header" style={local.listHeading}>Autres trajets</Text> : null}
            {displayed.map((trip) => <Pressable key={trip.id} accessibilityRole="button"
              accessibilityLabel={trip.origin + ' vers ' + trip.destination + ', trajet ' + trip.id + ', ' + tripStates[trip.status]}
              onPress={() => setSelected(trip)} style={({ pressed }) => [local.tripRow, pressed && local.pressed]}>
              <View style={local.tripIcon}><Icon name="truck" color={colors.accent} /></View>
              <View style={[styles.grow, local.tripBody]}>
                <Text style={styles.rowTitle}>{trip.origin + ' → ' + trip.destination}</Text>
                <Text style={styles.note}>{formatDate(trip.plannedDepartureUtc) + ' · ' + trip.vehiclePlate}</Text>
                <View style={local.rowMeta}>
                    <Status tone={tripTone(trip.status)}>{tripStates[trip.status]}</Status>
                    <Text style={styles.meta}>{'#' + trip.id}</Text>
                  </View>
              </View>
              <Icon name="chevron-left" size={16} style={local.arrow} />
            </Pressable>)}
          </View> : null}

          {!refreshing && !error && (queue === 'active' ? !featured : !history.length) ? (
            <Text style={local.empty}>{queue === 'active' ? 'Aucun trajet en service.' : 'Aucun trajet terminé ou annulé.'}</Text>
          ) : null}
          {queue === 'active' ? <Guide title="Aide chauffeur" steps={guideSteps} image={images.cab} /> : null}
        </View>
      </MotionPanel>
    </ScrollView>
    {overlays}
  </>;
}

function QueueTab({ label, count, selected, onPress }: { label: string; count: number; selected: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={label + ', ' + count + ' trajets'}
    onPress={onPress} style={({ pressed }) => [local.tab, selected && local.tabSelected, pressed && !selected && local.pressed]}>
    <Text style={[local.tabLabel, selected && local.tabLabelSelected]}>{label}</Text>
    <Text style={[local.tabCount, selected && local.tabLabelSelected]}>{count}</Text>
  </Pressable>;
}

function MenuRow({ label, icon, onPress }: { label: string; icon: IconName; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [local.menuRow, pressed && local.pressed]}>
    <Icon name={icon} />
    <Text style={[styles.rowTitle, styles.grow]}>{label}</Text>
    <Icon name="chevron-left" size={16} style={local.arrow} />
  </Pressable>;
}

const local = StyleSheet.create({
  queueContent: { gap: 16 },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  tabs: { flexDirection: 'row', gap: 4, backgroundColor: colors.raised, padding: 4, borderRadius: 12 },
  tab: { flex: 1, flexWrap: 'wrap', minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 8, padding: 8 },
  tabSelected: { backgroundColor: colors.paper },
  tabLabel: { color: colors.ink2, fontSize: 14, fontWeight: '600' },
  tabLabelSelected: { color: colors.accent },
  tabCount: { color: colors.ink3, fontSize: 12, fontVariant: ['tabular-nums'] },
  list: { backgroundColor: colors.paper, borderRadius: 16, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  listHeading: { paddingHorizontal: 16, paddingTop: 12, color: colors.ink2, fontSize: 13, fontWeight: '600' },
  tripRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  tripBody: { gap: 4 },
  rowMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  tripIcon: { width: 40, height: 40, borderRadius: 8, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  arrow: { transform: [{ rotate: '180deg' }] },
  pressed: { backgroundColor: colors.accentSoft },
  empty: { color: colors.ink2, backgroundColor: colors.paper, borderRadius: 12, padding: 16 },
  modal: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 600, backgroundColor: colors.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 12 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 8, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }
});
