# Lechero360 Mobile

Aplicacion movil offline-first para recolectores de leche, desarrollada con React Native (Expo) y TypeScript.

## Funcionalidades

- **Proveedores (Ganaderos)**: Registrar proveedores con sus datos y precio por litro
- **Recolecciones**: Registrar recolecciones de leche con calculo automatico del costo
- **Pagos**: Programar y registrar pagos a proveedores con generacion de comprobantes
- **Gastos Operativos**: Registrar gastos del recolector

## Caracteristicas Tecnicas

- **Offline-first**: Funciona sin conexion a internet
- **Sincronizacion automatica**: Los datos se sincronizan cuando hay conexion
- **SQLite**: Base de datos local para almacenamiento persistente
- **Patron Outbox**: Cola de cambios locales para sincronizacion confiable

## Tecnologias

- React Native (Expo)
- TypeScript
- SQLite (expo-sqlite)
- React Navigation
- React Native Paper (UI)
- Zustand (State Management)
- React Hook Form + Zod (Formularios y validacion)

## Instalacion

```bash
# Instalar dependencias
npm install

# Iniciar en modo desarrollo
npm start

# Ejecutar en Android
npm run android

# Ejecutar en iOS
npm run ios
```

## Estructura del Proyecto

```
src/
├── api/           # Cliente API para sincronizacion
├── db/            # Base de datos SQLite y repositorios
├── features/      # Modulos de la aplicacion
│   ├── auth/      # Autenticacion
│   ├── providers/ # Proveedores
│   ├── collections/ # Recolecciones
│   ├── payments/  # Pagos
│   └── expenses/  # Gastos
├── navigation/    # Configuracion de navegacion
├── stores/        # Estado global (Zustand)
├── sync/          # Servicio de sincronizacion
├── types/         # Tipos TypeScript
└── utils/         # Utilidades
```

## API Backend

La aplicacion se integra con el backend de Lechero360 (Laravel) a traves de los siguientes endpoints:

- `POST /api/v1/kapso/login` - Autenticacion
- `POST /api/v1/kapso/milkmaid/recollections` - Recolecciones
- `POST /api/v1/kapso/milkmaid/payments` - Pagos
- `POST /api/v1/kapso/milkmaid/expenses` - Gastos

## Sincronizacion Offline

La aplicacion utiliza el patron "outbox" para sincronizacion:

1. Todas las operaciones se guardan primero en SQLite local
2. Los cambios se agregan a una cola de sincronizacion (outbox)
3. Cuando hay conexion, los cambios se envian al servidor en orden
4. Si falla, se reintenta automaticamente

## Licencia

Privado - Todos los derechos reservados
