import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Card, ErrorText, Field } from '@/components/ui';
import { parseCompletionToken } from '@/lib/qr';
import { colors, radius, space } from '@/theme';

export default function Scan() {
  const [permission, requestPermission] = useCameraPermissions();
  const [manual, setManual] = useState('');
  const [error, setError] = useState<string | null>(null);
  const handled = useRef(false);

  const open = (data: string) => {
    const token = parseCompletionToken(data);
    if (!token) {
      setError("That isn't a Goofy Goobers code.");
      return false;
    }
    handled.current = true;
    router.replace(`/c/${token}`);
    return true;
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.lead}>Scan a goober's code to vouch that they did their objective. You'll both earn points.</Text>

      <View style={styles.cameraBox}>
        {!permission ? null : permission.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => {
              if (!handled.current) open(data);
            }}
          />
        ) : (
          <View style={styles.permission}>
            <Text style={styles.permissionText}>Camera access is needed to scan codes.</Text>
            <Button title="Allow camera" onPress={requestPermission} />
          </View>
        )}
      </View>

      <ErrorText message={error} />

      <Card style={styles.manual}>
        <Field
          label="Or paste a code link"
          value={manual}
          onChangeText={(text) => {
            setManual(text);
            setError(null);
          }}
          placeholder="https://…/c/…"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Button title="Open code" variant="secondary" disabled={!manual.trim()} onPress={() => open(manual)} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.lg, maxWidth: 640, width: '100%', alignSelf: 'center' },
  lead: { fontSize: 15, color: colors.ink, textAlign: 'center' },
  cameraBox: {
    aspectRatio: 1,
    width: '100%',
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.ink,
    justifyContent: 'center',
  },
  permission: { alignItems: 'center', gap: space.md, padding: space.xl },
  permissionText: { color: colors.onPrimary, textAlign: 'center', fontWeight: '600' },
  manual: { gap: space.md },
});
