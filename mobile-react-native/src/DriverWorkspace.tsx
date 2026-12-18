import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { errorMessage, type DriverApi, type Trip } from './api';
import { TripScreen } from './TripScreen';
import { Brand, Button, Loading, Message, Route, Status, formatDate, styles, tripStates } from './ui';

export function DriverWorkspace({ api, name, logout }: { api: DriverApi; name: string; logout: () => void }) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selected, setSelected] = useState<Trip | null>(null);
  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState('');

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

  if (selected) {
    return <TripScreen key={selected.id} api={api} initialTrip={selected}
      onTripChanged={onTripChanged} back={() => setSelected(null)} />;
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      <View style={styles.masthead}>
        <View style={styles.top}>
          <Brand />
          <Button secondary onPress={logout}>Se déconnecter</Button>
        </View>
        <Text accessibilityRole="header" style={[styles.heading, styles.mastheadTitle]}>Mes trajets</Text>
        <Text style={styles.onNavyMuted}>{name}</Text>
      </View>
      <View style={styles.top}>
        <Text style={styles.muted}>{trips.length === 1 ? '1 trajet affecté' : trips.length + ' trajets affectés'}</Text>
        <Button quiet disabled={refreshing} onPress={refresh}>Actualiser les trajets</Button>
      </View>
      <Message error>{error}</Message>
      {refreshing && !trips.length ? <Loading /> : null}
      {!refreshing && !error && !trips.length ? <Text style={styles.text}>Aucun trajet ne vous est affecté.</Text> : null}
      {trips.map((trip) => (
        <Pressable key={trip.id} style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
          accessibilityRole="button" accessibilityLabel={trip.origin + ' → ' + trip.destination + ', trajet ' + trip.id}
          onPress={() => setSelected(trip)}>
          <View style={styles.top}>
            <Text style={styles.meta}>{'Trajet #' + trip.id}</Text>
            <Status complete={trip.status === 'Delivered'}>{tripStates[trip.status]}</Status>
          </View>
          <Route origin={trip.origin} destination={trip.destination} />
          <View style={styles.separator} />
          <Text style={styles.muted}>{formatDate(trip.plannedDepartureUtc) + ' · ' + trip.vehiclePlate}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
