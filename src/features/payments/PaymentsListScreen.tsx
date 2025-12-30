import React, { useEffect, useState, useCallback } from 'react';
import { View, StyleSheet, FlatList, RefreshControl } from 'react-native';
import { FAB, Card, Text, Chip, useTheme, Searchbar, SegmentedButtons } from 'react-native-paper';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/AppNavigator';
import { Payment, ScheduledPayment, Provider } from '../../types';
import { getAllPayments, getPendingScheduledPayments } from '../../db/repositories/paymentRepository';
import { getProviderById } from '../../db/repositories/providerRepository';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface PaymentWithProvider extends Payment {
  providerName?: string;
}

interface ScheduledPaymentWithProvider extends ScheduledPayment {
  providerName?: string;
}

export default function PaymentsListScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const [viewMode, setViewMode] = useState<'payments' | 'scheduled'>('payments');
  const [payments, setPayments] = useState<PaymentWithProvider[]>([]);
  const [scheduledPayments, setScheduledPayments] = useState<ScheduledPaymentWithProvider[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const [paymentsData, scheduledData] = await Promise.all([
        getAllPayments(),
        getPendingScheduledPayments(),
      ]);

      const paymentsWithProviders = await Promise.all(
        paymentsData.map(async (payment) => {
          const provider = await getProviderById(payment.provider_id);
          return {
            ...payment,
            providerName: provider ? `${provider.name} ${provider.lastname}` : 'Desconocido',
          };
        })
      );

      const scheduledWithProviders = await Promise.all(
        scheduledData.map(async (scheduled) => {
          const provider = await getProviderById(scheduled.provider_id);
          return {
            ...scheduled,
            providerName: provider ? `${provider.name} ${provider.lastname}` : 'Desconocido',
          };
        })
      );

      setPayments(paymentsWithProviders);
      setScheduledPayments(scheduledWithProviders);
    } catch (error) {
      console.error('Error loading payments:', error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
      case 'paid':
        return theme.colors.primary;
      case 'partial':
      case 'pending':
        return theme.colors.tertiary;
      case 'voided':
      case 'cancelled':
        return theme.colors.error;
      default:
        return theme.colors.outline;
    }
  };

  const renderPayment = ({ item }: { item: PaymentWithProvider }) => (
    <Card
      style={styles.card}
      onPress={() => navigation.navigate('PaymentForm', { paymentId: item.id })}
    >
      <Card.Content>
        <View style={styles.cardHeader}>
          <View style={styles.cardInfo}>
            <Text variant="titleMedium" style={styles.providerName}>
              {item.providerName}
            </Text>
            <Text variant="bodySmall" style={styles.date}>
              {formatDate(item.payment_date)}
            </Text>
          </View>
          <Chip
            compact
            style={[styles.statusChip, { backgroundColor: getStatusColor(item.status) + '20' }]}
            textStyle={{ color: getStatusColor(item.status), fontSize: 10 }}
          >
            {item.status === 'completed' ? 'Completo' : item.status === 'partial' ? 'Parcial' : 'Anulado'}
          </Chip>
        </View>
        <View style={styles.cardFooter}>
          <View>
            <Text variant="bodySmall" style={styles.receiptLabel}>
              {item.receipt_number}
            </Text>
            <Text variant="bodySmall" style={styles.paymentMethod}>
              {item.payment_method === 'cash' ? 'Efectivo' : item.payment_method === 'transfer' ? 'Transferencia' : 'Otro'}
            </Text>
          </View>
          <Text variant="headlineSmall" style={[styles.amount, { color: theme.colors.primary }]}>
            S/ {item.amount_paid.toFixed(2)}
          </Text>
        </View>
      </Card.Content>
    </Card>
  );

  const renderScheduledPayment = ({ item }: { item: ScheduledPaymentWithProvider }) => (
    <Card
      style={styles.card}
      onPress={() => navigation.navigate('PaymentForm', { scheduledPaymentId: item.id, providerId: item.provider_id })}
    >
      <Card.Content>
        <View style={styles.cardHeader}>
          <View style={styles.cardInfo}>
            <Text variant="titleMedium" style={styles.providerName}>
              {item.providerName}
            </Text>
            <Text variant="bodySmall" style={styles.date}>
              Programado: {formatDate(item.scheduled_date)}
            </Text>
          </View>
          <Chip
            compact
            style={[styles.statusChip, { backgroundColor: getStatusColor(item.status) + '20' }]}
            textStyle={{ color: getStatusColor(item.status), fontSize: 10 }}
          >
            Pendiente
          </Chip>
        </View>
        <View style={styles.cardFooter}>
          <Text variant="bodySmall" style={styles.notes}>
            {item.notes || 'Sin notas'}
          </Text>
          <Text variant="headlineSmall" style={[styles.amount, { color: theme.colors.tertiary }]}>
            S/ {item.amount.toFixed(2)}
          </Text>
        </View>
      </Card.Content>
    </Card>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <SegmentedButtons
        value={viewMode}
        onValueChange={(value) => setViewMode(value as 'payments' | 'scheduled')}
        buttons={[
          { value: 'payments', label: 'Pagos Realizados' },
          { value: 'scheduled', label: 'Programados' },
        ]}
        style={styles.segmented}
      />

      {viewMode === 'payments' ? (
        <FlatList
          data={payments}
          renderItem={renderPayment}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text variant="bodyLarge" style={styles.emptyText}>
                No hay pagos registrados
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={scheduledPayments}
          renderItem={renderScheduledPayment}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text variant="bodyLarge" style={styles.emptyText}>
                No hay pagos programados
              </Text>
            </View>
          }
        />
      )}

      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        onPress={() => {
          if (viewMode === 'payments') {
            navigation.navigate('PaymentForm', {});
          } else {
            navigation.navigate('SchedulePaymentForm', {});
          }
        }}
        color={theme.colors.onPrimary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  segmented: {
    margin: 16,
  },
  list: {
    padding: 16,
    paddingTop: 0,
  },
  card: {
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardInfo: {
    flex: 1,
  },
  providerName: {
    fontWeight: 'bold',
  },
  date: {
    opacity: 0.7,
    marginTop: 2,
  },
  statusChip: {
    height: 20,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 12,
  },
  receiptLabel: {
    opacity: 0.6,
    fontSize: 11,
  },
  paymentMethod: {
    opacity: 0.7,
  },
  notes: {
    opacity: 0.7,
    flex: 1,
    marginRight: 8,
  },
  amount: {
    fontWeight: 'bold',
  },
  fab: {
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 0,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    opacity: 0.7,
  },
});
