import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { TextInput, Button, useTheme, Text, SegmentedButtons, Divider } from 'react-native-paper';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { RootStackParamList } from '../../navigation/AppNavigator';
import { createExpense, updateExpense, getExpenseById, deleteExpense } from '../../db/repositories/expenseRepository';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type RouteProps = RouteProp<RootStackParamList, 'ExpenseForm'>;

const expenseSchema = z.object({
  reason: z.string().min(1, 'El motivo es requerido'),
  amount: z.string().min(1, 'El monto es requerido'),
  expense_date: z.string().min(1, 'La fecha es requerida'),
  payment_method: z.enum(['cash', 'transfer', 'other']),
  comments: z.string().optional(),
});

type ExpenseFormData = z.infer<typeof expenseSchema>;

export default function ExpenseFormScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProps>();
  const { expenseId } = route.params || {};
  const [isLoading, setIsLoading] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ExpenseFormData>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      reason: '',
      amount: '',
      expense_date: new Date().toISOString().split('T')[0],
      payment_method: 'cash',
      comments: '',
    },
  });

  useEffect(() => {
    if (expenseId) {
      loadExpense();
    }
  }, [expenseId]);

  const loadExpense = async () => {
    if (!expenseId) return;
    try {
      const expense = await getExpenseById(expenseId);
      if (expense) {
        reset({
          reason: expense.reason,
          amount: expense.amount.toString(),
          expense_date: expense.expense_date,
          payment_method: expense.payment_method,
          comments: expense.comments || '',
        });
      }
    } catch (error) {
      console.error('Error loading expense:', error);
      Alert.alert('Error', 'No se pudo cargar el gasto');
    }
  };

  const onSubmit = async (data: ExpenseFormData) => {
    setIsLoading(true);
    try {
      const expenseData = {
        reason: data.reason,
        amount: parseFloat(data.amount),
        expense_date: data.expense_date,
        payment_method: data.payment_method,
        comments: data.comments || undefined,
        status: 'active' as const,
      };

      if (expenseId) {
        await updateExpense(expenseId, expenseData);
      } else {
        await createExpense(expenseData);
      }

      navigation.goBack();
    } catch (error) {
      console.error('Error saving expense:', error);
      Alert.alert('Error', 'No se pudo guardar el gasto');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = () => {
    if (!expenseId) return;
    
    Alert.alert(
      'Eliminar Gasto',
      'Esta seguro que desea eliminar este gasto?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteExpense(expenseId);
              navigation.goBack();
            } catch (error) {
              Alert.alert('Error', 'No se pudo eliminar el gasto');
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.form}>
        <Controller
          control={control}
          name="reason"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Motivo del Gasto *"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              error={!!errors.reason}
              style={styles.input}
              placeholder="Ej: Combustible, Mantenimiento, etc."
            />
          )}
        />
        {errors.reason && <Text style={styles.errorText}>{errors.reason.message}</Text>}

        <Controller
          control={control}
          name="expense_date"
          render={({ field: { onChange, value } }) => (
            <TextInput
              label="Fecha del Gasto *"
              value={value}
              onChangeText={onChange}
              mode="outlined"
              placeholder="YYYY-MM-DD"
              error={!!errors.expense_date}
              style={styles.input}
              left={<TextInput.Icon icon="calendar" />}
            />
          )}
        />
        {errors.expense_date && (
          <Text style={styles.errorText}>{errors.expense_date.message}</Text>
        )}

        <Controller
          control={control}
          name="amount"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Monto (S/) *"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              keyboardType="decimal-pad"
              error={!!errors.amount}
              left={<TextInput.Affix text="S/" />}
              style={styles.input}
            />
          )}
        />
        {errors.amount && <Text style={styles.errorText}>{errors.amount.message}</Text>}

        <Divider style={styles.divider} />

        <Text variant="labelLarge" style={styles.label}>Metodo de Pago</Text>
        <Controller
          control={control}
          name="payment_method"
          render={({ field: { onChange, value } }) => (
            <SegmentedButtons
              value={value}
              onValueChange={onChange}
              buttons={[
                { value: 'cash', label: 'Efectivo' },
                { value: 'transfer', label: 'Transferencia' },
                { value: 'other', label: 'Otro' },
              ]}
              style={styles.segmented}
            />
          )}
        />

        <Controller
          control={control}
          name="comments"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Comentarios (opcional)"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              multiline
              numberOfLines={3}
              style={styles.input}
            />
          )}
        />

        <Button
          mode="contained"
          onPress={handleSubmit(onSubmit)}
          loading={isLoading}
          disabled={isLoading}
          style={styles.button}
        >
          {expenseId ? 'Actualizar' : 'Registrar Gasto'}
        </Button>

        {expenseId && (
          <Button
            mode="outlined"
            onPress={handleDelete}
            textColor={theme.colors.error}
            style={styles.deleteButton}
          >
            Eliminar Gasto
          </Button>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  form: {
    padding: 16,
  },
  label: {
    marginBottom: 8,
  },
  input: {
    marginBottom: 12,
  },
  divider: {
    marginVertical: 16,
  },
  segmented: {
    marginBottom: 16,
  },
  button: {
    marginTop: 16,
    paddingVertical: 4,
  },
  deleteButton: {
    marginTop: 12,
  },
  errorText: {
    color: 'red',
    fontSize: 12,
    marginTop: -8,
    marginBottom: 8,
    marginLeft: 4,
  },
});
