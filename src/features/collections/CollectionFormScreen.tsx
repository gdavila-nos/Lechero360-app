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
import { createCollection, updateCollection, getCollectionById } from '../../db/repositories/collectionRepository';
import { getActiveProviders, getProviderById } from '../../db/repositories/providerRepository';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type RouteProps = RouteProp<RootStackParamList, 'CollectionForm'>;

const collectionSchema = z.object({
  provider_id: z.string().min(1, 'Seleccione un proveedor'),
  liters: z.string().min(1, 'Los litros son requeridos'),
  price_per_liter: z.string().min(1, 'El precio es requerido'),
  collection_date: z.string().min(1, 'La fecha es requerida'),
  notes: z.string().optional(),
});

type CollectionFormData = z.infer<typeof collectionSchema>;

export default function CollectionFormScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProps>();
  const { collectionId, providerId: initialProviderId } = route.params || {};
  
  const [isLoading, setIsLoading] = useState(false);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [showProviderList, setShowProviderList] = useState(false);
  const [calculatedAmount, setCalculatedAmount] = useState(0);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CollectionFormData>({
    resolver: zodResolver(collectionSchema),
    defaultValues: {
      provider_id: initialProviderId || '',
      liters: '',
      price_per_liter: '',
      collection_date: new Date().toISOString().split('T')[0],
      notes: '',
    },
  });

  const watchLiters = watch('liters');
  const watchPrice = watch('price_per_liter');

  useEffect(() => {
    loadProviders();
    if (collectionId) {
      loadCollection();
    } else if (initialProviderId) {
      loadInitialProvider();
    }
  }, [collectionId, initialProviderId]);

  useEffect(() => {
    const liters = parseFloat(watchLiters) || 0;
    const price = parseFloat(watchPrice) || 0;
    setCalculatedAmount(liters * price);
  }, [watchLiters, watchPrice]);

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
        setValue('price_per_liter', provider.price_per_liter.toString());
      }
    } catch (error) {
      console.error('Error loading provider:', error);
    }
  };

  const loadCollection = async () => {
    if (!collectionId) return;
    try {
      const collection = await getCollectionById(collectionId);
      if (collection) {
        const provider = await getProviderById(collection.provider_id);
        setSelectedProvider(provider);
        reset({
          provider_id: collection.provider_id,
          liters: collection.liters.toString(),
          price_per_liter: collection.price_per_liter.toString(),
          collection_date: collection.collection_date,
          notes: collection.notes || '',
        });
      }
    } catch (error) {
      console.error('Error loading collection:', error);
      Alert.alert('Error', 'No se pudo cargar la recoleccion');
    }
  };

  const selectProvider = (provider: Provider) => {
    setSelectedProvider(provider);
    setValue('provider_id', provider.id);
    setValue('price_per_liter', provider.price_per_liter.toString());
    setShowProviderList(false);
  };

  const onSubmit = async (data: CollectionFormData) => {
    setIsLoading(true);
    try {
      const collectionData = {
        provider_id: data.provider_id,
        liters: parseFloat(data.liters),
        price_per_liter: parseFloat(data.price_per_liter),
        collection_date: data.collection_date,
        notes: data.notes || undefined,
      };

      if (collectionId) {
        await updateCollection(collectionId, collectionData);
      } else {
        await createCollection(collectionData);
      }

      navigation.goBack();
    } catch (error) {
      console.error('Error saving collection:', error);
      Alert.alert('Error', 'No se pudo guardar la recoleccion');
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
                description={`S/ ${provider.price_per_liter.toFixed(2)} / litro`}
                onPress={() => selectProvider(provider)}
                style={styles.providerItem}
              />
            ))}
            {providers.length === 0 && (
              <Text style={styles.noProviders}>No hay proveedores activos</Text>
            )}
          </View>
        )}

        <Divider style={styles.divider} />

        <Controller
          control={control}
          name="collection_date"
          render={({ field: { onChange, value } }) => (
            <TextInput
              label="Fecha de Recoleccion *"
              value={value}
              onChangeText={onChange}
              mode="outlined"
              placeholder="YYYY-MM-DD"
              error={!!errors.collection_date}
              style={styles.input}
              left={<TextInput.Icon icon="calendar" />}
            />
          )}
        />
        {errors.collection_date && (
          <Text style={styles.errorText}>{errors.collection_date.message}</Text>
        )}

        <Controller
          control={control}
          name="liters"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Litros *"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              keyboardType="decimal-pad"
              error={!!errors.liters}
              style={styles.input}
              left={<TextInput.Icon icon="water" />}
            />
          )}
        />
        {errors.liters && <Text style={styles.errorText}>{errors.liters.message}</Text>}

        <Controller
          control={control}
          name="price_per_liter"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Precio por Litro (S/) *"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              keyboardType="decimal-pad"
              error={!!errors.price_per_liter}
              left={<TextInput.Affix text="S/" />}
              style={styles.input}
            />
          )}
        />
        {errors.price_per_liter && (
          <Text style={styles.errorText}>{errors.price_per_liter.message}</Text>
        )}

        <View style={[styles.totalContainer, { backgroundColor: theme.colors.primaryContainer }]}>
          <Text variant="bodyMedium">Total a pagar:</Text>
          <Text variant="headlineMedium" style={{ color: theme.colors.primary, fontWeight: 'bold' }}>
            S/ {calculatedAmount.toFixed(2)}
          </Text>
        </View>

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
          {collectionId ? 'Actualizar' : 'Registrar Recoleccion'}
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
  noProviders: {
    padding: 16,
    textAlign: 'center',
    opacity: 0.6,
  },
  divider: {
    marginVertical: 16,
  },
  totalContainer: {
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
    alignItems: 'center',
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
