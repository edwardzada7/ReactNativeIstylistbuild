import { Redirect, Tabs } from 'expo-router';
import { FeedTabIcon, FeedTabLabel } from '../../src/components/common/FeedTabIcon';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useSeasonTheme } from '../../src/contexts/SeasonThemeContext';
import { useAuth } from '../../src/contexts/AuthContext';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  // Some phones report 0 for the bottom inset, which left the bar touching the screen edge.
  const bottomInset = Math.max(insets.bottom, 24);
  const { colors } = useTheme();
  const { theme: seasonTheme } = useSeasonTheme();
  const { user, isAuthenticated } = useAuth();

  // A signed-in provider (or admin) must never land in the customer app; any stray
  // link or default route that points here is sent to their own home instead.
  if (isAuthenticated && user?.role === 'provider') return <Redirect href="/(provider)/dashboard" />;
  if (isAuthenticated && user?.role === 'admin') return <Redirect href="/(admin)/feed-moderation" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          overflow: 'visible',
          borderTopLeftRadius: 22,
          borderTopRightRadius: 22,
          elevation: 14,
          shadowColor: '#000',
          shadowOpacity: 0.08,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: -2 },
          paddingBottom: 8 + bottomInset,
          paddingTop: 8,
          height: 60 + bottomInset,
        },
        tabBarActiveTintColor: seasonTheme?.primary?.['600'] || colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: 'Bookings',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="calendar" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="feed"
        options={{
          title: 'Feed',
          tabBarIcon: ({ color, size, focused }) => <FeedTabIcon color={color} size={size} focused={focused} />,
          tabBarLabel: ({ color, focused }) => <FeedTabLabel color={color} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="shop"
        options={{
          title: 'Shop',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bag-handle" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          title: 'Wallet',
          tabBarIcon: ({ color, size }) => <Ionicons name="wallet" size={size} color={color} />,
        }}
      />
      <Tabs.Screen name="messages" options={{ href: null }} />
      <Tabs.Screen name="profile" options={{ href: null }} />
      <Tabs.Screen name="search" options={{ href: null }} />
    </Tabs>
  );
}