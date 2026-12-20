import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { type DamageDraft, type Severity } from './api';
import { Button, Card, Choice, CtaButton, Explainer, Message, SectionTitle, TopBar, colors, images, styles } from './ui';

const severities: { value: Exclude<Severity, 'None'>; label: string }[] = [
  { value: 'Minor', label: 'Mineure' }, { value: 'Moderate', label: 'Modérée' },
  { value: 'Severe', label: 'Grave' }, { value: 'TotalLoss', label: 'Perte totale' }
];

type Props = {
  tripId: number;
  busy: boolean;
  blocked: boolean;
  failure: string;
  submit: (payload: DamageDraft) => Promise<void>;
  checkReports: () => Promise<void>;
  cancel: () => void;
};

export function DamageForm({ tripId, busy, blocked, failure, submit, checkReports, cancel }: Props) {
  const [hasDamage, setHasDamage] = useState(true);
  const [severity, setSeverity] = useState<Exclude<Severity, 'None'> | null>(null);
  const [loss, setLoss] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  function save() {
    const text = description.trim();
    if (!text) { setError('Décrivez ce qui s’est passé.'); return; }
    if (hasDamage && !severity) { setError('Sélectionnez la gravité de l’avarie.'); return; }
    const amount = loss.trim().replace(',', '.');
    if (hasDamage && (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) > 100000000)) {
      setError('Saisissez un montant valide en MAD, avec deux décimales maximum.');
      return;
    }
    setError('');
    void submit({
      tripId, hasDamage, severity: hasDamage ? (severity ?? 'None') : 'None',
      estimatedLossMad: hasDamage ? Number(amount) : 0, description: text
    });
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" stickyHeaderIndices={[0]}>
      <TopBar left={<Button quiet icon="chevron-left" disabled={busy} onPress={cancel} label="Retour au trajet">Retour au trajet</Button>}
        right={<Text style={[styles.meta, { paddingRight: 8 }]}>{'Trajet #' + tripId}</Text>} />
      <View style={{ gap: 4, marginTop: 12 }}>
        <Text accessibilityRole="header" style={styles.heading}>Déclarer une avarie</Text>
        <Text style={styles.lead}>Décrivez ce que vous constatez sur la cargaison ou le groupe froid</Text>
      </View>
      <Explainer title="Et ensuite ?" image={images.cab}>
        L’agent d’assurance prend votre dossier en charge ; sa conclusion apparaîtra dans la fiche du trajet
      </Explainer>
      <Card>
        <SectionTitle>Type de déclaration</SectionTitle>
        <View style={styles.choiceRow} accessibilityRole="radiogroup" accessibilityLabel="Type de déclaration">
          <Choice label="Avarie" selected={hasDamage} disabled={busy} onPress={() => setHasDamage(true)} />
          <Choice label="Incident sans avarie" selected={!hasDamage} disabled={busy} onPress={() => setHasDamage(false)} />
        </View>
        {hasDamage ? <>
          <Text style={styles.label}>Gravité</Text>
          <View style={styles.choiceRow} accessibilityRole="radiogroup" accessibilityLabel="Gravité">
            {severities.map(({ value, label }) => (
              <Choice key={value} label={label} selected={severity === value} disabled={busy} onPress={() => setSeverity(value)} />
            ))}
          </View>
          <View style={styles.fields}>
            <Text style={styles.label}>Perte estimée (MAD)</Text>
            <TextInput accessibilityLabel="Perte estimée (MAD)" style={styles.input} keyboardType="decimal-pad"
              placeholder="Ex. 12000" placeholderTextColor={colors.ink3}
              value={loss} onChangeText={setLoss} editable={!busy} />
          </View>
        </> : null}
      </Card>
      <Card>
        <View style={styles.fields}>
          <Text style={styles.label}>Description</Text>
          <TextInput accessibilityLabel="Description" style={[styles.input, { minHeight: 112 }]}
            placeholder="Ex. Groupe froid en panne 40 min près de Settat…" placeholderTextColor={colors.ink3}
            multiline textAlignVertical="top" maxLength={2000} value={description}
            onChangeText={setDescription} editable={!busy} />
          <Text style={[styles.note, { textAlign: 'right' }]}>{description.length + ' / 2000'}</Text>
        </View>
      </Card>
      <Message error>{error || failure}</Message>
      {blocked ? <Button secondary disabled={busy} onPress={checkReports}>Vérifier les déclarations envoyées</Button>
        : <CtaButton label="Envoyer la déclaration" winLabel="Direction l’assureur" busy={busy} disabled={busy} onPress={save} />}
    </ScrollView>
  );
}
