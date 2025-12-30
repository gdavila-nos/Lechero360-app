import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { TextInput, Button, useTheme, Text, List, Divider } from 'react-native-paper';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { RootStackParamList } from '../../navigation/AppNavigator';
import { Provider } from '../../types';
import { createScheduledPayment, getScheduledPaymentById } from '../../db/repositories/paymentRepository';
import { getActiveProviders, getProviderById } from '../../db/repositories/providerRepository';
import { getTotalAmountByProvider } from '../../db/repositories/collectionRepository';
import { getTotalPaidByProvider } from '../../db/repositories/paymentRepository';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type RouteProps = RouteProp<RootStackParamList, 'SchedulePaymentForm'>;

const schedulePaymentSchema = z.object({
  provider_id: z.string().min(1, 'Seleccione un proveedor'),
  scheduled_date: z.string().min(1, 'La fecha es requerida'),
  amount: z.string().min(1, 'El monto es requerido'),
  notes: z.string().optional(),
});

type SchedulePaymentFormData = z.infer<typeof schedulePaymentSchema>;

export default function SchedulePaymentFormScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProps>();
  const { scheduledPaymentId, providerId: initialProviderId } = route.params || {};
  
  const [isLoading, setIsLoading] = useState(false);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [showProviderList, setShowProviderList] = useState(false);
  const [providerBalance, setProviderBalance] = useState(0);

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<SchedulePaymentFormData>({
    resolver: zodResolver(schedulePaymentSchema),
    defaultValues: {
      provider_id: initialProviderId || '',
      scheduled_date: '',
      amount: '',
      notes: '',
    },
  });

  useEffect(() => {
    loadProviders();
    if (scheduledPaymentId) {
      loadScheduledPayment();
    } else if (initialProviderId) {
      loadInitialProvider();
    }
  }, [scheduledPaymentId, initialProviderId]);

  useEffect(() => {
    if (selectedProvider) {
      loadProviderBalance(selectedProvider.id);
    }
  }, [selectedProvider]);

  const loadProviders = async () => {
    try {
      const data = await getActiveProviders();
      setProviders(data);
    } catch (error) {
      console.error('Error loading providers:', error);
    }
  };

  const loadInitialProvider = async () => {
    if (!initialProviderId) return;
    try {
      const provider = await getProviderById(initialProviderId);
      if (provider) {
        setSelectedProvider(provider);
        setValue('provider_id', provider.id);
      }
    } catch (error) {
      console.error('Error loading provider:', error);
    }
  };

  const loadScheduledPayment = async () => {
    if (!scheduledPaymentId) return;
    try {
      const scheduled = await getScheduledPaymentById(scheduledPaymentId);
      if (scheduled) {
        const provider = await getProviderById(scheduled.provider_id);
        setSelectedProvider(provider);
        reset({
          provider_id: scheduled.provider_id,
          scheduled_date: scheduled.scheduled_date,
          amount: scheduled.amount.toString(),
          notes: scheduled.notes || '',
        });
      }
    } catch (error) {
      console.error('Error loading scheduled payment:', error);
    }
  };

  const loadProviderBalance = async (providerId: string) => {
    try {
      const [totalAmount, totalPaid] = await Promise.all([
        getTotalAmountByProvider(providerId),
        getTotalPaidByProvider(providerId),
      ]);
      setProviderBalance(totalAmount - totalPaid);
    } catch (error) {
      console.error('Error loading provider balance:', error);
    }
  };

  const selectProvider = (provider: Provider) => {
    setSelectedProvider(provider);
    setValue('provider_id', provider.id);
    setShowProviderList(false);
  };

  const onSubmit = async (data: SchedulePaymentFormData) => {
    setIsLoading(true);
    try {
      const scheduledPaymentData = {
        provider_id: data.provider_id,
        scheduled_date: data.scheduled_date,
        amount: parseFloat(data.amount),
        status: 'pending' as const,
        notes: data.notes || undefined,
      };

      await createScheduledPayment(scheduledPaymentData);
      navigation.goBack();
    } catch (error) {
      console.error('Error saving scheduled payment:', error);
      Alert.alert('Error', 'No se pudo programar el pago');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.form}>
        <Text variant="labelLarge" style={styles.label}>Proveedor *</Text>
        <Button
          mode="outlined"
          onPress={() => setShowProviderList(!showProviderList)}
          style={styles.providerButton}
          contentStyle={styles.providerButtonContent}
        >
          {selectedProvider
            ? `${selectedProvider.name} ${selectedProvider.lastname}`
            : 'Seleccionar proveedor'}
        </Button>
        {errors.provider_id && (
          <Text style={styles.errorText}>{errors.provider_id.message}</Text>
        )}

        {showProviderList && (
          <View style={[styles.providerList, { backgroundColor: theme.colors.surface }]}>
            {providers.map((provider) => (
              <List.Item
                key={provider.id}
                title={`${provider.name} ${provider.lastname}`}
                onPress={() => selectProvider(provider)}
                style={styles.providerItem}
              />
            ))}
          </View>
        )}

        {selectedProvider && (
          <View style={[styles.balanceContainer, { backgroundColor: theme.colors.tertiaryContainer }]}>
            <Text variant="bodyMedium">Saldo pendiente del proveedor:</Text>
            <Text variant="titleLarge" style={{ color: theme.colors.tertiary, fontWeight: 'bold' }}>
              S/ {providerBalance.toFixed(2)}
            </Text>
            <Button
              mode="text"
              compact
              onPress={() => setValue('amount', providerBalance.toString())}
            >
              Usar saldo completo
            </Button>
          </View>
        )}

        <Divider style={styles.divider} />

        <Controller
          control={control}
          name="scheduled_date"
          render={({ field: { onChange, value } }) => (
            <TextInput
              label="Fecha Programada *"
              value={value}
              onChangeText={onChange}
              mode="outlined"
              placeholder="YYYY-MM-DD"
              error={!!errors.scheduled_date}
              style={styles.input}
              left={<TextInput.Icon icon="calendar" />}
            />
          )}
        />
        {errors.scheduled_date && (
          <Text style={styles.errorText}>{errors.scheduled_date.message}</Text>
        )}

        <Controller
          control={control}
          name="amount"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Monto a Pagar (S/) *"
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

        <Controller
          control={control}
          name="notes"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Notas (opcional)"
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
          Programar Pago
        </Button>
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
  providerButton: {
    marginBottom: 8,
  },
  providerButtonContent: {
    justifyContent: 'flex-start',
    paddingVertical: 8,
  },
  providerList: {
    borderRadius: 8,
    marginBottom: 16,
    maxHeight: 200,
  },
  providerItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  balanceContainer: {
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
    alignItems: 'center',
  },
  divider: {
    marginVertical: 16,
  },
  button: {
    marginTop: 16,
    paddingVertical: 4,
  },
  errorText: {
    color: 'red',
    fontSize: 12,
    marginTop: -8,
    marginBottom: 8,
    marginLeft: 4,
  },
});
