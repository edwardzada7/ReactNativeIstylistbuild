import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { FontSizes } from '../../constants/theme';

/** 5 stars (half-star precision) + "4.5 (12 reviews)". */
const NEW_DAYS = 30;
function isRecent(createdAt?: string | null): boolean {
  if (!createdAt) return false;
  const t = new Date(createdAt).getTime();
  return Number.isFinite(t) && Date.now() - t <= NEW_DAYS * 86400000;
}

export function RatingStars({ rating, count, size = 14, testID, createdAt }: { rating?: number | string | null; count?: number | null; size?: number; testID?: string; createdAt?: string | null }) {
  const { colors } = useTheme();
  const value = Math.max(0, Math.min(5, Number(rating) || 0));
  const total = Number(count) || 0;
  if (total === 0 && value === 0) {
    if (!isRecent(createdAt)) {
      // Older accounts with no reviews are not "new": say what is true.
      return (
        <View style={styles.row} testID={testID} accessibilityLabel="No reviews yet">
          <Ionicons name="star-outline" size={size} color={colors.textSecondary} />
          <Text style={[styles.text, { color: colors.textSecondary, fontSize: size < 14 ? FontSizes.xs : FontSizes.sm }]}>No reviews yet</Text>
        </View>
      );
    }
    return (
      <View style={styles.row} testID={testID} accessibilityLabel="New provider, no reviews yet">
        <Ionicons name="sparkles" size={size} color={colors.primary} />
        <Text style={[styles.text, { color: colors.primary, fontSize: size < 14 ? FontSizes.xs : FontSizes.sm }]}>New on iStylist</Text>
      </View>
    );
  }
  return (
    <View style={styles.row} testID={testID} accessibilityLabel={`Rated ${value.toFixed(1)} out of 5 from ${total} reviews`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Ionicons
          key={i}
          name={value >= i ? 'star' : value >= i - 0.5 ? 'star-half' : 'star-outline'}
          size={size}
          color={colors.warning}
        />
      ))}
      <Text style={[styles.text, { color: colors.text, fontSize: size < 14 ? FontSizes.xs : FontSizes.sm }]} numberOfLines={1}>
        {value.toFixed(1)} <Text style={{ color: colors.textSecondary }}>({total} {total === 1 ? 'review' : 'reviews'})</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 1, flexShrink: 1 },
  text: { marginLeft: 4, fontWeight: '600', flexShrink: 1 },
});
