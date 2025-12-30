import * as SQLite from 'expo-sqlite';

const DATABASE_NAME = 'lechero360.db';

let db: SQLite.SQLiteDatabase | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!db) {
    db = await SQLite.openDatabaseAsync(DATABASE_NAME);
    await initializeDatabase(db);
  }
  return db;
}

async function initializeDatabase(database: SQLite.SQLiteDatabase): Promise<void> {
  await database.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    -- Providers table (ganaderos)
    CREATE TABLE IF NOT EXISTS providers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      lastname TEXT NOT NULL,
      maternal_lastname TEXT,
      email TEXT,
      phone TEXT,
      birthdate TEXT,
      gender TEXT CHECK(gender IN ('male', 'female', 'other')),
      address TEXT,
      latitude REAL,
      longitude REAL,
      document_type TEXT CHECK(document_type IN ('dni', 'ruc', 'passport', 'other')),
      document_number TEXT,
      price_per_liter REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      sync_status TEXT NOT NULL DEFAULT 'pending' CHECK(sync_status IN ('pending', 'synced', 'error')),
      server_id TEXT
    );

    -- Collections table (recolecciones)
    CREATE TABLE IF NOT EXISTS collections (
      id TEXT PRIMARY KEY,
      provider_id TEXT NOT NULL,
      liters REAL NOT NULL,
      price_per_liter REAL NOT NULL,
      amount REAL NOT NULL,
      collection_date TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      sync_status TEXT NOT NULL DEFAULT 'pending' CHECK(sync_status IN ('pending', 'synced', 'error')),
      server_id TEXT,
      FOREIGN KEY (provider_id) REFERENCES providers(id)
    );

    -- Scheduled payments table (pagos programados)
    CREATE TABLE IF NOT EXISTS scheduled_payments (
      id TEXT PRIMARY KEY,
      provider_id TEXT NOT NULL,
      scheduled_date TEXT NOT NULL,
      amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'paid', 'cancelled')),
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      sync_status TEXT NOT NULL DEFAULT 'pending' CHECK(sync_status IN ('pending', 'synced', 'error')),
      server_id TEXT,
      FOREIGN KEY (provider_id) REFERENCES providers(id)
    );

    -- Payments table (pagos realizados)
    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      scheduled_payment_id TEXT,
      provider_id TEXT NOT NULL,
      payment_date TEXT NOT NULL,
      amount_total REAL NOT NULL,
      discount REAL NOT NULL DEFAULT 0,
      amount_paid REAL NOT NULL,
      amount_debt REAL NOT NULL DEFAULT 0,
      amount_change REAL NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL DEFAULT 'cash' CHECK(payment_method IN ('cash', 'transfer', 'other')),
      receipt_number TEXT,
      comments TEXT,
      status TEXT NOT NULL DEFAULT 'completed' CHECK(status IN ('completed', 'partial', 'voided')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      sync_status TEXT NOT NULL DEFAULT 'pending' CHECK(sync_status IN ('pending', 'synced', 'error')),
      server_id TEXT,
      FOREIGN KEY (scheduled_payment_id) REFERENCES scheduled_payments(id),
      FOREIGN KEY (provider_id) REFERENCES providers(id)
    );

    -- Expense categories table
    CREATE TABLE IF NOT EXISTS expense_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      sync_status TEXT NOT NULL DEFAULT 'pending' CHECK(sync_status IN ('pending', 'synced', 'error')),
      server_id TEXT
    );

    -- Expenses table (gastos operativos)
    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      category_id TEXT,
      reason TEXT NOT NULL,
      amount REAL NOT NULL,
      expense_date TEXT NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'cash' CHECK(payment_method IN ('cash', 'transfer', 'other')),
      comments TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'voided')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      sync_status TEXT NOT NULL DEFAULT 'pending' CHECK(sync_status IN ('pending', 'synced', 'error')),
      server_id TEXT,
      FOREIGN KEY (category_id) REFERENCES expense_categories(id)
    );

    -- Outbox table for sync queue
    CREATE TABLE IF NOT EXISTS outbox (
      id TEXT PRIMARY KEY,
      operation_id TEXT NOT NULL UNIQUE,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      operation_type TEXT NOT NULL CHECK(operation_type IN ('create', 'update', 'delete')),
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'processing', 'completed', 'error')),
      error_message TEXT,
      retry_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      processed_at TEXT
    );

    -- User session table
    CREATE TABLE IF NOT EXISTS user_session (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      token TEXT,
      milkmaid_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Create indexes for better query performance
    CREATE INDEX IF NOT EXISTS idx_providers_status ON providers(status);
    CREATE INDEX IF NOT EXISTS idx_providers_sync_status ON providers(sync_status);
    CREATE INDEX IF NOT EXISTS idx_collections_provider_id ON collections(provider_id);
    CREATE INDEX IF NOT EXISTS idx_collections_date ON collections(collection_date);
    CREATE INDEX IF NOT EXISTS idx_collections_sync_status ON collections(sync_status);
    CREATE INDEX IF NOT EXISTS idx_scheduled_payments_provider_id ON scheduled_payments(provider_id);
    CREATE INDEX IF NOT EXISTS idx_scheduled_payments_status ON scheduled_payments(status);
    CREATE INDEX IF NOT EXISTS idx_payments_provider_id ON payments(provider_id);
    CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);
    CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date);
    CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category_id);
    CREATE INDEX IF NOT EXISTS idx_outbox_status ON outbox(status);
    CREATE INDEX IF NOT EXISTS idx_outbox_entity ON outbox(entity_type, entity_id);
  `);
}

export async function closeDatabase(): Promise<void> {
  if (db) {
    await db.closeAsync();
    db = null;
  }
}
