import { screenCache } from '../../src/utils/screenCache';
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  FlatList,
  TouchableOpacity,
  Image as RNImage,
  ActivityIndicator,
  RefreshControl,
  Alert,
  ScrollView,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { Share } from 'react-native';
import { WebView } from 'react-native-webview';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { consumeFeedDirty } from '../../src/utils/feedEvents';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { feedService } from '../../src/services/feed.service';
import { promoService } from '../../src/services/promo.service';
import { ProBadge } from '../../src/components/common';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useBlockedUsers } from '../../src/hooks/useBlockedUsers';
import { confirmBlock } from '../../src/utils/confirmBlock';
import { Post } from '../../src/types';
import FeedReelBackground from '../../src/components/common/FeedReelBackground';
import ReelFrame from '../../src/components/common/ReelFrame';
import { FeedCommentsModal, PhotoViewer, ProfileAvatar, ReportModal, VerifiedBadge, isVerifiedProfile } from '../../src/components/common';

function PhotoCarousel({ urls, style, onOpen }: { urls: string[]; style: any; onOpen?: (index: number) => void }) {
  const [w, setW] = React.useState(0);
  const [i, setI] = React.useState(0);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <FlatList
        data={urls}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(u, idx) => u + idx}
        onMomentumScrollEnd={(e) => w && setI(Math.round(e.nativeEvent.contentOffset.x / w))}
        renderItem={({ item, index }) => (
          <TouchableOpacity activeOpacity={0.9} onPress={() => onOpen?.(index)} accessibilityLabel="Open photo full screen">
            <RNImage source={{ uri: item }} style={[style, { width: w || undefined }]} />
          </TouchableOpacity>
        )}
      />
      <Text style={{ position: 'absolute', top: 10, right: 10, color: '#fff', fontSize: 12, fontWeight: '700', backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 12, overflow: 'hidden' }}>
        {i + 1}/{urls.length}
      </Text>
      <View style={{ position: 'absolute', bottom: 8, alignSelf: 'center', flexDirection: 'row', gap: 5, backgroundColor: 'rgba(0,0,0,0.35)', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 10 }}>
        {urls.map((_, idx) => (
          <View key={idx} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: idx === i ? '#fff' : 'rgba(255,255,255,0.45)' }} />
        ))}
      </View>
    </View>
  );
}

