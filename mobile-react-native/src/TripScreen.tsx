import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, ScrollView, Text, View } from 'react-native';
import { errorMessage, outcomeUnknown, type DamageDraft, type DamageReport, type DriverApi, type Trip } from './api';
import { DamageForm } from './DamageForm';
import { Button, Card, Fact, Message, Route, Status, asPercent, claimStates, coverageStates, formatDate, risks, styles, tripStates } from './ui';

type Props = { api: DriverApi; initialTrip: Trip; onTripChanged: (trip: Trip) => void; back: () => void };

export function TripScreen({ api, initialTrip, onTripChanged, back }: Props) {
  const [trip, setTrip] = useState(initialTrip);
  const [reports, setReports] = useState<DamageReport[]>([]);
  const [reportForm, setReportForm] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<{ draft: DamageDraft; knownIds: number[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const [transitionUnconfirmed, setTransitionUnconfirmed] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const requestBusy = useRef(false);
  const tripId = initialTrip.id;

  useEffect(() => {
    let current = true;
    Promise.all([api.trip(tripId), api.reports(tripId)]).then(([fresh, history]) => {
      if (current) {
        setTrip(fresh);
        setReports(history);
      }
    }).catch((error) => {
      if (current) setFailure(errorMessage(error));
    }).finally(() => {
      if (current) setChecking(false);
    });
    return () => { current = false; };
  }, [api, tripId]);

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!requestBusy.current) {
        if (reportForm) setReportForm(false);
        else back();
      }
      return true;
    });
    return () => subscription.remove();
  }, [back, reportForm]);

  async function run(action: () => Promise<void>) {
    if (requestBusy.current) return;
    requestBusy.current = true;
    setBusy(true);
    setFailure('');
    setNotice('');
    try {
      await action();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setBusy(false);
      requestBusy.current = false;
    }
  }

  function useFresh(trip: Trip, history?: DamageReport[]) {
    setTrip(trip);
    setTransitionUnconfirmed(false);
    onTripChanged(trip);
    if (history) setReports(history);
  }

  async function transition(action: 'start' | 'deliver') {
    await run(async () => {
      try {
        useFresh(await api.transition(tripId, action));
        setNotice(action === 'start' ? 'Départ enregistré.' : 'Livraison confirmée.');
      } catch (failure) {
        if (outcomeUnknown(failure)) {
          const current = await api.trip(tripId).catch(() => null);
          if (current) {
            useFresh(current);
            setNotice('Le statut affiché a été vérifié sur le serveur.');
            return;
          }
          setTransitionUnconfirmed(true);
          throw new Error('Résultat de l’action inconnu. Actualisez le trajet avant de réessayer.');
        }
        throw failure;
      }
    });
  }

  async function submit(draft: DamageDraft) {
    await run(async () => {
      const knownIds = (await api.reports(tripId)).map(({ id }) => id);
      try {
        const report = await api.report(draft);
        setReports((current) => [report, ...current.filter(({ id }) => id !== report.id)]);
        setReportForm(false);
        setNotice('Déclaration n° ' + report.id + ' transmise.');
      } catch (failure) {
        if (outcomeUnknown(failure)) {
          setPendingDraft({ draft, knownIds });
          throw new Error('Envoi incertain. Vérifiez d’abord si la déclaration a été reçue.');
        }
        throw failure;
      }
    });
  }

  async function checkReports() {
    if (!pendingDraft) return;
    await run(async () => {
      const history = await api.reports(tripId);
      setReports(history);
      const { draft, knownIds } = pendingDraft;
      const match = history.find((report) => !knownIds.includes(report.id)
        && report.description === draft.description && report.hasDamage === draft.hasDamage
        && report.severity === draft.severity && report.estimatedLossMad === draft.estimatedLossMad);
      setPendingDraft(null);
      if (match) {
        setReportForm(false);
        setNotice('Déclaration n° ' + match.id + ' transmise.');
      } else {
        setFailure('Aucune nouvelle déclaration trouvée. Vous pouvez vérifier à nouveau en ouvrant l’historique avant un nouvel envoi.');
      }
    });
  }

  if (reportForm) {
    return <DamageForm tripId={tripId} busy={busy} blocked={pendingDraft !== null} failure={failure}
      submit={submit} checkReports={checkReports} cancel={() => {
        setReportForm(false);
        setFailure(pendingDraft ? 'Envoi incertain. Vérifiez l’historique depuis la déclaration.' : '');
      }} />;
  }

  const canReport = trip.status === 'InTransit' || trip.status === 'Delivered';
  const disabled = busy || checking;
  return (
    <View style={styles.screen}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <Button quiet disabled={busy} onPress={back}>Mes trajets</Button>
          <Button quiet disabled={disabled} onPress={() => run(async () => {
            const [fresh, history] = await Promise.all([api.trip(tripId), api.reports(tripId)]);
            useFresh(fresh, history);
          })}>Actualiser le trajet</Button>
        </View>
        <View style={styles.masthead}>
          <View style={styles.top}>
            <Text style={styles.onNavyMuted}>{'Trajet #' + tripId}</Text>
            <Status complete={trip.status === 'Delivered'}>{tripStates[trip.status]}</Status>
          </View>
          <Route origin={trip.origin} destination={trip.destination} onDark heading />
          <Text style={styles.onNavyMuted}>{trip.distanceKm + ' km · ' + trip.estimatedDurationHours + ' h'}</Text>
        </View>
        <Message error>{failure}</Message>
        <Message>{notice}</Message>
        <Card>
          <Text accessibilityRole="header" style={styles.subtitle}>Transport</Text>
          <Fact label="Départ prévu">{formatDate(trip.plannedDepartureUtc)}</Fact>
          {trip.actualDepartureUtc ? <Fact label="Départ réel">{formatDate(trip.actualDepartureUtc)}</Fact> : null}
          {trip.arrivedAtUtc ? <Fact label="Livraison">{formatDate(trip.arrivedAtUtc)}</Fact> : null}
          <Fact label="Véhicule">{trip.vehiclePlate}</Fact>
          <Fact label="Cargaison">{trip.cargoCategoryLabel}</Fact>
        </Card>
        <Card>
          <Text accessibilityRole="header" style={styles.subtitle}>Assurance</Text>
          <Fact label="Risque d’avarie">{trip.latestRiskLevel && trip.latestSpoilageProbability != null
            ? risks[trip.latestRiskLevel] + ' · ' + asPercent.format(trip.latestSpoilageProbability)
            : 'À évaluer'}</Fact>
          <Fact label="Police de démo">{trip.policyNumber && trip.policyStatus
            ? trip.policyNumber + ' · ' + coverageStates[trip.policyStatus] : 'Aucune'}</Fact>
        </Card>
        <Text accessibilityRole="header" style={styles.subtitle}>Déclarations du trajet</Text>
        {!reports.length && !checking ? <Text style={styles.muted}>Aucune déclaration enregistrée.</Text> : null}
        {reports.map((report) => <Card key={report.id}>
          <View style={styles.top}>
            <Text style={styles.meta}>{'Dossier #' + report.id}</Text>
            <Status complete={report.status === 'Closed'}>{claimStates[report.status]}</Status>
          </View>
          <Text style={styles.muted}>{formatDate(report.reportedAtUtc)}</Text>
          <Text style={styles.text}>{report.description}</Text>
          {report.reviewNotes ? <Text style={styles.text}>{'Conclusion de l’agent · ' + report.reviewNotes}</Text> : null}
        </Card>)}
      </ScrollView>
      {trip.status === 'Planned' || canReport ? <View style={styles.footerBar}>
        <View style={styles.footerContent}>
          {trip.status === 'Planned' ? <Button disabled={disabled || transitionUnconfirmed}
            onPress={() => transition('start')}>Démarrer le trajet</Button> : null}
          {trip.status === 'InTransit' ? <Button disabled={disabled || transitionUnconfirmed}
            onPress={() => transition('deliver')}>Confirmer la livraison</Button> : null}
          {canReport ? <Button secondary disabled={disabled} onPress={() => {
            setFailure(pendingDraft ? 'Envoi incertain. Vérifiez si la déclaration a été reçue.' : '');
            setReportForm(true);
          }}>Déclarer une avarie ou un incident</Button> : null}
        </View>
      </View> : null}
    </View>
  );
}
