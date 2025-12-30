import React, { useEffect, useState, useCallback } from 'react';
import { View, StyleSheet, FlatList, RefreshControl } from 'react-native';
import { FAB, Card, Text, Chip, useTheme, Searchbar } from 'react-native-paper';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/AppNavigator';
import { Collection, Provider } from '../../types';
import { getAllCollections } from '../../db/repositories/collectionRepository';
import { getProviderById } from '../../db/repositories/providerRepository';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface CollectionWithProvider extends Collection {
  providerName?: string;
}

export default function CollectionsListScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const [collections, setCollections] = useState<CollectionWithProvider[]>([]);
  const [filteredCollections, setFilteredCollections] = useState<CollectionWithProvider[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadCollections = async () => {
    try {
      const data = await getAllCollections();
      const collectionsWithProviders = await Promise.all(
        data.map(async (collection) => {
          const provider = await getProviderById(collection.provider_id);
          return {
            ...collection,
            providerName: provider ? `${provider.name} ${provider.lastname}` : 'Desconocido',
          };
        })
      );
      setCollections(collectionsWithProviders);
      setFilteredCollections(collectionsWithProviders);
    } catch (error) {
      console.error('Error loading collections:', error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadCollections();
    }, [])
  );

  useEffect(() => {
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      const filtered = collections.filter(
        (c) =>
          c.providerName?.toLowerCase().includes(query) ||
          c.collection_date.includes(query)
      );
      setFilteredCollections(filtered);
    } else {
      setFilteredCollections(collections);
    }
  }, [searchQuery, collections]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadCollections();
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

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const renderCollection = ({ item }: { item: CollectionWithProvider }) => (
    <Card
      style={styles.card}
      onPress={() => navigation.navigate('CollectionForm', { collectionId: item.id })}
    >
      <Card.Content>
        <View style={styles.cardHeader}>
          <View style={styles.cardInfo}>
            <Text variant="titleMedium" style={styles.providerName}>
              {item.providerName}
            </Text>
            <Text variant="bodySmall" style={styles.date}>
              {formatDate(item.collection_date)}
            </Text>
          </View>
          <Chip
            compact
            style={[styles.syncChip, { backgroundColor: getSyncStatusColor(item.sync_status) + '20' }]}
            textStyle={{ color: getSyncStatusColor(item.sync_status), fontSize: 10 }}
          >
            {item.sync_status === 'synced' ? 'Sincronizado' : item.sync_status === 'pending' ? 'Pendiente' : 'Error'}
          </Chip>
        </View>
        <View style={styles.cardFooter}>
          <View style={styles.litersContainer}>
            <Text variant="headlineSmall" style={[styles.liters, { color: theme.colors.primary }]}>
              {item.liters.toFixed(1)}
            </Text>
            <Text variant="bodySmall" style={styles.litersLabel}>litros</Text>
          </View>
          <View style={styles.amountContainer}>
            <Text variant="bodySmall" style={styles.priceLabel}>
              @ S/ {item.price_per_liter.toFixed(2)}/L
            </Text>
            <Text variant="titleMedium" style={styles.amount}>
              S/ {item.amount.toFixed(2)}
            </Text>
          </View>
        </View>
      </Card.Content>
    </Card>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Searchbar
        placeholder="Buscar por proveedor o fecha..."
        onChangeText={setSearchQuery}
        value={searchQuery}
        style={styles.searchbar}
      />

      <FlatList
        data={filteredCollections}
        renderItem={renderCollection}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text variant="bodyLarge" style={styles.emptyText}>
              No hay recolecciones registradas
            </Text>
            <Text variant="bodySmall" style={styles.emptySubtext}>
              Toca el boton + para agregar una
            </Text>
          </View>
        }
      />

      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        onPress={() => navigation.navigate('CollectionForm', {})}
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
  providerName: {
    fontWeight: 'bold',
  },
  date: {
    opacity: 0.7,
    marginTop: 2,
  },
  syncChip: {
    height: 20,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 12,
  },
  litersContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  liters: {
    fontWeight: 'bold',
  },
  litersLabel: {
    marginLeft: 4,
    opacity: 0.7,
  },
  amountContainer: {
    alignItems: 'flex-end',
  },
  priceLabel: {
    opacity: 0.6,
    fontSize: 11,
  },
  amount: {
    fontWeight: '600',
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
