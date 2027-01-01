import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { Avatar, Badge, Button, Card, Field, Header, styles as ui } from '../../components/ui';
import { API_URL, apiText } from '../../lib/api';
import { money } from '../../lib/data';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

const ROLES = [
  {
    role: 'buyer' as const,
    name: 'Maya Johnson',
    what: 'Books services and approves work',
    icon: 'bag-handle' as const,
  },
  {
    role: 'seller' as const,
    name: 'Dwayne Campbell',
    what: 'Delivers work and gets paid',
    icon: 'storefront' as const,
  },
  {
    role: 'admin' as const,
    name: 'Skillyard admin',
    what: 'Settles disputes and watches the money',
    icon: 'shield-checkmark' as const,
  },
];

export default function Profile() {
  const { user, demo, login, logout, say } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Profile" />
      <ScrollView
        contentContainerStyle={{ padding: 18, gap: 16, paddingTop: 4, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {user ? (
          <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 22 }}>
            <Avatar name={user.name} color={user.color} size={72} />
            <Text style={{ fontSize: 20, fontWeight: '900', color: colors.text }}>{user.name}</Text>
            <Text style={{ color: colors.textDim }}>{user.email}</Text>
            <Badge
              label={user.role === 'admin' ? 'Admin' : user.role === 'seller' ? 'Seller' : 'Buyer'}
              tone={user.role === 'admin' ? 'gray' : user.role === 'seller' ? 'green' : 'blue'}
            />
            {user.role === 'seller' ? (
              <Text style={{ color: colors.text, marginTop: 4 }}>
                Wallet: <Text style={{ fontWeight: '800' }}>{money(user.wallet)}</Text>
              </Text>
            ) : null}
            {user.headline ? (
              <Text style={{ color: colors.textDim, textAlign: 'center' }}>
                {user.headline}
                {user.location ? ` · ${user.location}` : ''}
              </Text>
            ) : null}
            <Button
              title="Share my data"
              kind="ghost"
              icon="download-outline"
              busy={busy === 'export'}
              onPress={() =>
                run('export', async () => {
                  const json = await apiText('/api/export');
                  await Share.share({ title: 'My Skillyard data (JSON)', message: json });
                })
              }
              style={{ marginTop: 8, alignSelf: 'stretch' }}
            />
            <Button
              title="Sign out"
              kind="ghost"
              icon="log-out-outline"
              onPress={logout}
              style={{ alignSelf: 'stretch' }}
            />
          </Card>
        ) : (
          <Card style={{ gap: 12 }}>
            <Text style={ui.h2}>Sign in</Text>
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="you@example.com"
            />
            <Field
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Your password"
            />
            <Button
              title="Sign in"
              onPress={() => run('login', () => login(email, password))}
              busy={busy === 'login'}
            />
            <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center' }}>
              New here? Create an account on the Skillyard website.
            </Text>
          </Card>
        )}

        <View style={{ gap: 10 }}>
          <Text style={ui.h2}>{user ? 'Switch demo account' : 'Or try a demo account'}</Text>
          {ROLES.map((r) => (
            <Pressable key={r.role} onPress={() => run(r.role, () => demo(r.role))} disabled={!!busy}>
              <Card
                style={{
                  flexDirection: 'row',
                  gap: 12,
                  alignItems: 'center',
                  padding: 14,
                  borderColor: user?.role === r.role ? colors.accent : colors.border,
                }}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    backgroundColor: colors.accentSoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name={r.icon} size={22} color={colors.accentDark} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '800', color: colors.text }}>{r.name}</Text>
                  <Text style={{ color: colors.textDim, fontSize: 13 }}>{r.what}</Text>
                </View>
                {busy === r.role ? (
                  <Text style={{ color: colors.accent, fontWeight: '700' }}>...</Text>
                ) : user?.role === r.role ? (
                  <Ionicons name="checkmark-circle" size={22} color={colors.accent} />
                ) : (
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                )}
              </Card>
            </Pressable>
          ))}
        </View>

        <Card style={{ gap: 8 }}>
          <Text style={ui.h2}>About Skillyard</Text>
          <Text style={{ color: colors.textDim, lineHeight: 20 }}>
            A portfolio concept of a local services marketplace for Jamaica. Designed and Developed by Tajé Pierre André
            Thomas. The people, services and payments are made up. Payments go into a mock escrow, and no real money
            moves.
          </Text>
          <Pressable
            onPress={() => Linking.openURL(API_URL)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, minHeight: 32 }}
          >
            <Ionicons name="globe-outline" size={16} color={colors.accent} />
            <Text style={{ color: colors.accent, fontWeight: '700' }}>Open the Skillyard website</Text>
          </Pressable>
        </Card>
      </ScrollView>
    </View>
  );
}
