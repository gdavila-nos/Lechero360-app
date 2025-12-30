import React, { useEffect, useState, useCallback } from 'react';
import { View, StyleSheet, FlatList, RefreshControl } from 'react-native';
import { FAB, Card, Text, Chip, Searchbar, useTheme, IconButton } from 'react-native-paper';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/AppNavigator';
import { Provider } from '../../types';
import { getAllProviders } from '../../db/repositories/providerRepository';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function ProvidersListScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [filteredProviders, setFilteredProviders] = useState<Provider[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadProviders = async () => {
    try {
      const data = await getAllProviders();
      setProviders(data);
      setFilteredProviders(data);
    } catch (error) {
      console.error('Error loading providers:', error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadProviders();
    }, [])
  );

  useEffect(() => {
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      const filtered = providers.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.lastname.toLowerCase().includes(query) ||
          p.phone?.toLowerCase().includes(query)
      );
      setFilteredProviders(filtered);
    } else {
      setFilteredProviders(providers);
    }
  }, [searchQuery, providers]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadProviders();
    setRefreshing(false);
  };

  const getSyncStatusColor = (status: string) => {
    switch (status) {
      case 'synced':
        return theme.colors.primary;
      case 'pending':
        return theme.colors.tertiary;
      case 'error':
        return theme.colors.error;
      default:
        return theme.colors.outline;
    }
  };

  const renderProvider = ({ item }: { item: Provider }) => (
    <Card
      style={styles.card}
      onPress={() => navigation.navigate('ProviderDetail', { providerId: item.id })}
    >
      <Card.Content>
        <View style={styles.cardHeader}>
          <View style={styles.cardInfo}>
            <Text variant="titleMedium" style={styles.providerName}>
              {item.name} {item.lastname}
            </Text>
            {item.phone && (
              <Text variant="bodySmall" style={styles.phone}>
                {item.phone}
              </Text>
            )}
          </View>
          <View style={styles.cardActions}>
            <Chip
              compact
              style={[styles.syncChip, { backgroundColor: getSyncStatusColor(item.sync_status) + '20' }]}
              textStyle={{ color: getSyncStatusColor(item.sync_status), fontSize: 10 }}
            >
              {item.sync_status === 'synced' ? 'Sincronizado' : item.sync_status === 'pending' ? 'Pendiente' : 'Error'}
            </Chip>
          </View>
        </View>
        <View style={styles.cardFooter}>
          <Text variant="bodyMedium" style={styles.price}>
            S/ {item.price_per_liter.toFixed(2)} / litro
          </Text>
          <Chip
            compact
            style={[
              styles.statusChip,
              { backgroundColor: item.status === 'active' ? theme.colors.primaryContainer : theme.colors.errorContainer },
            ]}
          >
            {item.status === 'active' ? 'Activo' : 'Inactivo'}
          </Chip>
        </View>
      </Card.Content>
    </Card>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Searchbar
        placeholder="Buscar proveedor..."
        onChangeText={setSearchQuery}
        value={searchQuery}
        style={styles.searchbar}
      />

      <FlatList
        data={filteredProviders}
        renderItem={renderProvider}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text variant="bodyLarge" style={styles.emptyText}>
              No hay proveedores registrados
            </Text>
            <Text variant="bodySmall" style={styles.emptySubtext}>
              Toca el boton + para agregar uno
            </Text>
          </View>
        }
      />

      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        onPress={() => navigation.navigate('ProviderForm', {})}
        color={theme.colors.onPrimary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchbar: {
    margin: 16,
    marginBottom: 8,
  },
  list: {
    padding: 16,
    paddingTop: 8,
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
  cardActions: {
    alignItems: 'flex-end',
  },
  providerName: {
    fontWeight: 'bold',
  },
  phone: {
    opacity: 0.7,
    marginTop: 2,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  price: {
    fontWeight: '600',
  },
  statusChip: {
    height: 24,
  },
  syncChip: {
    height: 20,
    marginBottom: 4,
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
  emptySubtext: {
    opacity: 0.5,
    marginTop: 4,
  },
});
