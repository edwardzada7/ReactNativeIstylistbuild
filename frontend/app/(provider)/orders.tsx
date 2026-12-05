import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors, FontSizes, Spacing, BorderRadius } from '../../src/constants/theme';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { shopService, Order } from '../../src/services/shop.service';
import { formatCurrency } from '../../src/utils/currency';
import { HelpButton } from '../../src/components/onboarding/HelpButton';
import { ReasonModal } from '../../src/components/shop/ReasonModal';

// UI label -> backend status (backend allows: pending, confirmed, processing,
// shipped, delivered, canceled, returned, refund_requested, refunded).
const STATUS_OPTIONS = ['Pending', 'Accepted', 'Processing', 'Ready', 'Delivered', 'Refunded', 'Cancelled'] as const;
const STATUS_TO_API: Record<string, string> = {
  Pending: 'pending',
  Accepted: 'confirmed',
  Processing: 'processing',
  Ready: 'shipped',
  Delivered: 'delivered',
  Refunded: 'refunded',
  Cancelled: 'canceled',
};
const API_TO_LABEL: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Accepted',
  accepted: 'Accepted',
  processing: 'Processing',
  shipped: 'Ready',
  ready: 'Ready',
  delivered: 'Delivered',
  canceled: 'Cancelled',
  cancelled: 'Cancelled',
  returned: 'Returned',
  refund_requested: 'Refund requested',
  refunded: 'Refunded',
  paid: 'Paid',
};
const STATUS_COLOR: Record<string, string> = {
  pending: Colors.warning,
  accepted: Colors.primary,
  confirmed: Colors.primary,
  processing: Colors.warning,
  ready: Colors.success,
  shipped: Colors.success,
  delivered: Colors.success,
  refunded: Colors.primary,
  refund_requested: Colors.warning,
  cancelled: Colors.error,
  canceled: Colors.error,
};
const statusLabel = (status?: string) => {
  const key = String(status || '').toLowerCase();
  return API_TO_LABEL[key] || (key ? key.charAt(0).toUpperCase() + key.slice(1) : 'Pending');
};

