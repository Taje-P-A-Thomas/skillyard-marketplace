import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useSession } from '../../lib/session';
import { colors } from '../../lib/theme';

export default function TabsLayout() {
  const { user } = useSession();
  const ordersTitle = user?.role === 'seller' ? 'Selling' : user?.role === 'admin' ? 'Admin' : 'Orders';
  return (
    <Tabs
      screenOptions={{
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Explore',
          tabBarIcon: ({ color, size }) => <Ionicons name="compass" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: ordersTitle,
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name={user?.role === 'admin' ? 'shield-checkmark' : user?.role === 'seller' ? 'storefront' : 'cube'}
              color={color as string}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="inbox"
        options={{
          title: 'Inbox',
          tabBarIcon: ({ color, size }) => <Ionicons name="chatbubbles" color={color as string} size={size} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <Ionicons name="person-circle" color={color as string} size={size} />,
        }}
      />
    </Tabs>
  );
}
