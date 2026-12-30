import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { MascotState } from '../../src/components/common/MascotState';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { useTheme } from '../../src/contexts/ThemeContext';
import { chatService } from '../../src/services/chat.service';
import { Conversation } from '../../src/types';
import { withAuthGate, ProfileAvatar, VerifiedBadge } from '../../src/components/common';
import { screenCache } from '../../src/utils/screenCache';
import { useBlockedUsers } from '../../src/hooks/useBlockedUsers';
import { useUnreadMessages } from '../../src/contexts/UnreadMessagesContext';

export default withAuthGate(ChatList, {
  icon: 'chatbubbles-outline',
  title: 'Your messages',
  message: 'Sign in to chat with stylists about your bookings and questions.',
});

function ChatList() {
  const router = useRouter();
  const { colors } = useTheme();
  const [conversations, setConversations] = useState<Conversation[]>(() => screenCache.get<Conversation[]>('chat-list') || []);
  const [loading, setLoading] = useState(() => !screenCache.get('chat-list'));
  const [refreshing, setRefreshing] = useState(false);
  const { isBlocked } = useBlockedUsers();
  // Conversations with people the user has blocked are hidden.
  const [onlyUnread, setOnlyUnread] = useState(false);
  const notBlocked = conversations.filter((item) => !isBlocked(item.counterpart_auth_id));
  const unreadTotal = notBlocked.filter((item) => item.unread_count > 0).length;
  const visibleConversations = onlyUnread ? notBlocked.filter((item) => item.unread_count > 0) : notBlocked;

  const loadConversations = useCallback(async (isPullToRefresh = false) => {
    if (isPullToRefresh) setRefreshing(true);
    try {
      const list = await chatService.getConversations();
      setConversations(screenCache.set('chat-list', list));
    } catch (err) {
      console.error('[chat-list] failed to load', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const handleRefresh = () => loadConversations(true);

  const { refreshUnreadCount, setUnreadExact } = useUnreadMessages();

  // Keep the header badge identical to what this list shows (blocked people are hidden here).
  useEffect(() => {
    if (!loading) setUnreadExact(notBlocked.reduce((n, item) => n + (item.unread_count || 0), 0));
  }, [loading, notBlocked, setUnreadExact]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Coming back from a thread: re-read the list and the global badge.
  useFocusEffect(
    useCallback(() => {
      void loadConversations();
      void refreshUnreadCount();
    }, [loadConversations, refreshUnreadCount])
  );

  const getInitials = (name?: string) => {
    if (!name) return '?';
    const parts = name.trim().split(' ');
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Messages</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 8 }}>
        {([['All', false], [`Unread${unreadTotal ? ` (${unreadTotal})` : ''}`, true]] as [string, boolean][]).map(([label, flag]) => (
          <TouchableOpacity
            key={label}
            onPress={() => setOnlyUnread(flag)}
            accessibilityRole="button"
            accessibilityState={{ selected: onlyUnread === flag }}
            style={{ paddingVertical: 7, paddingHorizontal: 16, borderRadius: 20, backgroundColor: onlyUnread === flag ? colors.primary : colors.surface }}
          >
            <Text style={{ color: onlyUnread === flag ? '#fff' : colors.text, fontWeight: '600' }}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : visibleConversations.length === 0 ? (
        <View style={styles.centerState}>
          <MascotState expression={onlyUnread ? 'celebrate' : 'wave'} size={110} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{onlyUnread ? 'No unread messages' : 'No conversations yet'}</Text>
          {onlyUnread ? null : <Text style={[styles.emptyText, { color: colors.textSecondary }]}>Chat with providers after booking</Text>}
        </View>
      ) : (
        <FlatList
          data={visibleConversations}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
          keyExtractor={(item) => `${item.conversation_type || 'booking'}-${item.conversation_id || item.booking_id}`}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.conversationItem, { backgroundColor: colors.surface }]}
              onPress={() => {
                if (!item.counterpart_auth_id) return;
                router.push({ pathname: '/chat/[counterpartAuthId]', params: { counterpartAuthId: String(item.counterpart_auth_id), bookingId: item.conversation_type === 'booking' && item.booking_id ? String(item.booking_id) : undefined, conversationId: item.conversation_type !== 'booking' && item.conversation_id ? String(item.conversation_id) : undefined, conversationType: item.conversation_type || 'booking', counterpartName: item.counterpart_name || '' } });
              }}
              accessibilityRole="button"
            >
              <View style={[styles.avatar, { backgroundColor: 'transparent', overflow: 'visible' }]}>
                <ProfileAvatar
                  uri={item.provider?.avatarUrl || item.provider?.profileImage || item.user?.avatarUrl || item.counterpart_profile_image_url || null}
                  name={item.provider?.businessName || item.counterpart_name || 'S'}
                  size={48}
                  authId={item.counterpart_auth_id}
                />
              </View>
              <View style={styles.conversationContent}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={[styles.conversationName, { color: colors.text, flexShrink: 1 }]} numberOfLines={1}>
                    {item.provider?.businessName || item.provider?.firstName || item.counterpart_name || 'Stylist'}
                  </Text>
                  <VerifiedBadge verified={item.counterpart_verified} size={15} />
                </View>
                <Text style={[styles.lastMessage, { color: colors.textSecondary }]} numberOfLines={1}>
                  {item.conversation_type === 'inquiry' ? 'Inquiry' : item.conversation_type === 'consultation' ? 'Consultation' : item.last_message?.message || 'No messages yet'}
                </Text>
              </View>
              {item.unread_count > 0 && (
                <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                  <Text style={styles.badgeText}>{item.unread_count}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}
          contentContainerStyle={styles.list}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  title: { fontSize: FontSizes.lg, fontWeight: 'bold' },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyText: { fontSize: FontSizes.sm },
  list: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl },
  conversationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
    overflow: 'hidden',
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  avatarText: { fontSize: 20, fontWeight: '700' },
  conversationContent: { flex: 1 },
  conversationName: { fontSize: FontSizes.md, fontWeight: '600' },
  lastMessage: { fontSize: FontSizes.sm, marginTop: 2 },
  badge: {
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
});
