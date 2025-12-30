import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from '../schema';
import { Collection } from '../../types';
import { addToOutbox } from '../../sync/outbox';

export async function getAllCollections(): Promise<Collection[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<Collection>(
    'SELECT * FROM collections WHERE deleted_at IS NULL ORDER BY collection_date DESC'
  );
  return result;
}

export async function getCollectionsByProvider(providerId: string): Promise<Collection[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<Collection>(
    'SELECT * FROM collections WHERE provider_id = ? AND deleted_at IS NULL ORDER BY collection_date DESC',
    [providerId]
  );
  return result;
}

export async function getCollectionsByDateRange(startDate: string, endDate: string): Promise<Collection[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<Collection>(
    'SELECT * FROM collections WHERE collection_date >= ? AND collection_date <= ? AND deleted_at IS NULL ORDER BY collection_date DESC',
    [startDate, endDate]
  );
  return result;
}

export async function getCollectionById(id: string): Promise<Collection | null> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<Collection>(
    'SELECT * FROM collections WHERE id = ? AND deleted_at IS NULL',
    [id]
  );
  return result || null;
}

export async function createCollection(
  data: Omit<Collection, 'id' | 'created_at' | 'updated_at' | 'sync_status' | 'amount'>
): Promise<Collection> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const id = uuidv4();
  const amount = data.liters * data.price_per_liter;

  const collection: Collection = {
    ...data,
    id,
    amount,
    created_at: now,
    updated_at: now,
    sync_status: 'pending',
  };

  await db.runAsync(
    `INSERT INTO collections (
      id, provider_id, liters, price_per_liter, amount, collection_date,
      notes, created_at, updated_at, sync_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      collection.id,
      collection.provider_id,
      collection.liters,
      collection.price_per_liter,
      collection.amount,
      collection.collection_date,
      collection.notes || null,
      collection.created_at,
      collection.updated_at,
      collection.sync_status,
    ]
  );

  await addToOutbox('collection', id, 'create', collection);

  return collection;
}

export async function updateCollection(
  id: string,
  data: Partial<Omit<Collection, 'id' | 'created_at' | 'updated_at' | 'sync_status'>>
): Promise<Collection | null> {
  const db = await getDatabase();
  const existing = await getCollectionById(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const liters = data.liters ?? existing.liters;
  const pricePerLiter = data.price_per_liter ?? existing.price_per_liter;
  const amount = liters * pricePerLiter;

  const updated: Collection = {
    ...existing,
    ...data,
    amount,
    updated_at: now,
    sync_status: 'pending',
  };

  await db.runAsync(
    `UPDATE collections SET
      provider_id = ?, liters = ?, price_per_liter = ?, amount = ?,
      collection_date = ?, notes = ?, updated_at = ?, sync_status = ?
    WHERE id = ?`,
    [
      updated.provider_id,
      updated.liters,
      updated.price_per_liter,
      updated.amount,
      updated.collection_date,
      updated.notes || null,
      updated.updated_at,
      updated.sync_status,
      id,
    ]
  );

  await addToOutbox('collection', id, 'update', updated);

  return updated;
}

export async function deleteCollection(id: string): Promise<boolean> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.runAsync(
    'UPDATE collections SET deleted_at = ?, sync_status = ? WHERE id = ?',
    [now, 'pending', id]
  );

  await addToOutbox('collection', id, 'delete', { id, deleted_at: now });

  return true;
}

export async function getTotalLitersByProvider(providerId: string): Promise<number> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<{ total: number }>(
    'SELECT COALESCE(SUM(liters), 0) as total FROM collections WHERE provider_id = ? AND deleted_at IS NULL',
    [providerId]
  );
  return result?.total || 0;
}

export async function getTotalAmountByProvider(providerId: string): Promise<number> {
  const db = await getDatabase();
  const result = await db.getFirstAsync<{ total: number }>(
    'SELECT COALESCE(SUM(amount), 0) as total FROM collections WHERE provider_id = ? AND deleted_at IS NULL',
    [providerId]
  );
  return result?.total || 0;
}

export async function getCollectionsPendingSync(): Promise<Collection[]> {
  const db = await getDatabase();
  const result = await db.getAllAsync<Collection>(
    'SELECT * FROM collections WHERE sync_status = ?',
    ['pending']
  );
  return result;
}

export async function markCollectionAsSynced(id: string, serverId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE collections SET sync_status = ?, server_id = ? WHERE id = ?',
    ['synced', serverId, id]
  );
}
