import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useTheme } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

import { useAppStore } from '../stores/appStore';

// Auth Screens
import LoginScreen from '../features/auth/LoginScreen';

// Main Screens
import ProvidersListScreen from '../features/providers/ProvidersListScreen';
import ProviderFormScreen from '../features/providers/ProviderFormScreen';
import ProviderDetailScreen from '../features/providers/ProviderDetailScreen';

import CollectionsListScreen from '../features/collections/CollectionsListScreen';
import CollectionFormScreen from '../features/collections/CollectionFormScreen';

import PaymentsListScreen from '../features/payments/PaymentsListScreen';
import PaymentFormScreen from '../features/payments/PaymentFormScreen';
import SchedulePaymentFormScreen from '../features/payments/SchedulePaymentFormScreen';

import ExpensesListScreen from '../features/expenses/ExpensesListScreen';
import ExpenseFormScreen from '../features/expenses/ExpenseFormScreen';

export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
  ProviderForm: { providerId?: string };
  ProviderDetail: { providerId: string };
  CollectionForm: { collectionId?: string; providerId?: string };
  PaymentForm: { paymentId?: string; providerId?: string; scheduledPaymentId?: string };
  SchedulePaymentForm: { scheduledPaymentId?: string; providerId?: string };
  ExpenseForm: { expenseId?: string };
};

export type TabParamList = {
  Providers: undefined;
  Collections: undefined;
  Payments: undefined;
  Expenses: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

function MainTabs() {
  const theme = useTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.outline,
        headerShown: true,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.outlineVariant,
        },
      }}
    >
      <Tab.Screen
        name="Providers"
        component={ProvidersListScreen}
        options={{
          title: 'Proveedores',
          tabBarIcon: ({ color, size }) => (
            <Icon name="account-group" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Collections"
        component={CollectionsListScreen}
        options={{
          title: 'Recolecciones',
          tabBarIcon: ({ color, size }) => (
            <Icon name="water" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Payments"
        component={PaymentsListScreen}
        options={{
          title: 'Pagos',
          tabBarIcon: ({ color, size }) => (
            <Icon name="cash-multiple" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Expenses"
        component={ExpensesListScreen}
        options={{
          title: 'Gastos',
          tabBarIcon: ({ color, size }) => (
            <Icon name="receipt" color={color} size={size} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { isAuthenticated, isLoading } = useAppStore();
  const theme = useTheme();

  if (isLoading) {
    return null; // Or a loading screen
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerStyle: {
            backgroundColor: theme.colors.primary,
          },
          headerTintColor: theme.colors.onPrimary,
          headerTitleStyle: {
            fontWeight: 'bold',
          },
        }}
      >
        {!isAuthenticated ? (
          <Stack.Screen
            name="Auth"
            component={LoginScreen}
            options={{ headerShown: false }}
          />
        ) : (
          <>
            <Stack.Screen
              name="Main"
              component={MainTabs}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="ProviderForm"
              component={ProviderFormScreen}
              options={({ route }) => ({
                title: route.params?.providerId ? 'Editar Proveedor' : 'Nuevo Proveedor',
              })}
            />
            <Stack.Screen
              name="ProviderDetail"
              component={ProviderDetailScreen}
              options={{ title: 'Detalle del Proveedor' }}
            />
            <Stack.Screen
              name="CollectionForm"
              component={CollectionFormScreen}
              options={({ route }) => ({
                title: route.params?.collectionId ? 'Editar Recoleccion' : 'Nueva Recoleccion',
              })}
            />
            <Stack.Screen
              name="PaymentForm"
              component={PaymentFormScreen}
              options={({ route }) => ({
                title: route.params?.paymentId ? 'Editar Pago' : 'Registrar Pago',
              })}
            />
            <Stack.Screen
              name="SchedulePaymentForm"
              component={SchedulePaymentFormScreen}
              options={({ route }) => ({
                title: route.params?.scheduledPaymentId ? 'Editar Pago Programado' : 'Programar Pago',
              })}
            />
            <Stack.Screen
              name="ExpenseForm"
              component={ExpenseFormScreen}
              options={({ route }) => ({
                title: route.params?.expenseId ? 'Editar Gasto' : 'Nuevo Gasto',
              })}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