export default function Feed() {
  const router = useRouter();
  const { width: winW } = useWindowDimensions();
  // The feed is a film strip: one post per frame, swipe sideways; neighbouring frames peek in at the edges.
  const pageW = Math.round(winW * 0.9);
  const sidePad = Math.round(winW * 0.025);
  const idxRef = useRef(0);
  const [listH, setListH] = useState(0);
  const [frameIdx, setFrameIdx] = useState(0);
  const { user, isProvider } = useAuth();
  const { colors, isDark } = useTheme();
  const [feedData, setFeedData] = useState<Post[]>(() => screenCache.get<Post[]>('feed-posts') || []);
  const [loading, setLoading] = useState(() => !screenCache.get('feed-posts'));
  const [refreshing, setRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [viewer, setViewer] = useState<{ urls: string[]; index: number } | null>(null);
  const retryCount = React.useRef(0);
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [commentsPostId, setCommentsPostId] = useState<string | null>(null);
  const [sponsoredPosts, setSponsoredPosts] = useState<any[]>([]);
  useEffect(() => {
    let cancelled = false;
    promoService.getSponsoredPosts(3).then((list) => !cancelled && setSponsoredPosts(list));
    return () => {
      cancelled = true;
    };
  }, []);
  const { isBlocked, block } = useBlockedUsers();

  const postAuthorId = (post: Post): string | undefined =>
    post.provider_auth_id || post.provider?.auth_id || undefined;

  // Posts from people the user has blocked never appear.
  const visiblePostsBase = useMemo(
    () => feedData.filter((post) => !isBlocked(post.provider_auth_id || post.provider?.auth_id)),
    [feedData, isBlocked]
  );
  const visiblePosts = visiblePostsBase;

  // Boosted posts: after the 2nd post, then after every 5th, labelled "Sponsored".
  const listData = useMemo(() => {
    const out: any[] = [];
    visiblePostsBase.forEach((post, index) => {
      out.push(post);
      const slot = index === 1 ? 0 : index > 1 && (index - 1) % 5 === 0 ? (index - 1) / 5 : -1;
      const ad = slot >= 0 ? sponsoredPosts[slot] : null;
      if (ad && !visiblePostsBase.some((p) => String(p.id) === String(ad.id))) out.push({ ...ad, sponsored: true });
    });
    return out;
  }, [visiblePostsBase, sponsoredPosts]);


  const listRef = useRef<FlatList<any>>(null);
  const lastLoad = useRef(0);
  const pageRef = useRef(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadingMoreRef = useRef(false);

  const loadFeed = useCallback(async () => {
    lastLoad.current = Date.now();
    try {
      if (!screenCache.get('feed-posts')) setLoading(true);
      const response = await feedService.getFeed({ page: 1, per_page: 20 });
      setFeedData(screenCache.set('feed-posts', response.data || []));
      pageRef.current = 1;
      setHasMore(!!response.has_more);
      setLoadFailed(false);
      retryCount.current = 0;
    } catch (err) {
      console.error('[feed] failed to load', err);
      // Keep whatever is already on screen; with nothing to show, offer a retry instead of a blank page.
      setLoadFailed(true);
      if (retryCount.current < 3) {
        const delay = 2000 * Math.pow(2, retryCount.current);
        retryCount.current += 1;
        setTimeout(() => loadFeed(), delay);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const next = pageRef.current + 1;
      const response = await feedService.getFeed({ page: next, per_page: 20 });
      pageRef.current = next;
      setFeedData((current) => {
        const seen = new Set(current.map((p) => String(p.id)));
        return screenCache.set('feed-posts', [...current, ...(response.data || []).filter((p) => !seen.has(String(p.id)))]);
      });
      setHasMore(!!response.has_more);
    } catch (err) {
      console.error('[feed] load more failed', err);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [hasMore]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  // Tabs stay mounted, so reload when the feed comes back into view: always after a new post
  // (and jump to the top to show it), otherwise if the list is more than 30 seconds old.
  useFocusEffect(useCallback(() => {
    if (consumeFeedDirty()) {
      void loadFeed().then(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }));
    } else if (lastLoad.current && Date.now() - lastLoad.current > 30000) {
      void loadFeed();
    }
  }, [loadFeed]));

  const toggleLike = async (postId: string) => {
    if (!user?.auth_id) {
      router.push('/(auth)/login');
      return; // Require auth to like
    }

    const post = feedData.find(p => String(p.id) === String(postId));
    if (!post) return;

    const newLikedState = !post.liked_by_me;

    // Optimistic update
    setFeedData((prevData) =>
      prevData.map((p) =>
        String(p.id) === String(postId)
          ? {
              ...p,
              liked_by_me: newLikedState,
              likes_count: newLikedState ? (p.likes_count || 0) + 1 : (p.likes_count || 0) - 1,
            }
          : p
      )
    );

    try {
      if (newLikedState) {
        await feedService.likePost(String(postId));
      } else {
        await feedService.unlikePost(String(postId));
      }
    } catch (err) {
      // Revert on error
      setFeedData((prevData) =>
        prevData.map((p) =>
          String(p.id) === String(postId)
            ? {
                ...p,
                liked_by_me: post.liked_by_me,
                likes_count: post.likes_count,
              }
            : p
        )
      );
    }
  };

  const handleShare = async (post: Post) => {
    try {
      const message = post.caption || '';
      await Share.share({
        message: `${message}${message ? '\n' : ''}View this post on iStylist: https://app.istylist.online/feed/${post.id}`,
        url: post.video_url || post.image_url,
      });
    } catch (error) {
      console.error('[feed] share failed', error);
    }
  };

  const handleComment = (postId: string) => setCommentsPostId(postId);

  const handleReportPost = (postId: string) => {
    if (!user?.auth_id) {
      router.push('/(auth)/login');
      return;
    }
    setReportTargetId(postId);
  };

  const handlePostMenu = (post: Post) => {
    const isOwnPost = post.provider_auth_id === user?.auth_id || post.user_id === user?.auth_id || post.provider?.auth_id === user?.auth_id;
    if (!isOwnPost) {
      // Someone else's post: report it or block the person who posted it.
      if (!user?.auth_id) {
        router.push('/(auth)/login');
        return;
      }
      const authorId = postAuthorId(post);
      const authorName =
        post.provider?.display_name || post.provider?.business_name || post.provider?.name || post.provider?.full_name || undefined;
      Alert.alert('Post options', undefined, [
        { text: 'Report post', onPress: () => handleReportPost(String(post.id)) },
        ...(authorId
          ? [{
              text: authorName ? `Block ${authorName}` : 'Block this user',
              style: 'destructive' as const,
              onPress: () => confirmBlock(authorName, () => block(authorId)),
            }]
          : []),
        { text: 'Cancel', style: 'cancel' as const },
      ]);
      return;
    }

    Alert.alert(
      'Manage Post',
      'What would you like to do?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Edit',
          onPress: () => router.push(`/(provider)/edit-post?id=${post.id}`),
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => handleDeletePost(post.id),
        },
      ]
    );
  };

  const handleDeletePost = async (postId: string) => {
    Alert.alert(
      'Delete Post',
      'Are you sure you want to delete this post? This action cannot be undone.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await feedService.deletePost(postId);
              setFeedData((prevData) => prevData.filter((p) => String(p.id) !== String(postId)));
            } catch (err) {
              console.error('[feed] delete failed', err);
              Alert.alert('Error', 'Could not delete post.');
            }
          },
        },
      ]
    );
  };

  // Jump to a frame (tap on a frame's left/right edge, or on the peeking neighbour).
  const goTo = (i: number) => {
    const n = Math.max(0, Math.min(listData.length - 1, i));
    idxRef.current = n;
    setFrameIdx(n);
    listRef.current?.scrollToOffset({ offset: n * pageW, animated: true });
  };

  const renderPost = (args: { item: Post; index: number }) => (
    <View style={{ width: pageW, height: listH || undefined }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        contentContainerStyle={{ paddingVertical: 6 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadFeed();
            }}
            tintColor={colors.primary}
          />
        }
      >
        <ReelFrame isDark={isDark}>{renderPostCard(args)}</ReelFrame>
      </ScrollView>
      {/* Edge tap zones (below the header, above the action bar): left = previous post, right = next post. */}
      <Pressable accessibilityLabel="Previous post" onPress={() => goTo(args.index - 1)} style={{ position: 'absolute', left: 0, top: 96, bottom: 70, width: Math.round(pageW * 0.13) }} />
      <Pressable accessibilityLabel="Next post" onPress={() => goTo(args.index + 1)} style={{ position: 'absolute', right: 0, top: 96, bottom: 70, width: Math.round(pageW * 0.13) }} />
    </View>
  );

  const renderPostCard = ({ item }: { item: Post }) => (
    <View style={[styles.postCard, { backgroundColor: colors.surface, marginBottom: 0, paddingHorizontal: 10 }]}>
      {(item as any).sponsored && (
        <Text style={{ color: colors.textSecondary, fontSize: 10, textTransform: 'uppercase', marginBottom: 4 }}>Sponsored</Text>
      )}
      <View style={styles.postHeader}>
        <TouchableOpacity 
          style={styles.userInfo}
          onPress={() => item.provider?.id && router.push(`/provider/${item.provider.id}`)}
          accessibilityRole="button"
        >
          <ProfileAvatar 
            uri={item.provider?.avatarUrl || item.provider?.profileImage || item.provider?.photo_url || item.provider?.profile_image_url || item.provider?.avatar}
            name={item.provider?.display_name || item.provider?.business_name || item.provider?.name || item.provider?.full_name || item.user?.full_name || item.user?.name || 'Provider'} 
            size={44}
            type="provider"
            authId={item.provider?.auth_id || item.provider_auth_id}
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
              <Text style={[styles.userName, { color: colors.text, flexShrink: 1 }]} numberOfLines={1}>
                {item.provider?.display_name || item.provider?.business_name || item.provider?.name || item.provider?.full_name || item.user?.full_name || item.user?.name || 'Stylist'}
              </Text>
              <VerifiedBadge verified={isVerifiedProfile(item.provider)} size={14} />
              <ProBadge pro={(item.provider as any)?.is_pro} />
            </View>
            <Text style={[styles.timestamp, { color: colors.textSecondary, paddingRight: 4 }]} textBreakStrategy="simple">{item.created_at ? new Date(item.created_at).toLocaleDateString() : ''}</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.menuButton}
          onPress={() => handlePostMenu(item)}
          accessibilityRole="button"
          accessibilityLabel={item.provider_auth_id === user?.auth_id || item.user_id === user?.auth_id || item.provider?.auth_id === user?.auth_id ? 'Manage post' : 'Post options: report or block'}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {item.video_url ? (
        <WebView
          source={{ html: `<video controls playsinline style="width:100%;height:100%;object-fit:contain" src=${JSON.stringify(item.video_url)}></video>` }}
          style={styles.postVideo}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction
        />
      ) : (item as any).image_urls?.length > 1 ? (
        <PhotoCarousel urls={(item as any).image_urls as string[]} style={styles.postImage} onOpen={(i) => setViewer({ urls: (item as any).image_urls as string[], index: i })} />
      ) : item.image_url && (
        <TouchableOpacity activeOpacity={0.9} onPress={() => setViewer({ urls: [item.image_url as string], index: 0 })} accessibilityLabel="Open photo full screen">
          <RNImage source={{ uri: item.image_url }} style={styles.postImage} />
        </TouchableOpacity>
      )}

      {item.caption && (
        <Text style={[styles.postContent, { color: colors.text }]}>{item.caption}</Text>
      )}

      {item.event_id ? (
        <TouchableOpacity
          style={{ marginHorizontal: 12, marginBottom: 8, paddingVertical: 10, borderRadius: 10, alignItems: 'center', backgroundColor: colors.primary }}
          onPress={() => router.push(`/events/${item.event_id}` as any)}
          testID={`feed-event-link-${item.id}`}
        >
          <Text style={{ color: '#fff', fontWeight: '700' }}>View event & get tickets</Text>
        </TouchableOpacity>
      ) : null}

      <View style={[styles.postActions, { borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => toggleLike(String(item.id))}
        >
          <Ionicons
            name={item.liked_by_me ? 'heart' : 'heart-outline'}
            size={22}
            color={item.liked_by_me ? colors.error : colors.textSecondary}
          />
          <Text style={[styles.actionText, { color: colors.textSecondary }]}>{item.likes_count || 0}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={() => handleComment(String(item.id))}>
          <Ionicons name="chatbubble-outline" size={20} color={colors.textSecondary} />
          <Text style={[styles.actionText, { color: colors.textSecondary }]}>{item.comments_count || 0}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={() => handleShare(item)}>
          <Ionicons name="share-social-outline" size={20} color={colors.textSecondary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => handleReportPost(String(item.id))}
          accessibilityRole="button"
          accessibilityLabel="Report post"
        >
          <Ionicons name="flag-outline" size={20} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={isProvider ? [] : ['top']}>
      {/* Sky-blue and white gradient with a slow-drifting photo reel; posts sit on top as semi-solid cards */}
      <FeedReelBackground isDark={isDark} />
      {!isProvider && (
        <View style={styles.header}>
          <View style={styles.titleWrap}>
            <Text style={[styles.title, { color: colors.text }]}>Feed</Text>
          </View>
        </View>
      )}

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : visiblePosts.length === 0 && loadFailed ? (
        <View style={styles.centerState}>
          <Ionicons name="cloud-offline-outline" size={48} color={colors.textMuted} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            Couldn't load the feed. Check your connection and try again.
          </Text>
          <TouchableOpacity
            style={{ marginTop: 16, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 24, backgroundColor: colors.primary }}
            onPress={() => {
              retryCount.current = 0;
              setLoading(true);
              loadFeed();
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '600' }}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : visiblePosts.length === 0 ? (
        <View style={styles.centerState}>
          <Ionicons name="images-outline" size={48} color={colors.textMuted} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            {isProvider ? 'No posts yet. Tap + to create your first post!' : 'No posts yet. Check back soon!'}
          </Text>
        </View>
      ) : (
        <View style={{ flex: 1 }} onLayout={(e) => setListH(e.nativeEvent.layout.height)}>
          <FlatList
            ref={listRef}
            data={listData}
            horizontal
            renderItem={renderPost}
            keyExtractor={(item: any) => `${item.sponsored ? 'ad-' : ''}${item.id}`}
            contentContainerStyle={{ paddingLeft: sidePad, paddingRight: winW - pageW - sidePad }}
            showsHorizontalScrollIndicator={false}
            snapToInterval={pageW}
            snapToAlignment="start"
            decelerationRate="fast"
            disableIntervalMomentum
            getItemLayout={(_d, index) => ({ length: pageW, offset: pageW * index, index })}
            initialNumToRender={3}
            windowSize={5}
            onMomentumScrollEnd={(e) => {
              const n = Math.round(e.nativeEvent.contentOffset.x / pageW);
              idxRef.current = n;
              setFrameIdx(n);
            }}
            onEndReachedThreshold={1.5}
            onEndReached={loadMore}
            ListFooterComponent={
              loadingMore ? (
                <View style={{ width: pageW, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View>
              ) : !hasMore && listData.length > 8 ? (
                <View style={{ width: pageW, alignItems: 'center', justifyContent: 'center' }}><Text style={{ textAlign: 'center', color: colors.textSecondary }}>You are all caught up</Text></View>
              ) : null
            }
          />
          <Text pointerEvents="none" style={{ position: 'absolute', bottom: 6, alignSelf: 'center', color: '#fff', fontSize: 12, fontWeight: '700', backgroundColor: 'rgba(76,29,149,0.7)', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, overflow: 'hidden' }}>
            {Math.min(frameIdx + 1, listData.length)} / {listData.length}{hasMore ? '+' : ''} · swipe or tap the edges
          </Text>
        </View>
      )}
      <PhotoViewer urls={viewer?.urls || []} startIndex={viewer?.index || 0} visible={!!viewer} onClose={() => setViewer(null)} />
      <ReportModal
        visible={reportTargetId !== null}
        targetId={reportTargetId}
        targetType="FEED_POST"
        onClose={() => setReportTargetId(null)}
        onSubmitted={() => Alert.alert('Report submitted', 'Thank you. We will review this post.')}
      />
      <FeedCommentsModal
        visible={commentsPostId !== null}
        postId={commentsPostId}
        onClose={() => setCommentsPostId(null)}
        onCommentAdded={() => {
          setFeedData((current) => current.map((post) => String(post.id) === commentsPostId
            ? { ...post, comments_count: (post.comments_count || 0) + 1 }
            : post));
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  title: {
    fontSize: FontSizes.xxl,
    fontWeight: 'bold',
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.xxl,
  },
  emptyText: {
    fontSize: FontSizes.sm,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
  },
  feedList: {
    paddingHorizontal: 4,
    paddingBottom: Spacing.xl,
  },
  postCard: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  postHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  menuButton: {
    padding: Spacing.sm,
    marginLeft: Spacing.sm,
    flexShrink: 0,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    fontSize: 24,
  },
  userName: {
    fontSize: FontSizes.md,
    fontWeight: '600',
  },
  timestamp: {
    fontSize: FontSizes.xs,
  },
  postImage: {
    width: '100%',
    height: 420,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  postVideo: { width: '100%', height: 300, backgroundColor: '#000' },
  postContent: {
    fontSize: FontSizes.md,
    lineHeight: 22,
    marginBottom: Spacing.md,
  },
  postActions: {
    flexDirection: 'row',
    gap: Spacing.lg,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionText: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
  },
});