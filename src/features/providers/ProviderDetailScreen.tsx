import React, { useEffect, useState, useCallback } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { Card, Text, Button, Chip, Divider, useTheme, IconButton, List } from 'react-native-paper';
import { useNavigation, useRoute, RouteProp, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/AppNavigator';
import { Provider, Collection, Payment } from '../../types';
import { getProviderById, deleteProvider } from '../../db/repositories/providerRepository';
import { getCollectionsByProvider, getTotalLitersByProvider, getTotalAmountByProvider } from '../../db/repositories/collectionRepository';
import { getPaymentsByProvider, getTotalPaidByProvider } from '../../db/repositories/paymentRepository';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type RouteProps = RouteProp<RootStackParamList, 'ProviderDetail'>;

export default function ProviderDetailScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProps>();
  const { providerId } = route.params;

  const [provider, setProvider] = useState<Provider | null>(null);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [stats, setStats] = useState({
    totalLiters: 0,
    totalAmount: 0,
    totalPaid: 0,
    balance: 0,
  });

  const loadData = async () => {
    try {
      const [providerData, collectionsData, paymentsData, totalLiters, totalAmount, totalPaid] = await Promise.all([
        getProviderById(providerId),
        getCollectionsByProvider(providerId),
        getPaymentsByProvider(providerId),
        getTotalLitersByProvider(providerId),
        getTotalAmountByProvider(providerId),
        getTotalPaidByProvider(providerId),
      ]);

      setProvider(providerData);
      setCollections(collectionsData.slice(0, 5)); // Last 5
      setPayments(paymentsData.slice(0, 5)); // Last 5
      setStats({
        totalLiters,
        totalAmount,
        totalPaid,
        balance: totalAmount - totalPaid,
      });
    } catch (error) {
      console.error('Error loading provider data:', error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [providerId])
  );

  const handleDelete = () => {
    Alert.alert(
      'Eliminar Proveedor',
      'Esta seguro que desea eliminar este proveedor? Esta accion no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteProvider(providerId);
              navigation.goBack();
            } catch (error) {
              Alert.alert('Error', 'No se pudo eliminar el proveedor');
            }
          },
        },
      ]
    );
  };

  if (!provider) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text>Cargando...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Card style={styles.card}>
        <Card.Content>
          <View style={styles.header}>
            <View>
              <Text variant="headlineSmall" style={styles.name}>
                {provider.name} {provider.lastname}
              </Text>
              {provider.maternal_lastname && (
                <Text variant="bodyMedium" style={styles.maternalLastname}>
                  {provider.maternal_lastname}
                </Text>
              )}
            </View>
            <Chip
              style={[
                styles.statusChip,
                { backgroundColor: provider.status === 'active' ? theme.colors.primaryContainer : theme.colors.errorContainer },
              ]}
            >
              {provider.status === 'active' ? 'Activo' : 'Inactivo'}
            </Chip>
          </View>

          <Divider style={styles.divider} />

          {provider.phone && (
            <View style={styles.infoRow}>
              <Text variant="bodyMedium" style={styles.label}>Telefono:</Text>
              <Text variant="bodyMedium">{provider.phone}</Text>
            </View>
          )}
          {provider.email && (
            <View style={styles.infoRow}>
              <Text variant="bodyMedium" style={styles.label}>Email:</Text>
              <Text variant="bodyMedium">{provider.email}</Text>
            </View>
          )}
          {provider.address && (
            <View style={styles.infoRow}>
              <Text variant="bodyMedium" style={styles.label}>Direccion:</Text>
              <Text variant="bodyMedium">{provider.address}</Text>
            </View>
          )}
          {provider.document_number && (
            <View style={styles.infoRow}>
              <Text variant="bodyMedium" style={styles.label}>
                {provider.document_type?.toUpperCase()}:
              </Text>
              <Text variant="bodyMedium">{provider.document_number}</Text>
            </View>
          )}
          <View style={styles.infoRow}>
            <Text variant="bodyMedium" style={styles.label}>Precio/Litro:</Text>
            <Text variant="bodyMedium" style={styles.price}>
              S/ {provider.price_per_liter.toFixed(2)}
            </Text>
          </View>
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.sectionTitle}>Resumen</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Text variant="headlineSmall" style={{ color: theme.colors.primary }}>
                {stats.totalLiters.toFixed(1)}
              </Text>
              <Text variant="bodySmall">Litros totales</Text>
            </View>
            <View style={styles.statItem}>
              <Text variant="headlineSmall" style={{ color: theme.colors.tertiary }}>
                S/ {stats.totalAmount.toFixed(2)}
              </Text>
              <Text variant="bodySmall">Total adeudado</Text>
            </View>
            <View style={styles.statItem}>
              <Text variant="headlineSmall" style={{ color: theme.colors.secondary }}>
                S/ {stats.totalPaid.toFixed(2)}
              </Text>
              <Text variant="bodySmall">Total pagado</Text>
            </View>
            <View style={styles.statItem}>
              <Text
                variant="headlineSmall"
                style={{ color: stats.balance > 0 ? theme.colors.error : theme.colors.primary }}
              >
                S/ {stats.balance.toFixed(2)}
              </Text>
              <Text variant="bodySmall">Saldo pendiente</Text>
            </View>
          </View>
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content>
          <View style={styles.sectionHeader}>
            <Text variant="titleMedium">Ultimas Recolecciones</Text>
            <Button
              mode="text"
              compact
              onPress={() => navigation.navigate('CollectionForm', { providerId })}
            >
              + Nueva
            </Button>
          </View>
          {collections.length === 0 ? (
            <Text style={styles.emptyText}>No hay recolecciones registradas</Text>
          ) : (
            collections.map((collection) => (
              <List.Item
                key={collection.id}
                title={`${collection.liters} litros`}
                description={new Date(collection.collection_date).toLocaleDateString()}
                right={() => <Text>S/ {collection.amount.toFixed(2)}</Text>}
              />
            ))
          )}
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content>
          <View style={styles.sectionHeader}>
            <Text variant="titleMedium">Ultimos Pagos</Text>
            <Button
              mode="text"
              compact
              onPress={() => navigation.navigate('PaymentForm', { providerId })}
            >
              + Nuevo
            </Button>
          </View>
          {payments.length === 0 ? (
            <Text style={styles.emptyText}>No hay pagos registrados</Text>
          ) : (
            payments.map((payment) => (
              <List.Item
                key={payment.id}
                title={`S/ ${payment.amount_paid.toFixed(2)}`}
                description={new Date(payment.payment_date).toLocaleDateString()}
                right={() => (
                  <Chip compact>{payment.status === 'completed' ? 'Completo' : 'Parcial'}</Chip>
                )}
              />
            ))
          )}
        </Card.Content>
      </Card>

      <View style={styles.actions}>
        <Button
          mode="contained"
          onPress={() => navigation.navigate('ProviderForm', { providerId })}
          style={styles.actionButton}
        >
          Editar
        </Button>
        <Button
          mode="outlined"
          onPress={() => navigation.navigate('SchedulePaymentForm', { providerId })}
          style={styles.actionButton}
        >
          Programar Pago
        </Button>
        <Button
          mode="outlined"
          onPress={handleDelete}
          textColor={theme.colors.error}
          style={styles.actionButton}
        >
          Eliminar
        </Button>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    margin: 16,
    marginBottom: 0,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  name: {
    fontWeight: 'bold',
  },
  maternalLastname: {
    opacity: 0.7,
  },
  statusChip: {
    height: 28,
  },
  divider: {
    marginVertical: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  label: {
    opacity: 0.7,
  },
  price: {
    fontWeight: 'bold',
  },
  sectionTitle: {
    fontWeight: 'bold',
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  statItem: {
    width: '50%',
    paddingVertical: 8,
  },
  emptyText: {
    opacity: 0.5,
    textAlign: 'center',
    paddingVertical: 16,
  },
  actions: {
    padding: 16,
    gap: 12,
  },
  actionButton: {
    marginBottom: 8,
  },
});