export default function ProviderShopOrders() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [declineOrder, setDeclineOrder] = useState<Order | null>(null);

  const loadData = useCallback(async () => {
    if (!user?.auth_id) return;
    try {
      setOrders(await shopService.getProviderOrders(user.auth_id));
    } catch (err) {
      console.error('[provider-orders] failed to load', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.auth_id]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const [refundedOrder, setRefundedOrder] = useState<Order | null>(null);
  const submitRefunded = async (ref: string) => {
    if (!refundedOrder) return;
    try {
      setUpdatingId(refundedOrder.id);
      await shopService.updateOrderStatus(refundedOrder.id, 'refunded', ref);
      setRefundedOrder(null);
      loadData();
    } catch (err: any) {
      setRefundedOrder(null);
      Alert.alert('Update failed', err?.response?.data?.detail || err?.friendlyMessage || err?.message || 'Could not mark this order refunded.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleStatusChange = async (order: Order, status: string) => {
    if (status === 'Refunded') { setRefundedOrder(order); return; }
    try {
      setUpdatingId(order.id);
      const apiStatus = STATUS_TO_API[status] || status.toLowerCase();
      await shopService.updateOrderStatus(order.id, apiStatus);
      setOrders((prev) => prev.map((item) => (item.id === order.id ? { ...item, status: apiStatus } : item)));
    } catch (err: any) {
      Alert.alert('Update failed', err?.friendlyMessage || err?.message || 'Could not update this order status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const submitDecline = async (reason: string) => {
    if (!declineOrder) return;
    try {
      setUpdatingId(declineOrder.id);
      await shopService.declineRefund(declineOrder.id, reason);
      setDeclineOrder(null);
      loadData();
    } catch (err: any) {
      setDeclineOrder(null);
      Alert.alert('Could not decline', err?.friendlyMessage || err?.message || 'Please try again.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Shop Orders</Text>
        <HelpButton topic="shop-refund" />
      </View>

      {loading ? (
        <View style={styles.centerState}><ActivityIndicator size="large" color={Colors.primary} /></View>
      ) : orders.length === 0 ? (
        <View style={styles.centerState}>
          <Ionicons name="receipt-outline" size={32} color={colors.textSecondary} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No paid shop orders yet.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={Colors.primary} />}>
          {[...orders].sort((a, b) => Number(String(b.status).toLowerCase() === 'refund_requested') - Number(String(a.status).toLowerCase() === 'refund_requested')).map((order) => (
            <View key={order.id} style={[styles.card, { backgroundColor: colors.surface }]}>
              <TouchableOpacity
                testID={`provider-order-${order.id}`}
                activeOpacity={0.8}
                onPress={() => router.push({ pathname: '/shop/order/[id]', params: { id: String(order.id) } })}
                accessibilityRole="button"
                accessibilityLabel={`View order ${order.id}`}
              >
              <View style={styles.cardHeader}>
                <Text style={[styles.orderId, { color: colors.text }]}>Order #{order.id}</Text>
                <View style={[styles.statusBadge, { backgroundColor: `${STATUS_COLOR[order.status.toLowerCase()] || colors.textSecondary}20` }]}>
                  <Text style={[styles.statusText, { color: STATUS_COLOR[order.status.toLowerCase()] || colors.textSecondary }]}>
                    {statusLabel(order.status)}
                  </Text>
                </View>
              </View>
              <Text style={[styles.orderMeta, { color: colors.textSecondary }]}>Customer: {order.customer_name || 'Customer'}</Text>
              {order.items?.length ? (
                <Text style={[styles.orderMeta, { color: colors.textSecondary }]}>Items: {order.items.map((item) => `${item.products?.name || 'Item'} ×${item.quantity}`).join(', ')}</Text>
              ) : null}
              <Text style={[styles.orderMeta, { color: colors.textSecondary }]}>Amount: {formatCurrency(order.total_amount)}</Text>
              <Text style={[styles.orderMeta, { color: colors.textSecondary }]}>Date: {new Date(order.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
              <Text style={[styles.orderMeta, { color: Colors.primary, fontWeight: '700', marginTop: 6 }]}>View order & customer details ›</Text>
              </TouchableOpacity>
              {String(order.status).toLowerCase() === 'refund_requested' ? (
                <View style={{ backgroundColor: `${Colors.warning}20`, borderRadius: BorderRadius.md, padding: 10, marginBottom: 8 }}>
                  <Text style={{ color: Colors.warning, fontWeight: '700' }}>Customer requested a refund</Text>
                  <Text style={{ color: colors.textSecondary, marginTop: 2, fontSize: FontSizes.sm }}>Pay the customer back yourself (refunds are manual), then tap Refunded below, or decline it with a reason.</Text>
                  {(order as any).refund_reason ? <Text style={{ color: colors.text, marginTop: 4, fontSize: FontSizes.sm }}>Reason: {(order as any).refund_reason}</Text> : null}
                  {Array.isArray((order as any).refund_evidence_urls) && (order as any).refund_evidence_urls.length > 0 ? (
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                      {(order as any).refund_evidence_urls.map((u: string) => (
                        <Image key={u} source={{ uri: u }} style={{ width: 64, height: 64, borderRadius: 8 }} />
                      ))}
                    </View>
                  ) : null}
                  <TouchableOpacity onPress={() => setDeclineOrder(order)} style={{ marginTop: 8, alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: Colors.error }}>
                    <Text style={{ color: Colors.error, fontWeight: '700' }}>Decline refund</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
              <View style={styles.actionsRow}>
                {STATUS_OPTIONS.map((status) => {
                  const active = statusLabel(order.status) === status;
                  return (
                  <TouchableOpacity key={status} testID={`order-${order.id}-status-${status.toLowerCase()}`} style={[styles.actionChip, { backgroundColor: colors.surfaceLight, borderColor: colors.border }, active && { backgroundColor: Colors.primary, borderColor: Colors.primary }]} onPress={() => handleStatusChange(order, status)} disabled={updatingId === order.id || active}>
                    <Text style={[styles.actionText, { color: colors.textSecondary }, active && { color: '#fff' }]}>{status}</Text>
                  </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))}
        </ScrollView>
      )}
      <ReasonModal
        visible={!!declineOrder}
        title="Decline refund"
        message="The customer will see your reason. They can still contact support if they disagree."
        confirmLabel="Decline"
        chips={['Item was delivered as described', 'Return window has passed', 'Item was used or opened']}
        busy={updatingId != null}
        onCancel={() => setDeclineOrder(null)}
        onConfirm={submitDecline}
      />
      <ReasonModal
        visible={!!refundedOrder}
        title="Mark as refunded"
        message="Enter the transfer reference or receipt number of the refund you sent. The buyer and support can use it to verify the payment."
        confirmLabel="Mark refunded"
        label="Transfer reference"
        placeholder="e.g. bank transfer reference"
        minLength={4}
        busy={updatingId != null}
        onCancel={() => setRefundedOrder(null)}
        onConfirm={submitRefunded}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  title: { fontSize: FontSizes.lg, fontWeight: 'bold' },
  centerState: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.sm },
  emptyText: { fontSize: FontSizes.sm },
  content: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl },
  card: { borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.sm },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  orderId: { fontSize: FontSizes.sm, fontWeight: '700' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: BorderRadius.full },
  statusText: { fontSize: FontSizes.xs, fontWeight: '700' },
  orderMeta: { fontSize: FontSizes.xs, marginTop: 2 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: Spacing.sm },
  actionChip: { paddingHorizontal: 8, paddingVertical: 6, borderRadius: BorderRadius.full, borderWidth: 1 },
  actionChipActive: {},
  actionText: { fontSize: 11, fontWeight: '600' },
  actionTextActive: {},
});
