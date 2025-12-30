import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from '../schema';
import { Provider } from '../../types';
import { addToOutbox } from '../../sync/outbox';

export async function getAllProviders(): Promise<Provider[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<Provider>(
    'SELECT * FROM providers WHERE deleted_at IS NULL ORDER BY name ASC'
  );
  return result;
}

export async function getActiveProviders(): Promise<Provider[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<Provider>(
    'SELECT * FROM providers WHERE status = ? AND deleted_at IS NULL ORDER BY name ASC',
    ['active']
  );
  return result;
}

export async function getProviderById(id: string): Promise<Provider | null> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<Provider>(
    'SELECT * FROM providers WHERE id = ? AND deleted_at IS NULL',
    [id]
  );
  return result || null;
}

export async function createProvider(
  data: Omit<Provider, 'id' | 'created_at' | 'updated_at' | 'sync_status'>
): Promise<Provider> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const id = uuidv4();

  const provider: Provider = {
    ...data,
    id,
    created_at: now,
    updated_at: now,
    sync_status: 'pending',
  };

  await db.runAsync(
    `INSERT INTO providers (
      id, name, lastname, maternal_lastname, email, phone, birthdate, gender,
      address, latitude, longitude, document_type, document_number,
      price_per_liter, status, created_at, updated_at, sync_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      provider.id,
      provider.name,
      provider.lastname,
      provider.maternal_lastname || null,
      provider.email || null,
      provider.phone || null,
      provider.birthdate || null,
      provider.gender || null,
      provider.address || null,
      provider.latitude || null,
      provider.longitude || null,
      provider.document_type || null,
      provider.document_number || null,
      provider.price_per_liter,
      provider.status,
      provider.created_at,
      provider.updated_at,
      provider.sync_status,
    ]
  );

  await addToOutbox('provider', id, 'create', provider);

  return provider;
}

export async function updateProvider(
  id: string,
  data: Partial<Omit<Provider, 'id' | 'created_at' | 'updated_at' | 'sync_status'>>
): Promise<Provider | null> {
  const db = await getDatabase();
  const existing = await getProviderById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const updated: Provider = {
    ...existing,
    ...data,
    updated_at: now,
    sync_status: 'pending',
  };

  await db.runAsync(
    `UPDATE providers SET
      name = ?, lastname = ?, maternal_lastname = ?, email = ?, phone = ?,
      birthdate = ?, gender = ?, address = ?, latitude = ?, longitude = ?,
      document_type = ?, document_number = ?, price_per_liter = ?, status = ?,
      updated_at = ?, sync_status = ?
    WHERE id = ?`,
    [
      updated.name,
      updated.lastname,
      updated.maternal_lastname || null,
      updated.email || null,
      updated.phone || null,
      updated.birthdate || null,
      updated.gender || null,
      updated.address || null,
      updated.latitude || null,
      updated.longitude || null,
      updated.document_type || null,
      updated.document_number || null,
      updated.price_per_liter,
      updated.status,
      updated.updated_at,
      updated.sync_status,
      id,
    ]
  );

  await addToOutbox('provider', id, 'update', updated);

  return updated;
}

export async function deleteProvider(id: string): Promise<boolean> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.runAsync(
    'UPDATE providers SET deleted_at = ?, sync_status = ? WHERE id = ?',
    [now, 'pending', id]
  );

  await addToOutbox('provider', id, 'delete', { id, deleted_at: now });

  return true;
}

export async function getProvidersPendingSync(): Promise<Provider[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<Provider>(
    'SELECT * FROM providers WHERE sync_status = ?',
    ['pending']
  );
  return result;
}

export async function markProviderAsSynced(id: string, serverId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE providers SET sync_status = ?, server_id = ? WHERE id = ?',
    ['synced', serverId, id]
  );
}

export async function markProviderSyncError(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE providers SET sync_status = ? WHERE id = ?',
    ['error', id]
  );
}
