import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { TextInput, Button, useTheme, Text, List, Divider, SegmentedButtons } from 'react-native-paper';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { RootStackParamList } from '../../navigation/AppNavigator';
import { Provider, ScheduledPayment } from '../../types';
import { createPayment, getPaymentById, getScheduledPaymentById } from '../../db/repositories/paymentRepository';
import { getActiveProviders, getProviderById } from '../../db/repositories/providerRepository';
import { getTotalAmountByProvider } from '../../db/repositories/collectionRepository';
import { getTotalPaidByProvider } from '../../db/repositories/paymentRepository';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type RouteProps = RouteProp<RootStackParamList, 'PaymentForm'>;

const paymentSchema = z.object({
  provider_id: z.string().min(1, 'Seleccione un proveedor'),
  payment_date: z.string().min(1, 'La fecha es requerida'),
  amount_total: z.string().min(1, 'El monto total es requerido'),
  discount: z.string().optional(),
  amount_paid: z.string().min(1, 'El monto pagado es requerido'),
  payment_method: z.enum(['cash', 'transfer', 'other']),
  comments: z.string().optional(),
});

type PaymentFormData = z.infer<typeof paymentSchema>;

export default function PaymentFormScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProps>();
  const { paymentId, providerId: initialProviderId, scheduledPaymentId } = route.params || {};
  
  const [isLoading, setIsLoading] = useState(false);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [showProviderList, setShowProviderList] = useState(false);
  const [providerBalance, setProviderBalance] = useState(0);
  const [scheduledPayment, setScheduledPayment] = useState<ScheduledPayment | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<PaymentFormData>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      provider_id: initialProviderId || '',
      payment_date: new Date().toISOString().split('T')[0],
      amount_total: '',
      discount: '0',
      amount_paid: '',
      payment_method: 'cash',
      comments: '',
    },
  });

  const watchAmountTotal = watch('amount_total');
  const watchDiscount = watch('discount');
  const watchAmountPaid = watch('amount_paid');

  const calculateChange = () => {
    const total = parseFloat(watchAmountTotal) || 0;
    const discount = parseFloat(watchDiscount || '0') || 0;
    const paid = parseFloat(watchAmountPaid) || 0;
    const toPay = total - discount;
    return paid - toPay;
  };

  const calculateDebt = () => {
    const total = parseFloat(watchAmountTotal) || 0;
    const discount = parseFloat(watchDiscount || '0') || 0;
    const paid = parseFloat(watchAmountPaid) || 0;
    const toPay = total - discount;
    return Math.max(0, toPay - paid);
  };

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
        setScheduledPayment(scheduled);
        const provider = await getProviderById(scheduled.provider_id);
        if (provider) {
          setSelectedProvider(provider);
          setValue('provider_id', provider.id);
          setValue('amount_total', scheduled.amount.toString());
          setValue('amount_paid', scheduled.amount.toString());
        }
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

  const onSubmit = async (data: PaymentFormData) => {
    setIsLoading(true);
    try {
      const amountTotal = parseFloat(data.amount_total);
      const discount = parseFloat(data.discount || '0');
      const amountPaid = parseFloat(data.amount_paid);
      const amountDebt = calculateDebt();
      const amountChange = Math.max(0, calculateChange());

      const paymentData = {
        scheduled_payment_id: scheduledPaymentId,
        provider_id: data.provider_id,
        payment_date: data.payment_date,
        amount_total: amountTotal,
        discount,
        amount_paid: amountPaid,
        amount_debt: amountDebt,
        amount_change: amountChange,
        payment_method: data.payment_method,
        comments: data.comments || undefined,
        status: amountDebt > 0 ? 'partial' as const : 'completed' as const,
      };

      await createPayment(paymentData);
      navigation.goBack();
    } catch (error) {
      console.error('Error saving payment:', error);
      Alert.alert('Error', 'No se pudo guardar el pago');
    } finally {
      setIsLoading(false);
    }
  };

  const change = calculateChange();
  const debt = calculateDebt();

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.form}>
        <Text variant="labelLarge" style={styles.label}>Proveedor *</Text>
        <Button
          mode="outlined"
          onPress={() => setShowProviderList(!showProviderList)}
          style={styles.providerButton}
          contentStyle={styles.providerButtonContent}
          disabled={!!scheduledPaymentId}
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
              onPress={() => {
                setValue('amount_total', providerBalance.toString());
                setValue('amount_paid', providerBalance.toString());
              }}
            >
              Usar saldo completo
            </Button>
          </View>
        )}

        <Divider style={styles.divider} />

        <Controller
          control={control}
          name="payment_date"
          render={({ field: { onChange, value } }) => (
            <TextInput
              label="Fecha de Pago *"
              value={value}
              onChangeText={onChange}
              mode="outlined"
              placeholder="YYYY-MM-DD"
              error={!!errors.payment_date}
              style={styles.input}
              left={<TextInput.Icon icon="calendar" />}
            />
          )}
        />

        <Controller
          control={control}
          name="amount_total"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Monto Total (S/) *"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              keyboardType="decimal-pad"
              error={!!errors.amount_total}
              left={<TextInput.Affix text="S/" />}
              style={styles.input}
            />
          )}
        />

        <Controller
          control={control}
          name="discount"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Descuento (S/)"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              keyboardType="decimal-pad"
              left={<TextInput.Affix text="S/" />}
              style={styles.input}
            />
          )}
        />

        <Controller
          control={control}
          name="amount_paid"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Monto Pagado (S/) *"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              keyboardType="decimal-pad"
              error={!!errors.amount_paid}
              left={<TextInput.Affix text="S/" />}
              style={styles.input}
            />
          )}
        />

        <View style={styles.calculationsContainer}>
          {change > 0 && (
            <View style={[styles.calcItem, { backgroundColor: theme.colors.primaryContainer }]}>
              <Text variant="bodyMedium">Vuelto:</Text>
              <Text variant="titleMedium" style={{ color: theme.colors.primary, fontWeight: 'bold' }}>
                S/ {change.toFixed(2)}
              </Text>
            </View>
          )}
          {debt > 0 && (
            <View style={[styles.calcItem, { backgroundColor: theme.colors.errorContainer }]}>
              <Text variant="bodyMedium">Deuda restante:</Text>
              <Text variant="titleMedium" style={{ color: theme.colors.error, fontWeight: 'bold' }}>
                S/ {debt.toFixed(2)}
              </Text>
            </View>
          )}
        </View>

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
          Registrar Pago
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
  calculationsContainer: {
    marginBottom: 16,
  },
  calcItem: {
    padding: 12,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  segmented: {
    marginBottom: 16,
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
