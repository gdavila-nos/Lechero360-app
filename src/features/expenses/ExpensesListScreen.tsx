import React, { useEffect, useState, useCallback } from 'react';
import { View, StyleSheet, FlatList, RefreshControl } from 'react-native';
import { FAB, Card, Text, Chip, useTheme, Searchbar } from 'react-native-paper';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/AppNavigator';
import { Expense } from '../../types';
import { getAllExpenses, getTotalExpenses } from '../../db/repositories/expenseRepository';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function ExpensesListScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [filteredExpenses, setFilteredExpenses] = useState<Expense[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [totalExpenses, setTotalExpenses] = useState(0);

  const loadExpenses = async () => {
    try {
      const [data, total] = await Promise.all([
        getAllExpenses(),
        getTotalExpenses(),
      ]);
      setExpenses(data);
      setFilteredExpenses(data);
      setTotalExpenses(total);
    } catch (error) {
      console.error('Error loading expenses:', error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadExpenses();
    }, [])
  );

  useEffect(() => {
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      const filtered = expenses.filter(
        (e) =>
          e.reason.toLowerCase().includes(query) ||
          e.expense_date.includes(query)
      );
      setFilteredExpenses(filtered);
    } else {
      setFilteredExpenses(expenses);
    }
  }, [searchQuery, expenses]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadExpenses();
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

  const renderExpense = ({ item }: { item: Expense }) => (
    <Card
      style={styles.card}
      onPress={() => navigation.navigate('ExpenseForm', { expenseId: item.id })}
    >
      <Card.Content>
        <View style={styles.cardHeader}>
          <View style={styles.cardInfo}>
            <Text variant="titleMedium" style={styles.reason}>
              {item.reason}
            </Text>
            <Text variant="bodySmall" style={styles.date}>
              {formatDate(item.expense_date)}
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
          <Chip compact style={styles.methodChip}>
            {item.payment_method === 'cash' ? 'Efectivo' : item.payment_method === 'transfer' ? 'Transferencia' : 'Otro'}
          </Chip>
          <Text variant="titleLarge" style={[styles.amount, { color: theme.colors.error }]}>
            - S/ {item.amount.toFixed(2)}
          </Text>
        </View>
        {item.comments && (
          <Text variant="bodySmall" style={styles.comments} numberOfLines={2}>
            {item.comments}
          </Text>
        )}
      </Card.Content>
    </Card>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.totalContainer, { backgroundColor: theme.colors.errorContainer }]}>
        <Text variant="bodyMedium">Total de gastos:</Text>
        <Text variant="headlineMedium" style={{ color: theme.colors.error, fontWeight: 'bold' }}>
          S/ {totalExpenses.toFixed(2)}
        </Text>
      </View>

      <Searchbar
        placeholder="Buscar gasto..."
        onChangeText={setSearchQuery}
        value={searchQuery}
        style={styles.searchbar}
      />

      <FlatList
        data={filteredExpenses}
        renderItem={renderExpense}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text variant="bodyLarge" style={styles.emptyText}>
              No hay gastos registrados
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
        onPress={() => navigation.navigate('ExpenseForm', {})}
        color={theme.colors.onPrimary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  totalContainer: {
    padding: 16,
    margin: 16,
    marginBottom: 0,
    borderRadius: 8,
    alignItems: 'center',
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
  reason: {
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
    alignItems: 'center',
    marginTop: 12,
  },
  methodChip: {
    height: 24,
  },
  amount: {
    fontWeight: 'bold',
  },
  comments: {
    marginTop: 8,
    opacity: 0.7,
    fontStyle: 'italic',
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
