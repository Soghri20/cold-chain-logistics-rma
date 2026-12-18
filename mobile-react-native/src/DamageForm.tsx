import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { type DamageDraft, type Severity } from './api';
import { Button, Card, Choice, Message, styles } from './ui';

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
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.top}>
        <Text style={styles.meta}>{'Trajet #' + tripId}</Text>
        <Button quiet disabled={busy} onPress={cancel}>Retour au trajet</Button>
      </View>
      <Text accessibilityRole="header" style={styles.heading}>Déclaration</Text>
      <Card>
        <Text accessibilityRole="header" style={styles.subtitle}>Type de déclaration</Text>
        <View style={styles.choiceRow} accessibilityRole="radiogroup">
          <Choice label="Avarie" selected={hasDamage} disabled={busy} onPress={() => setHasDamage(true)} />
          <Choice label="Incident sans avarie" selected={!hasDamage} disabled={busy} onPress={() => setHasDamage(false)} />
        </View>
        {hasDamage ? <>
          <Text style={styles.text}>Gravité</Text>
          <View style={styles.choiceRow} accessibilityRole="radiogroup">
            {severities.map(({ value, label }) => (
              <Choice key={value} label={label} selected={severity === value} disabled={busy} onPress={() => setSeverity(value)} />
            ))}
          </View>
          <Text style={styles.loginLabel}>Perte estimée (MAD)</Text>
          <TextInput accessibilityLabel="Perte estimée (MAD)" style={styles.input} keyboardType="decimal-pad"
            value={loss} onChangeText={setLoss} editable={!busy} />
        </> : null}
      </Card>
      <Card>
        <Text style={styles.loginLabel}>Description</Text>
        <TextInput accessibilityLabel="Description" style={[styles.input, { minHeight: 100 }]}
          multiline textAlignVertical="top" maxLength={2000} value={description}
          onChangeText={setDescription} editable={!busy} />
      </Card>
      <Message error>{error || failure}</Message>
      {blocked ? <Button secondary disabled={busy} onPress={checkReports}>Vérifier les déclarations envoyées</Button>
        : <Button disabled={busy} onPress={save}>{busy ? 'Envoi…' : 'Envoyer la déclaration'}</Button>}
    </ScrollView>
  );
}
