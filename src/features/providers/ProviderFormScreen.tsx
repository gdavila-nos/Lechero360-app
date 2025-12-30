import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { TextInput, Button, useTheme, SegmentedButtons, Text } from 'react-native-paper';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { RootStackParamList } from '../../navigation/AppNavigator';
import { createProvider, updateProvider, getProviderById } from '../../db/repositories/providerRepository';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;
type RouteProps = RouteProp<RootStackParamList, 'ProviderForm'>;

const providerSchema = z.object({
  name: z.string().min(1, 'El nombre es requerido'),
  lastname: z.string().min(1, 'El apellido es requerido'),
  maternal_lastname: z.string().optional(),
  email: z.string().email('Email invalido').optional().or(z.literal('')),
  phone: z.string().optional(),
  address: z.string().optional(),
  document_type: z.enum(['dni', 'ruc', 'passport', 'other']).optional(),
  document_number: z.string().optional(),
  price_per_liter: z.string().min(1, 'El precio es requerido'),
  status: z.enum(['active', 'inactive']),
});

type ProviderFormData = z.infer<typeof providerSchema>;

export default function ProviderFormScreen() {
  const theme = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProps>();
  const { providerId } = route.params || {};
  const [isLoading, setIsLoading] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProviderFormData>({
    resolver: zodResolver(providerSchema),
    defaultValues: {
      name: '',
      lastname: '',
      maternal_lastname: '',
      email: '',
      phone: '',
      address: '',
      document_type: 'dni',
      document_number: '',
      price_per_liter: '',
      status: 'active',
    },
  });

  useEffect(() => {
    if (providerId) {
      loadProvider();
    }
  }, [providerId]);

  const loadProvider = async () => {
    if (!providerId) return;
    try {
      const provider = await getProviderById(providerId);
      if (provider) {
        reset({
          name: provider.name,
          lastname: provider.lastname,
          maternal_lastname: provider.maternal_lastname || '',
          email: provider.email || '',
          phone: provider.phone || '',
          address: provider.address || '',
          document_type: provider.document_type || 'dni',
          document_number: provider.document_number || '',
          price_per_liter: provider.price_per_liter.toString(),
          status: provider.status,
        });
      }
    } catch (error) {
      console.error('Error loading provider:', error);
      Alert.alert('Error', 'No se pudo cargar el proveedor');
    }
  };

  const onSubmit = async (data: ProviderFormData) => {
    setIsLoading(true);
    try {
      const providerData = {
        name: data.name,
        lastname: data.lastname,
        maternal_lastname: data.maternal_lastname || undefined,
        email: data.email || undefined,
        phone: data.phone || undefined,
        address: data.address || undefined,
        document_type: data.document_type,
        document_number: data.document_number || undefined,
        price_per_liter: parseFloat(data.price_per_liter),
        status: data.status,
      };

      if (providerId) {
        await updateProvider(providerId, providerData);
      } else {
        await createProvider(providerData);
      }

      navigation.goBack();
    } catch (error) {
      console.error('Error saving provider:', error);
      Alert.alert('Error', 'No se pudo guardar el proveedor');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={styles.form}>
        <Controller
          control={control}
          name="name"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Nombre *"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              error={!!errors.name}
              style={styles.input}
            />
          )}
        />
        {errors.name && <Text style={styles.errorText}>{errors.name.message}</Text>}

        <Controller
          control={control}
          name="lastname"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Apellido Paterno *"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              error={!!errors.lastname}
              style={styles.input}
            />
          )}
        />
        {errors.lastname && <Text style={styles.errorText}>{errors.lastname.message}</Text>}

        <Controller
          control={control}
          name="maternal_lastname"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Apellido Materno"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              style={styles.input}
            />
          )}
        />

        <Controller
          control={control}
          name="phone"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Telefono"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              keyboardType="phone-pad"
              style={styles.input}
            />
          )}
        />

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Email"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              keyboardType="email-address"
              autoCapitalize="none"
              error={!!errors.email}
              style={styles.input}
            />
          )}
        />
        {errors.email && <Text style={styles.errorText}>{errors.email.message}</Text>}

        <Controller
          control={control}
          name="address"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Direccion"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              multiline
              numberOfLines={2}
              style={styles.input}
            />
          )}
        />

        <Text variant="labelLarge" style={styles.sectionLabel}>Documento de Identidad</Text>
        <Controller
          control={control}
          name="document_type"
          render={({ field: { onChange, value } }) => (
            <SegmentedButtons
              value={value || 'dni'}
              onValueChange={onChange}
              buttons={[
                { value: 'dni', label: 'DNI' },
                { value: 'ruc', label: 'RUC' },
                { value: 'passport', label: 'Pasaporte' },
              ]}
              style={styles.segmented}
            />
          )}
        />

        <Controller
          control={control}
          name="document_number"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              label="Numero de Documento"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              mode="outlined"
              keyboardType="numeric"
              style={styles.input}
            />
          )}
        />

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
        {errors.price_per_liter && <Text style={styles.errorText}>{errors.price_per_liter.message}</Text>}

        <Text variant="labelLarge" style={styles.sectionLabel}>Estado</Text>
        <Controller
          control={control}
          name="status"
          render={({ field: { onChange, value } }) => (
            <SegmentedButtons
              value={value}
              onValueChange={onChange}
              buttons={[
                { value: 'active', label: 'Activo' },
                { value: 'inactive', label: 'Inactivo' },
              ]}
              style={styles.segmented}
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
          {providerId ? 'Actualizar' : 'Guardar'}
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
  input: {
    marginBottom: 12,
  },
  sectionLabel: {
    marginTop: 8,
    marginBottom: 8,
  },
  segmented: {
    marginBottom: 16,
  },
  button: {
    marginTop: 24,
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
