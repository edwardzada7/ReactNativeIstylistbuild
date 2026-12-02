import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator, Dimensions } from 'react-native';
import { WebView } from 'react-native-webview';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { useTheme } from '../../src/contexts/ThemeContext';
import { feedService } from '../../src/services/feed.service';
import { ProfileAvatar } from '../../src/components/common';

/** Opens one exact post, e.g. from a shared link (app.istylist.online/feed/<id>). */
export default function SharedPost() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const [post, setPost] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const width = Dimensions.get('window').width - Spacing.md * 2;

  useEffect(() => {
    let live = true;
    feedService.getPost(String(id))
      .then((p) => { if (live) setPost(p); })
      .catch(() => { if (live) setMissing(true); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [id]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/feed' as any));
  const provider = post?.provider;
  const name = provider?.display_name || provider?.business_name || provider?.name || 'Provider';
  const image = post?.image_url || (Array.isArray(post?.images) ? post.images[0] : undefined);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={goBack} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Post</Text>
        <View style={{ width: 24 }} />
      </View>
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
      ) : missing || !post ? (
        <View style={styles.center}>
          <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>This post is no longer available.</Text>
          <TouchableOpacity onPress={() => router.replace('/(tabs)/feed' as any)} style={{ marginTop: 16 }}>
            <Text style={{ color: colors.primary, fontWeight: '600' }}>Go to the feed</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: Spacing.md }}>
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <TouchableOpacity
              style={styles.author}
              onPress={() => provider?.id && router.push(`/provider/${provider.id}` as any)}
              accessibilityRole="button"
            >
              <ProfileAvatar
                uri={provider?.avatarUrl || provider?.profileImage || provider?.photo_url || provider?.profile_image_url || provider?.avatar}
                name={name}
                size={44}
                type="provider"
                authId={provider?.auth_id || post.provider_auth_id}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>{name}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: FontSizes.xs }}>
                  {post.created_at ? new Date(post.created_at).toLocaleDateString() : ''}
                </Text>
              </View>
            </TouchableOpacity>
            {post.video_url ? (
              <View style={{ width, height: width, marginTop: Spacing.sm }}>
                <WebView
                  source={{ html: `<body style="margin:0;background:#000"><video controls playsinline style="width:100%;height:100%;object-fit:contain" src=${JSON.stringify(post.video_url)}></video></body>` }}
                  allowsInlineMediaPlayback
                  mediaPlaybackRequiresUserAction
                  style={{ flex: 1 }}
                />
              </View>
            ) : image ? (
              <Image source={{ uri: image }} style={{ width, height: width, borderRadius: BorderRadius.md, marginTop: Spacing.sm }} resizeMode="cover" />
            ) : null}
            {post.caption ? <Text style={[styles.caption, { color: colors.text }]}>{post.caption}</Text> : null}
            <Text style={{ color: colors.textSecondary, fontSize: FontSizes.sm, marginTop: Spacing.sm }}>
              {post.likes_count || 0} likes · {post.comments_count || 0} comments
            </Text>
          </View>
          <TouchableOpacity style={styles.more} onPress={() => router.replace('/(tabs)/feed' as any)} accessibilityRole="button">
            <Text style={{ color: colors.primary, fontWeight: '600' }}>See more in the feed</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.md },
  title: { fontSize: FontSizes.lg, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  card: { borderRadius: BorderRadius.lg, padding: Spacing.md },
  author: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  name: { fontSize: FontSizes.md, fontWeight: '700' },
  caption: { fontSize: FontSizes.md, lineHeight: 22, marginTop: Spacing.md },
  more: { alignItems: 'center', padding: Spacing.md },
});
