import React, { useEffect, useState } from 'react';
import { StatusBar, View, ActivityIndicator, StyleSheet } from 'react-native';
import { PaperProvider, MD3LightTheme, Text } from 'react-native-paper';
import NetInfo from '@react-native-community/netinfo';
import AppNavigator from './src/navigation/AppNavigator';
import { useAppStore } from './src/stores/appStore';
import { getDatabase } from './src/db/schema';
import { syncService } from './src/sync/syncService';

const theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#2563eb',
    primaryContainer: '#dbeafe',
    secondary: '#059669',
    secondaryContainer: '#d1fae5',
    tertiary: '#d97706',
    tertiaryContainer: '#fef3c7',
    error: '#dc2626',
    errorContainer: '#fee2e2',
    background: '#f8fafc',
    surface: '#ffffff',
    surfaceVariant: '#f1f5f9',
    outline: '#94a3b8',
    outlineVariant: '#e2e8f0',
  },
};

export default function App() {
  const [isInitializing, setIsInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const { checkAuth, setOnline, setSyncStatus, triggerSync, setPendingSyncCount } = useAppStore();

  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      // Initialize database
      await getDatabase();

      // Check authentication
      await checkAuth();

      // Set up network listener
      const unsubscribe = NetInfo.addEventListener((state) => {
        const isConnected = state.isConnected === true && state.isInternetReachable === true;
        setOnline(isConnected);
        
        // Auto-sync when connection is restored
        if (isConnected) {
          triggerSync();
        }
      });

      // Set up sync status listener
      const removeSyncListener = syncService.addListener((status) => {
        setSyncStatus(status);
      });

      // Get initial sync stats
      const stats = await syncService.getStats();
      setPendingSyncCount(stats.pending + stats.error);

      // Initial sync attempt
      const netState = await NetInfo.fetch();
      if (netState.isConnected && netState.isInternetReachable) {
        triggerSync();
      }

      setIsInitializing(false);

      // Cleanup on unmount
      return () => {
        unsubscribe();
        removeSyncListener();
      };
    } catch (error) {
      console.error('Failed to initialize app:', error);
      setInitError(error instanceof Error ? error.message : 'Error al inicializar la aplicacion');
      setIsInitializing(false);
    }
  };

  if (isInitializing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Cargando Lechero360...</Text>
      </View>
    );
  }

  if (initError) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorTitle}>Error de Inicializacion</Text>
        <Text style={styles.errorText}>{initError}</Text>
      </View>
    );
  }

  return (
    <PaperProvider theme={theme}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />
      <AppNavigator />
    </PaperProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#64748b',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 24,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#dc2626',
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
  },
});
