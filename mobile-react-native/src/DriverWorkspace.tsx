import { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { errorMessage, type DriverApi, type Trip } from './api';
import { TripScreen } from './TripScreen';
import {
  Avatar, Brand, Button, Glass, GroupLabel, Guide, Icon, IconButton, Loading, Message, QuickActions, Route, SearchPill, Status, TopBar,
  colors, formatDate, images, styles, tripStates, tripTone, type QuickAction
} from './ui';

const guideSteps: [string, string][] = [
  ['Démarrer', 'Ouvrez le trajet et confirmez le départ quand le camion quitte le quai'],
  ['Livrer', 'À l’arrivée, confirmez la livraison de la cargaison'],
  ['Déclarer', 'En cas d’avarie ou d’incident, décrivez ce qui s’est passé ; l’agent d’assurance vous répond dans la fiche du trajet']
];

// Action attendue du chauffeur pour un trajet, affichée sur sa carte
const nextAction = (trip: Trip) =>
  trip.status === 'Planned' ? 'Démarrer le trajet' : trip.status === 'InTransit' ? 'Confirmer la livraison' : null;

export function DriverWorkspace({ api, name, logout }: { api: DriverApi; name: string; logout: () => void }) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selected, setSelected] = useState<Trip | null>(null);
  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState('');
  const [palette, setPalette] = useState(false);
  const [account, setAccount] = useState(false);
  const [finishedOpen, setFinishedOpen] = useState(false);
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

  // Ctrl K / ⌘ K ouvre les actions rapides dans la version web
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

  const actions: QuickAction[] = [
    ...context,
    ...(selected ? [{ key: 'back', group: 'Actions', icon: 'truck' as const, label: 'Mes trajets', run: () => setSelected(null) }] : []),
    { key: 'refresh', group: 'Actions', icon: 'refresh', label: 'Actualiser les trajets', run: () => { setSelected(null); void refresh(); } },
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
      <Pressable style={styles.scrim} onPress={() => setAccount(false)} accessibilityLabel="Fermer le menu du compte" />
      <View style={{ position: 'absolute', top: 76, right: 12, width: 240 }}>
        <Glass strong style={{ padding: 8, gap: 4, borderRadius: 16 }}>
          <View style={{ padding: 8, gap: 2 }}>
            <Text style={styles.rowTitle}>{name}</Text>
            <Text style={styles.note}>Chauffeur</Text>
          </View>
          <View style={styles.separator} />
          <Button quiet icon="logout" onPress={() => { setAccount(false); logout(); }}>Se déconnecter</Button>
        </Glass>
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

  const inTransit = trips.filter((trip) => trip.status === 'InTransit');
  const planned = trips.filter((trip) => trip.status === 'Planned');
  const finished = trips.filter((trip) => trip.status === 'Delivered' || trip.status === 'Cancelled');

  const card = (trip: Trip) => {
    const next = nextAction(trip);
    return (
      <Pressable key={trip.id} accessibilityRole="button" accessibilityHint="Ouvre la fiche du trajet"
        accessibilityLabel={trip.origin + ' vers ' + trip.destination + ', trajet ' + trip.id + ', ' + tripStates[trip.status] + (next ? ', prochaine étape : ' + next : '')}
        onPress={() => setSelected(trip)}>
        {({ pressed }) => (
          <Glass style={[styles.card, pressed && styles.cardPressed]}>
            <View style={styles.top}>
              <Text style={styles.meta}>{'Trajet #' + trip.id + ' · ' + trip.vehiclePlate}</Text>
              <Status tone={tripTone(trip.status)}>{tripStates[trip.status]}</Status>
            </View>
            <Route origin={trip.origin} destination={trip.destination} />
            <View style={styles.separator} />
            <View style={styles.top}>
              <Text style={styles.muted}>{formatDate(trip.plannedDepartureUtc)}</Text>
              {next ? <View style={[styles.status, { gap: 6 }]}>
                <Icon name="send" size={14} color={colors.accent} />
                <Text style={[styles.statusText, { color: colors.accent }]}>{next}</Text>
              </View> : <Text style={styles.meta}>{trip.cargoCategoryLabel}</Text>}
            </View>
          </Glass>
        )}
      </Pressable>
    );
  };

  return (
    <>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} stickyHeaderIndices={[0]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}>
        <TopBar left={<Brand />} right={<>
          <SearchPill onPress={() => setPalette(true)} />
          <Avatar name={name} onPress={() => setAccount(true)} />
        </>} />
        <View style={[styles.top, { marginTop: 12, alignItems: 'flex-end' }]}>
          <View style={{ gap: 4, flexShrink: 1 }}>
            <Text accessibilityRole="header" style={styles.heading}>Mes trajets</Text>
            <Text style={styles.muted}>{name + ' · ' + (trips.length === 1 ? '1 trajet affecté' : trips.length + ' trajets affectés')}</Text>
          </View>
          <IconButton icon="refresh" label="Actualiser les trajets" disabled={refreshing} onPress={refresh} />
        </View>
        <Guide title="Démarrer, livrer, déclarer" steps={guideSteps} image={images.truck} />
        <Message error>{error}</Message>
        {refreshing && !trips.length ? <Loading /> : null}
        {!refreshing && !error && !trips.length ? <Text style={styles.muted}>Aucun trajet ne vous est affecté</Text> : null}
        {inTransit.length ? <GroupLabel count={inTransit.length}>En cours</GroupLabel> : null}
        {inTransit.map(card)}
        {planned.length ? <GroupLabel count={planned.length}>À démarrer</GroupLabel> : null}
        {planned.map(card)}
        {finished.length ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: finishedOpen }}
          accessibilityLabel={'Trajets terminés, ' + finished.length} onPress={() => setFinishedOpen(!finishedOpen)}
          style={({ pressed }) => [styles.top, { minHeight: 44, borderRadius: 10, paddingRight: 8 }, pressed && styles.rowPressed]}>
          <GroupLabel count={finished.length}>Terminés</GroupLabel>
          <Icon name="chevron-down" style={[{ marginTop: 8 }, finishedOpen && styles.flipped]} />
        </Pressable> : null}
        {finishedOpen ? finished.map(card) : null}
      </ScrollView>
      {overlays}
    </>
  );
}
