import { useState } from 'react';
import { Text, View } from 'react-native';
import { useSession } from '../lib/session';
import { colors } from '../lib/theme';
import { Button, Empty } from './ui';

/** Shown on screens that need an account. One tap signs in to a sample account. */
export function SignInPrompt({ title, body }: { title: string; body: string }) {
  const { demo, say } = useSession();
  const [busy, setBusy] = useState<string | null>(null);
  const go = async (role: 'buyer' | 'seller' | 'admin') => {
    setBusy(role);
    try {
      await demo(role);
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  return (
    <Empty icon="person-circle-outline" title={title} body={body}>
      <View style={{ gap: 10, width: '100%', maxWidth: 320, marginTop: 8 }}>
        <Button title="Try as a buyer" icon="bag-handle" onPress={() => go('buyer')} busy={busy === 'buyer'} />
        <Button
          title="Try as a seller"
          icon="storefront"
          kind="ghost"
          onPress={() => go('seller')}
          busy={busy === 'seller'}
        />
        <Button
          title="Try as an admin"
          icon="shield-checkmark"
          kind="ghost"
          onPress={() => go('admin')}
          busy={busy === 'admin'}
        />
        <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center' }}>
          Sample accounts with made-up data. No real money moves.
        </Text>
      </View>
    </Empty>
  );
}
