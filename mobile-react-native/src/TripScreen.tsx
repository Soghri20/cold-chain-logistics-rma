import { useEffect, useRef, useState } from 'react';
import { BackHandler, Image, Platform, ScrollView, Text, View } from 'react-native';
import { errorMessage, outcomeUnknown, type DamageDraft, type DamageReport, type DriverApi, type Trip } from './api';
import { DamageForm } from './DamageForm';
import {
  Button, CtaButton, Fact, Glass, Icon, IconButton, Message, NextStep, RiskGauge, Route, SearchPill, Status, Step, TopBar,
  asPercent, claimStates, claimTone, colors, coverageStates, decimal, formatDate, images, risks, styles, tripStates, tripTone,
  type QuickAction
} from './ui';

type Props = {
  api: DriverApi; initialTrip: Trip; onTripChanged: (trip: Trip) => void; back: () => void;
  openPalette: () => void; setContext: (actions: QuickAction[]) => void;
};

export function TripScreen({ api, initialTrip, onTripChanged, back, openPalette, setContext }: Props) {
  const [trip, setTrip] = useState(initialTrip);
  const [reports, setReports] = useState<DamageReport[]>([]);
  const [reportForm, setReportForm] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<{ draft: DamageDraft; knownIds: number[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const [transitionUnconfirmed, setTransitionUnconfirmed] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const [pendingAction, setPendingAction] = useState<'start' | 'deliver' | null>(null);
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
    if (requestBusy.current) return;
    setPendingAction(action);
    await run(async () => {
      try {
        useFresh(await api.transition(tripId, action));
        setNotice(action === 'start' ? 'Départ enregistré' : 'Livraison confirmée');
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
    setPendingAction(null);
  }

  async function submit(draft: DamageDraft) {
    await run(async () => {
      const knownIds = (await api.reports(tripId)).map(({ id }) => id);
      try {
        const report = await api.report(draft);
        setReports((current) => [report, ...current.filter(({ id }) => id !== report.id)]);
        setReportForm(false);
        setNotice('Déclaration n° ' + report.id + ' transmise');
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
        setNotice('Déclaration n° ' + match.id + ' transmise');
      } else {
        setFailure('Aucune nouvelle déclaration trouvée. Vous pouvez vérifier à nouveau en ouvrant l’historique avant un nouvel envoi.');
      }
    });
  }

  async function refreshTrip() {
    await run(async () => {
      const [fresh, history] = await Promise.all([api.trip(tripId), api.reports(tripId)]);
      useFresh(fresh, history);
    });
  }

  function openReport() {
    setFailure(pendingDraft ? 'Envoi incertain. Vérifiez si la déclaration a été reçue.' : '');
    setReportForm(true);
  }

  // Actions rapides propres à ce trajet (la palette est tenue par l’écran « Mes trajets »)
  const handlers = useRef({ transition, refreshTrip, openReport });
  handlers.current = { transition, refreshTrip, openReport };
  const canReport = trip.status === 'InTransit' || trip.status === 'Delivered';
  useEffect(() => {
    const items: QuickAction[] = [];
    const meta = 'Trajet #' + tripId;
    if (trip.status === 'Planned') items.push({ key: 'start', group: 'Ce trajet', icon: 'send', label: 'Démarrer le trajet', meta, run: () => void handlers.current.transition('start') });
    if (trip.status === 'InTransit') items.push({ key: 'deliver', group: 'Ce trajet', icon: 'send', label: 'Confirmer la livraison', meta, run: () => void handlers.current.transition('deliver') });
    if (canReport) items.push({ key: 'report', group: 'Ce trajet', icon: 'alert', label: 'Déclarer une avarie ou un incident', meta, run: () => handlers.current.openReport() });
    items.push({ key: 'refresh-trip', group: 'Ce trajet', icon: 'refresh', label: 'Actualiser ce trajet', meta, run: () => void handlers.current.refreshTrip() });
    setContext(items);
  }, [trip.status, canReport, tripId, setContext]);
  useEffect(() => () => setContext([]), [setContext]);

  if (reportForm) {
    return <DamageForm tripId={tripId} busy={busy} blocked={pendingDraft !== null} failure={failure}
      submit={submit} checkReports={checkReports} cancel={() => {
        setReportForm(false);
        setFailure(pendingDraft ? 'Envoi incertain. Vérifiez l’historique depuis la déclaration.' : '');
      }} />;
  }

  const disabled = busy || checking;
  const blocked = disabled || transitionUnconfirmed;
  const hasRisk = trip.latestRiskLevel != null && trip.latestSpoilageProbability != null;
  const reportLabel = reports.length + (reports.length > 1 ? ' déclarations' : ' déclaration');
  const declare = <Button secondary icon="alert" disabled={disabled} onPress={openReport}>Déclarer une avarie ou un incident</Button>;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} stickyHeaderIndices={[0]}>
      <TopBar left={<Button quiet icon="chevron-left" disabled={busy} onPress={back} label="Retour à mes trajets">Mes trajets</Button>}
        right={<>
          <IconButton icon="refresh" label="Actualiser le trajet" disabled={disabled} onPress={refreshTrip} />
          <SearchPill onPress={openPalette} />
        </>} />

      <Glass style={[styles.card, { marginTop: 4 }]}>
        <Image source={images.truck} style={styles.headerImage} resizeMode="contain" accessibilityIgnoresInvertColors />
        <View style={styles.top}>
          <Text style={styles.meta}>{'Trajet #' + tripId + ' · ' + trip.vehiclePlate}</Text>
          <Status tone={tripTone(trip.status)}>{tripStates[trip.status]}</Status>
        </View>
        <Route origin={trip.origin} destination={trip.destination} large heading />
        <Text style={styles.muted}>{decimal.format(trip.distanceKm) + ' km · ' + decimal.format(trip.estimatedDurationHours) + ' h estimées · ' + trip.cargoCategoryLabel}</Text>
      </Glass>

      <Message error>{failure}</Message>
      <Message>{notice}</Message>

      {trip.status === 'Planned' ? <NextStep title="Démarrer le trajet"
        text={'Départ prévu le ' + formatDate(trip.plannedDepartureUtc) + '. Confirmez quand le camion quitte le quai.'}>
        <CtaButton label="Démarrer le trajet" winLabel="En route" busy={pendingAction === 'start'} disabled={blocked} onPress={() => transition('start')} />
      </NextStep> : null}
      {trip.status === 'InTransit' ? <NextStep title="Confirmer la livraison"
        text={'À l’arrivée à ' + trip.destination + ', confirmez la remise de la cargaison'}>
        <CtaButton label="Confirmer la livraison" winLabel="Livraison réussie" busy={pendingAction === 'deliver'} disabled={blocked} onPress={() => transition('deliver')} />
        {declare}
      </NextStep> : null}
      {trip.status === 'Delivered' ? <NextStep tone="done" title="Trajet livré"
        text={(trip.arrivedAtUtc ? 'Livré le ' + formatDate(trip.arrivedAtUtc) + '. ' : '') + 'Une avarie constatée après coup se déclare encore ici.'}>
        {declare}
      </NextStep> : null}
      {trip.status === 'Cancelled' ? <NextStep tone="done" title="Trajet annulé" /> : null}

      <Glass style={styles.steps}>
        <Step number={1} title="Planification" state="done"
          summary={formatDate(trip.plannedDepartureUtc) + ' · ' + trip.cargoCategoryLabel}>
          <Fact label="Départ prévu">{formatDate(trip.plannedDepartureUtc)}</Fact>
          <Fact label="Véhicule">{trip.vehiclePlate}</Fact>
          <Fact label="Cargaison">{trip.cargoCategoryLabel}</Fact>
          <Fact label="Distance / durée">{decimal.format(trip.distanceKm) + ' km / ' + decimal.format(trip.estimatedDurationHours) + ' h'}</Fact>
        </Step>
        <Step key={'risk-' + hasRisk} number={2} title="Assurance" state={trip.policyNumber || hasRisk ? 'done' : 'todo'} defaultOpen={hasRisk}
          summary={hasRisk ? asPercent.format(trip.latestSpoilageProbability!) + ' · ' + risks[trip.latestRiskLevel!] : 'À évaluer par le gestionnaire'}>
          <Text style={styles.note}>Estimé avant le départ à partir de la météo prévue, de la cargaison et de la durée du trajet</Text>
          {hasRisk ? <RiskGauge probability={trip.latestSpoilageProbability!} level={trip.latestRiskLevel!} /> : null}
          <View style={styles.separator} />
          <Fact label="Police de démo">{trip.policyNumber ?? 'Aucune'}</Fact>
          {trip.policyStatus ? <Fact label="Statut de la police">{coverageStates[trip.policyStatus]}</Fact> : null}
        </Step>
        <Step key={'road-' + trip.status} number={3} title="Départ et livraison"
          state={trip.status === 'Delivered' ? 'done' : trip.status === 'InTransit' ? 'current' : 'todo'}
          summary={trip.arrivedAtUtc ? 'Livré le ' + formatDate(trip.arrivedAtUtc)
            : trip.actualDepartureUtc ? 'Parti le ' + formatDate(trip.actualDepartureUtc) : 'Pas encore parti'}>
          <Fact label="Départ réel">{trip.actualDepartureUtc ? formatDate(trip.actualDepartureUtc) : '—'}</Fact>
          <Fact label="Livraison">{trip.arrivedAtUtc ? formatDate(trip.arrivedAtUtc) : '—'}</Fact>
        </Step>
        <Step key={'claims-' + (reports.length > 0)} number={4} title="Déclarations" last
          state={reports.length ? 'done' : 'todo'} defaultOpen={reports.length > 0}
          summary={checking ? 'Chargement…' : reports.length ? reportLabel : 'Aucune déclaration'}>
          <Text style={styles.note}>Chaque déclaration est instruite par l’agent d’assurance ; sa conclusion s’affiche ici</Text>
          {reports.map((report) => <View key={report.id} style={{ gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: 'rgba(255, 255, 255, 0.7)' }}>
            <View style={styles.top}>
              <Text style={styles.meta}>{'Dossier #' + report.id + ' · ' + formatDate(report.reportedAtUtc)}</Text>
              <Status tone={claimTone(report.status)}>{claimStates[report.status]}</Status>
            </View>
            <Text style={styles.text}>{report.description}</Text>
            {report.reviewNotes ? <View style={{ gap: 4, padding: 12, borderRadius: 10, backgroundColor: colors.accentWash }}>
              <View style={[styles.status, { gap: 6 }]}>
                <Icon name="check" size={14} color={colors.accent} />
                <Text style={styles.label}>Conclusion de l’agent</Text>
              </View>
              <Text style={styles.text}>{report.reviewNotes}</Text>
            </View> : null}
          </View>)}
        </Step>
      </Glass>
    </ScrollView>
  );
}
