import type {
  AdvisorReport,
  AppPreferences,
  CareVisitRecord,
  CheckInEntry,
  DiagnosisRecord,
  ExerciseRecord,
  ExerciseTypeItem,
  LanguageCode,
  MeasurementParameter,
  MeasurementRecord,
  MedicationRecord,
  PersonProfile,
  VaccinationRecord,
  VaccineCatalogItem,
} from '../types/health';
import { getInitialStoredLanguage, VALID_LANGUAGE_CODES } from '../i18n';

export const MAX_PERSONS = 10;
export const DEFAULT_PERSON_ID = 'person_default';

export function createDefaultPerson(): PersonProfile {
  const now = Date.now();
  return {
    id: DEFAULT_PERSON_ID,
    name: 'Primary Profile',
    birthdate: '',
    gender: '',
    notes: '',
    createdAt: now,
    updatedAt: now,
  };
}

const DB_NAME = 'MyHealthProEncryptedVault';
const DB_VERSION = 7;
const STORE_KEYSTORE = 'keystore';
const STORE_ENTRIES = 'entries';
const STORE_MEASUREMENTS = 'measurements';
const STORE_DIAGNOSES = 'diagnoses';
const STORE_MEDICATIONS = 'medications';
const STORE_VACCINATIONS = 'vaccinations';
const STORE_CARE_VISITS = 'care_visits';
const STORE_EXERCISES = 'exercises';
const STORE_REPORTS = 'reports';
const STORE_PREFS = 'preferences';
const STORE_LOCK = 'vault_lock';
const MASTER_KEY_ID = 'aes_gcm_256_local_key';
const PREFS_RECORD_ID = 'app_preferences_v1';
const LOCK_RECORD_ID = 'pbkdf2_lock_v1';
const LOCK_SENTINEL = 'MYHEALTHPRO_VAULT_LOCK_VERIFIED_V1';
const PBKDF2_ITERATIONS = 250000;

interface EncryptedRecord {
  id: string;
  dateKey?: string;
  updatedAt: number;
  iv: Uint8Array;
  ciphertext: ArrayBuffer;
}

interface StoredKeyRecord {
  id: string;
  key?: CryptoKey;
  rawJwk?: JsonWebKey;
  createdAt: number;
}

interface VaultLockRecord {
  id: string;
  salt: Uint8Array;
  iv: Uint8Array;
  ciphertext: ArrayBuffer;
  iterations: number;
  updatedAt: number;
}

export interface EncryptedBackupEnvelope {
  app: 'MyHealthPro';
  format: 'mhp-encrypted-v1';
  algorithm: 'PBKDF2-SHA256+AES-256-GCM';
  iterations: number;
  exportedAt: string;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  hasCompletedWalkthrough: false,
  darkMode: false,
  language: getInitialStoredLanguage(),
  persons: [createDefaultPerson()],
  activePersonId: DEFAULT_PERSON_ID,
  customSymptoms: [],
  customTriggers: [],
  customReliefs: [],
  editedCatalogItems: {},
  hiddenCatalogIds: [],
  customParameters: [],
  hiddenParameterIds: [],
  customVaccines: [],
  vaccineOverrides: {},
  hiddenVaccineIds: [],
  customExerciseTypes: [],
  exerciseTypeOverrides: {},
  hiddenExerciseTypeIds: [],
  advisor: {
    activeProfileId: '',
    provider: 'openrouter',
    apiKey: '',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
    baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    lastTestedAt: null,
    lastTestSuccess: null,
    lastTestLatencyMs: null,
    lastTestMessage: null,
    savedProfiles: [],
  },
};

let cachedDbPromise: Promise<IDBDatabase> | null = null;
let cachedKeyPromise: Promise<CryptoKey> | null = null;

function openVaultDB(): Promise<IDBDatabase> {
  if (cachedDbPromise) return cachedDbPromise;

  cachedDbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      cachedDbPromise = null;
      reject(new Error('IndexedDB is unavailable in this browser context.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_KEYSTORE)) {
        db.createObjectStore(STORE_KEYSTORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
        const store = db.createObjectStore(STORE_ENTRIES, { keyPath: 'id' });
        store.createIndex('dateKey', 'dateKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_MEASUREMENTS)) {
        const mStore = db.createObjectStore(STORE_MEASUREMENTS, { keyPath: 'id' });
        mStore.createIndex('dateKey', 'dateKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_DIAGNOSES)) {
        const dStore = db.createObjectStore(STORE_DIAGNOSES, { keyPath: 'id' });
        dStore.createIndex('dateKey', 'dateKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_MEDICATIONS)) {
        const medStore = db.createObjectStore(STORE_MEDICATIONS, { keyPath: 'id' });
        medStore.createIndex('dateKey', 'dateKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_VACCINATIONS)) {
        const vacStore = db.createObjectStore(STORE_VACCINATIONS, { keyPath: 'id' });
        vacStore.createIndex('dateKey', 'dateKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_CARE_VISITS)) {
        const careStore = db.createObjectStore(STORE_CARE_VISITS, { keyPath: 'id' });
        careStore.createIndex('dateKey', 'dateKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_EXERCISES)) {
        const exStore = db.createObjectStore(STORE_EXERCISES, { keyPath: 'id' });
        exStore.createIndex('dateKey', 'dateKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_REPORTS)) {
        db.createObjectStore(STORE_REPORTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PREFS)) {
        db.createObjectStore(STORE_PREFS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_LOCK)) {
        db.createObjectStore(STORE_LOCK, { keyPath: 'id' });
      }
    };

    request.onblocked = () => {
      cachedDbPromise = null;
      reject(new Error('Local database upgrade is blocked by another open tab. Please close other tabs and retry.'));
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        cachedDbPromise = null;
        cachedKeyPromise = null;
      };
      db.onclose = () => {
        cachedDbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      cachedDbPromise = null;
      reject(request.error ?? new Error('Unable to open local IndexedDB vault.'));
    };
  });

  return cachedDbPromise;
}

async function getOrCreateEncryptionKey(db: IDBDatabase): Promise<CryptoKey> {
  if (cachedKeyPromise) return cachedKeyPromise;

  cachedKeyPromise = (async () => {
    if (!globalThis.crypto?.subtle) {
      throw new Error('Web Crypto API requires HTTPS or localhost to encrypt local records.');
    }

    const existing = await new Promise<StoredKeyRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_KEYSTORE, 'readonly');
      const req = tx.objectStore(STORE_KEYSTORE).get(MASTER_KEY_ID);
      req.onsuccess = () => resolve(req.result as StoredKeyRecord | undefined);
      req.onerror = () => reject(req.error ?? new Error('Failed to read local encryption key.'));
    });

    if (existing?.key instanceof CryptoKey) {
      return existing.key;
    }

    if (existing?.rawJwk) {
      return crypto.subtle.importKey(
        'jwk',
        existing.rawJwk,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
    }

    // Attempt storing non-extractable CryptoKey first; fall back to JWK if browser blocks cloning CryptoKey
    try {
      const key = await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
      await new Promise<void>((resolve, reject) => {
        const writeTx = db.transaction(STORE_KEYSTORE, 'readwrite');
        writeTx.objectStore(STORE_KEYSTORE).put({
          id: MASTER_KEY_ID,
          key,
          createdAt: Date.now(),
        } satisfies StoredKeyRecord);
        writeTx.oncomplete = () => resolve();
        writeTx.onerror = () => reject(writeTx.error ?? new Error('Failed to persist CryptoKey.'));
      });
      return key;
    } catch {
      const extractableKey = await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
      );
      const rawJwk = await crypto.subtle.exportKey('jwk', extractableKey);
      await new Promise<void>((resolve, reject) => {
        const writeTx = db.transaction(STORE_KEYSTORE, 'readwrite');
        writeTx.objectStore(STORE_KEYSTORE).put({
          id: MASTER_KEY_ID,
          rawJwk,
          createdAt: Date.now(),
        } satisfies StoredKeyRecord);
        writeTx.oncomplete = () => resolve();
        writeTx.onerror = () => reject(writeTx.error ?? new Error('Failed to persist fallback encryption key.'));
      });
      return extractableKey;
    }
  })().catch((err) => {
    cachedKeyPromise = null;
    throw err;
  });

  return cachedKeyPromise;
}

async function derivePassphraseKey(
  passphrase: string,
  salt: Uint8Array,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  const saltCopy = new Uint8Array(salt);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltCopy,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function encryptPayload<T>(key: CryptoKey, data: T): Promise<{ iv: Uint8Array; ciphertext: ArrayBuffer }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return { iv, ciphertext };
}

async function decryptPayload<T>(key: CryptoKey, iv: Uint8Array, ciphertext: ArrayBuffer): Promise<T> {
  const ivCopy = new Uint8Array(iv);
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivCopy }, key, ciphertext);
  const json = new TextDecoder().decode(decrypted);
  return JSON.parse(json) as T;
}

function sortEntriesDescending(entries: CheckInEntry[]): CheckInEntry[] {
  return [...entries].sort((a, b) => {
    const dateDiff = b.dateKey.localeCompare(a.dateKey);
    if (dateDiff !== 0) return dateDiff;
    return (b.timestamp ?? 0) - (a.timestamp ?? 0);
  });
}

// ---------- Vault Passphrase / PIN Lock (PBKDF2-SHA256 + AES-GCM) ----------

export async function isVaultLockEnabled(): Promise<boolean> {
  const db = await openVaultDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_LOCK, 'readonly');
    const req = tx.objectStore(STORE_LOCK).get(LOCK_RECORD_ID);
    req.onsuccess = () => resolve(Boolean(req.result));
    req.onerror = () => resolve(false);
  });
}

export async function setVaultPassphrase(passphrase: string): Promise<void> {
  if (passphrase.length < 4) {
    throw new Error('Passphrase or PIN must be at least 4 characters.');
  }
  const db = await openVaultDB();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await derivePassphraseKey(passphrase, salt, PBKDF2_ITERATIONS);
  const { iv, ciphertext } = await encryptPayload(key, {
    sentinel: LOCK_SENTINEL,
    createdAt: Date.now(),
  });

  const record: VaultLockRecord = {
    id: LOCK_RECORD_ID,
    salt,
    iv,
    ciphertext,
    iterations: PBKDF2_ITERATIONS,
    updatedAt: Date.now(),
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_LOCK, 'readwrite');
    tx.objectStore(STORE_LOCK).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to enable vault lock'));
  });
}

export async function verifyVaultPassphrase(passphrase: string): Promise<boolean> {
  const db = await openVaultDB();
  const record = await new Promise<VaultLockRecord | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_LOCK, 'readonly');
    const req = tx.objectStore(STORE_LOCK).get(LOCK_RECORD_ID);
    req.onsuccess = () => resolve(req.result as VaultLockRecord | undefined);
    req.onerror = () => reject(req.error);
  });
  if (!record) return true;
  try {
    const key = await derivePassphraseKey(passphrase, new Uint8Array(record.salt), record.iterations);
    const decoded = await decryptPayload<{ sentinel?: string }>(key, new Uint8Array(record.iv), record.ciphertext);
    return decoded?.sentinel === LOCK_SENTINEL;
  } catch {
    return false;
  }
}

export async function removeVaultPassphrase(currentPassphrase: string): Promise<boolean> {
  const ok = await verifyVaultPassphrase(currentPassphrase);
  if (!ok) return false;
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_LOCK, 'readwrite');
    tx.objectStore(STORE_LOCK).delete(LOCK_RECORD_ID);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error ?? new Error('Failed to remove vault lock'));
  });
}

// ---------- Password-Encrypted Portable Backup (.mhp) ----------

export async function createEncryptedBackupEnvelope(
  entries: CheckInEntry[],
  passphrase: string,
  measurements: MeasurementRecord[] = [],
  persons: PersonProfile[] = [],
  diagnoses: DiagnosisRecord[] = [],
  medications: MedicationRecord[] = [],
  reports: AdvisorReport[] = [],
  customParameters: MeasurementParameter[] = [],
  vaccinations: VaccinationRecord[] = [],
  customVaccines: VaccineCatalogItem[] = [],
  careVisits: CareVisitRecord[] = [],
  exercises: ExerciseRecord[] = [],
  customExerciseTypes: ExerciseTypeItem[] = []
): Promise<EncryptedBackupEnvelope> {
  if (passphrase.length < 6) {
    throw new Error('Backup passphrase must be at least 6 characters.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await derivePassphraseKey(passphrase, salt, PBKDF2_ITERATIONS);
  // Deliberately excludes API keys — exports health records & profiles only
  const { iv, ciphertext } = await encryptPayload(key, {
    app: 'MyHealthPro',
    version: 9,
    entries,
    measurements,
    customParameters,
    diagnoses,
    medications,
    vaccinations,
    customVaccines,
    careVisits,
    exercises,
    customExerciseTypes,
    reports,
    persons,
  });

  return {
    app: 'MyHealthPro',
    format: 'mhp-encrypted-v1',
    algorithm: 'PBKDF2-SHA256+AES-256-GCM',
    iterations: PBKDF2_ITERATIONS,
    exportedAt: new Date().toISOString(),
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(ciphertext)),
  };
}

export async function decryptBackupEnvelope(
  envelope: EncryptedBackupEnvelope,
  passphrase: string
): Promise<{
  entries: CheckInEntry[];
  measurements: MeasurementRecord[];
  customParameters: MeasurementParameter[];
  diagnoses: DiagnosisRecord[];
  medications: MedicationRecord[];
  vaccinations: VaccinationRecord[];
  customVaccines: VaccineCatalogItem[];
  careVisits: CareVisitRecord[];
  exercises: ExerciseRecord[];
  customExerciseTypes: ExerciseTypeItem[];
  reports: AdvisorReport[];
  persons: PersonProfile[];
}> {
  if (envelope.format !== 'mhp-encrypted-v1' || !envelope.saltB64 || !envelope.ivB64 || !envelope.ciphertextB64) {
    throw new Error('Invalid encrypted backup file.');
  }
  const salt = base64ToBytes(envelope.saltB64);
  const iv = base64ToBytes(envelope.ivB64);
  const cipherBytes = base64ToBytes(envelope.ciphertextB64);
  const iterations = Math.min(600000, Math.max(100000, Number(envelope.iterations) || PBKDF2_ITERATIONS));
  const key = await derivePassphraseKey(passphrase, salt, iterations);

  try {
    const decrypted = await decryptPayload<{
      entries?: CheckInEntry[];
      measurements?: MeasurementRecord[];
      customParameters?: MeasurementParameter[];
      diagnoses?: DiagnosisRecord[];
      medications?: MedicationRecord[];
      vaccinations?: VaccinationRecord[];
      customVaccines?: VaccineCatalogItem[];
      careVisits?: CareVisitRecord[];
      exercises?: ExerciseRecord[];
      customExerciseTypes?: ExerciseTypeItem[];
      reports?: AdvisorReport[];
      persons?: PersonProfile[];
    }>(key, iv, cipherBytes.buffer as ArrayBuffer);
    if (!Array.isArray(decrypted?.entries)) {
      throw new Error('Backup contains no valid entries.');
    }
    return {
      entries: decrypted.entries,
      measurements: Array.isArray(decrypted.measurements) ? decrypted.measurements : [],
      customParameters: Array.isArray(decrypted.customParameters) ? decrypted.customParameters : [],
      diagnoses: Array.isArray(decrypted.diagnoses) ? decrypted.diagnoses : [],
      medications: Array.isArray(decrypted.medications) ? decrypted.medications : [],
      vaccinations: Array.isArray(decrypted.vaccinations) ? decrypted.vaccinations : [],
      customVaccines: Array.isArray(decrypted.customVaccines) ? decrypted.customVaccines : [],
      careVisits: Array.isArray(decrypted.careVisits) ? decrypted.careVisits : [],
      exercises: Array.isArray(decrypted.exercises) ? decrypted.exercises : [],
      customExerciseTypes: Array.isArray(decrypted.customExerciseTypes) ? decrypted.customExerciseTypes : [],
      reports: Array.isArray(decrypted.reports) ? decrypted.reports : [],
      persons: Array.isArray(decrypted.persons) ? decrypted.persons.slice(0, MAX_PERSONS) : [],
    };
  } catch {
    throw new Error('Incorrect backup passphrase or corrupted backup file.');
  }
}

// ---------- Core Encrypted IndexedDB CRUD ----------

export async function saveCheckInEntry(entry: CheckInEntry): Promise<void> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const { iv, ciphertext } = await encryptPayload(key, entry);
  const record: EncryptedRecord = {
    id: entry.id,
    dateKey: entry.dateKey,
    updatedAt: Date.now(),
    iv,
    ciphertext,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    tx.objectStore(STORE_ENTRIES).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted entry'));
  });
}

export async function saveCheckInEntriesBatch(entries: CheckInEntry[]): Promise<void> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const encryptedRecords: EncryptedRecord[] = [];
  for (const entry of entries) {
    const { iv, ciphertext } = await encryptPayload(key, entry);
    encryptedRecords.push({
      id: entry.id,
      dateKey: entry.dateKey,
      updatedAt: Date.now(),
      iv,
      ciphertext,
    });
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    const store = tx.objectStore(STORE_ENTRIES);
    for (const rec of encryptedRecords) {
      store.put(rec);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted batch'));
  });
}

export async function loadAllEntries(): Promise<CheckInEntry[]> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const rawRecords = await new Promise<EncryptedRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readonly');
    const req = tx.objectStore(STORE_ENTRIES).getAll();
    req.onsuccess = () => resolve(req.result as EncryptedRecord[]);
    req.onerror = () => reject(req.error ?? new Error('Failed to read entries'));
  });

  const entries: CheckInEntry[] = [];
  for (const rec of rawRecords) {
    try {
      const parsed = await decryptPayload<CheckInEntry>(key, rec.iv, rec.ciphertext);
      entries.push({
        ...parsed,
        timestamp: typeof parsed.timestamp === 'number' ? parsed.timestamp : rec.updatedAt || Date.now(),
        reliefs: Array.isArray(parsed.reliefs) ? parsed.reliefs : [],
      });
    } catch {
      // Skip corrupted records
    }
  }
  return sortEntriesDescending(entries);
}

export async function deleteCheckInEntry(id: string): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    tx.objectStore(STORE_ENTRIES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete entry'));
  });
}

// ---------- Encrypted Measurements & Lab Vitals CRUD ----------

export async function saveMeasurementRecord(recordData: MeasurementRecord): Promise<void> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const { iv, ciphertext } = await encryptPayload(key, recordData);
  const record: EncryptedRecord = {
    id: recordData.id,
    dateKey: recordData.dateKey,
    updatedAt: Date.now(),
    iv,
    ciphertext,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEASUREMENTS, 'readwrite');
    tx.objectStore(STORE_MEASUREMENTS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted measurement'));
  });
}

export async function saveMeasurementRecordsBatch(records: MeasurementRecord[]): Promise<void> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const encryptedRecords: EncryptedRecord[] = [];
  for (const rec of records) {
    const { iv, ciphertext } = await encryptPayload(key, rec);
    encryptedRecords.push({
      id: rec.id,
      dateKey: rec.dateKey,
      updatedAt: Date.now(),
      iv,
      ciphertext,
    });
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEASUREMENTS, 'readwrite');
    const store = tx.objectStore(STORE_MEASUREMENTS);
    for (const r of encryptedRecords) {
      store.put(r);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted measurements batch'));
  });
}

export async function loadAllMeasurements(): Promise<MeasurementRecord[]> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const rawRecords = await new Promise<EncryptedRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_MEASUREMENTS, 'readonly');
    const req = tx.objectStore(STORE_MEASUREMENTS).getAll();
    req.onsuccess = () => resolve(req.result as EncryptedRecord[]);
    req.onerror = () => reject(req.error ?? new Error('Failed to read measurements'));
  });

  const list: MeasurementRecord[] = [];
  for (const rec of rawRecords) {
    try {
      const parsed = await decryptPayload<MeasurementRecord>(key, rec.iv, rec.ciphertext);
      if (parsed && typeof parsed.value === 'number' && !Number.isNaN(parsed.value)) {
        list.push({
          ...parsed,
          timestamp: typeof parsed.timestamp === 'number' ? parsed.timestamp : rec.updatedAt || Date.now(),
          notes: typeof parsed.notes === 'string' ? parsed.notes : '',
        });
      }
    } catch {
      // Skip corrupted records
    }
  }
  return list.sort((a, b) => b.timestamp - a.timestamp);
}

export async function deleteMeasurementRecord(id: string): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEASUREMENTS, 'readwrite');
    tx.objectStore(STORE_MEASUREMENTS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete measurement'));
  });
}

// ---------- Encrypted Official Diagnoses (GP & Specialists) CRUD ----------

export async function saveDiagnosisRecord(diagnosis: DiagnosisRecord): Promise<void> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const { iv, ciphertext } = await encryptPayload(key, diagnosis);
  const record: EncryptedRecord = {
    id: diagnosis.id,
    dateKey: diagnosis.diagnosedDate,
    updatedAt: diagnosis.updatedAt || Date.now(),
    iv,
    ciphertext,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DIAGNOSES, 'readwrite');
    tx.objectStore(STORE_DIAGNOSES).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted diagnosis'));
  });
}

export async function saveDiagnosisRecordsBatch(diagnoses: DiagnosisRecord[]): Promise<void> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const encryptedRecords: EncryptedRecord[] = [];
  for (const diag of diagnoses) {
    const { iv, ciphertext } = await encryptPayload(key, diag);
    encryptedRecords.push({
      id: diag.id,
      dateKey: diag.diagnosedDate,
      updatedAt: diag.updatedAt || Date.now(),
      iv,
      ciphertext,
    });
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DIAGNOSES, 'readwrite');
    const store = tx.objectStore(STORE_DIAGNOSES);
    for (const r of encryptedRecords) {
      store.put(r);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted diagnoses batch'));
  });
}

export async function loadAllDiagnoses(): Promise<DiagnosisRecord[]> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const rawRecords = await new Promise<EncryptedRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_DIAGNOSES, 'readonly');
    const req = tx.objectStore(STORE_DIAGNOSES).getAll();
    req.onsuccess = () => resolve(req.result as EncryptedRecord[]);
    req.onerror = () => reject(req.error ?? new Error('Failed to read diagnoses'));
  });

  const list: DiagnosisRecord[] = [];
  for (const rec of rawRecords) {
    try {
      const parsed = await decryptPayload<DiagnosisRecord>(key, rec.iv, rec.ciphertext);
      if (parsed && typeof parsed.condition === 'string' && parsed.condition.trim().length > 0) {
        list.push({
          ...parsed,
          clinicianType: parsed.clinicianType === 'Specialist' ? 'Specialist' : 'GP',
          specialty: typeof parsed.specialty === 'string' ? parsed.specialty : '',
          clinicianName: typeof parsed.clinicianName === 'string' ? parsed.clinicianName : '',
          status:
            parsed.status === 'Active' ||
            parsed.status === 'Managed' ||
            parsed.status === 'Under Observation' ||
            parsed.status === 'Resolved'
              ? parsed.status
              : 'Active',
          notes: typeof parsed.notes === 'string' ? parsed.notes : '',
          createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : rec.updatedAt || Date.now(),
          updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : rec.updatedAt || Date.now(),
        });
      }
    } catch {
      // Skip corrupted records
    }
  }
  return list.sort((a, b) => {
    const dateDiff = (b.diagnosedDate || '').localeCompare(a.diagnosedDate || '');
    if (dateDiff !== 0) return dateDiff;
    return (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
  });
}

export async function deleteDiagnosisRecord(id: string): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DIAGNOSES, 'readwrite');
    tx.objectStore(STORE_DIAGNOSES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete diagnosis'));
  });
}

// ---------- Encrypted Medicine Usage CRUD ----------

export async function saveMedicationRecord(med: MedicationRecord): Promise<void> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const { iv, ciphertext } = await encryptPayload(key, med);
  const record: EncryptedRecord = {
    id: med.id,
    dateKey: med.startDate,
    updatedAt: med.updatedAt || Date.now(),
    iv,
    ciphertext,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDICATIONS, 'readwrite');
    tx.objectStore(STORE_MEDICATIONS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted medication'));
  });
}

export async function saveMedicationRecordsBatch(meds: MedicationRecord[]): Promise<void> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const encryptedRecords: EncryptedRecord[] = [];
  for (const med of meds) {
    const { iv, ciphertext } = await encryptPayload(key, med);
    encryptedRecords.push({
      id: med.id,
      dateKey: med.startDate,
      updatedAt: med.updatedAt || Date.now(),
      iv,
      ciphertext,
    });
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDICATIONS, 'readwrite');
    const store = tx.objectStore(STORE_MEDICATIONS);
    for (const r of encryptedRecords) {
      store.put(r);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted medications batch'));
  });
}

export async function loadAllMedications(): Promise<MedicationRecord[]> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const rawRecords = await new Promise<EncryptedRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_MEDICATIONS, 'readonly');
    const req = tx.objectStore(STORE_MEDICATIONS).getAll();
    req.onsuccess = () => resolve(req.result as EncryptedRecord[]);
    req.onerror = () => reject(req.error ?? new Error('Failed to read medications'));
  });

  const list: MedicationRecord[] = [];
  for (const rec of rawRecords) {
    try {
      const parsed = await decryptPayload<MedicationRecord>(key, rec.iv, rec.ciphertext);
      if (parsed && typeof parsed.medicine === 'string' && parsed.medicine.trim().length > 0) {
        list.push({
          ...parsed,
          dosage: typeof parsed.dosage === 'string' ? parsed.dosage : '',
          dailyDoses: typeof parsed.dailyDoses === 'string' ? parsed.dailyDoses : '',
          startDate: typeof parsed.startDate === 'string' ? parsed.startDate : '',
          endDate: typeof parsed.endDate === 'string' ? parsed.endDate : '',
          notes: typeof parsed.notes === 'string' ? parsed.notes : '',
          createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : rec.updatedAt || Date.now(),
          updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : rec.updatedAt || Date.now(),
        });
      }
    } catch {
      // Skip corrupted records
    }
  }
  return list.sort((a, b) => {
    const dateDiff = (b.startDate || '').localeCompare(a.startDate || '');
    if (dateDiff !== 0) return dateDiff;
    return (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
  });
}

export async function deleteMedicationRecord(id: string): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEDICATIONS, 'readwrite');
    tx.objectStore(STORE_MEDICATIONS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete medication'));
  });
}

export async function saveVaccinationRecord(record: VaccinationRecord): Promise<void> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const { iv, ciphertext } = await encryptPayload(key, record);

  const encrypted: EncryptedRecord = {
    id: record.id,
    dateKey: record.dateKey,
    updatedAt: record.updatedAt || Date.now(),
    iv,
    ciphertext,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_VACCINATIONS, 'readwrite');
    tx.objectStore(STORE_VACCINATIONS).put(encrypted);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted vaccination'));
  });
}

export async function saveVaccinationRecordsBatch(records: VaccinationRecord[]): Promise<void> {
  if (records.length === 0) return;
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);

  const encryptedRecords: EncryptedRecord[] = [];
  for (const rec of records) {
    const { iv, ciphertext } = await encryptPayload(key, rec);
    encryptedRecords.push({
      id: rec.id,
      dateKey: rec.dateKey,
      updatedAt: rec.updatedAt || Date.now(),
      iv,
      ciphertext,
    });
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_VACCINATIONS, 'readwrite');
    const store = tx.objectStore(STORE_VACCINATIONS);
    for (const r of encryptedRecords) {
      store.put(r);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted vaccinations batch'));
  });
}

export async function loadAllVaccinations(): Promise<VaccinationRecord[]> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const rawRecords = await new Promise<EncryptedRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_VACCINATIONS, 'readonly');
    const req = tx.objectStore(STORE_VACCINATIONS).getAll();
    req.onsuccess = () => resolve(req.result as EncryptedRecord[]);
    req.onerror = () => reject(req.error ?? new Error('Failed to read vaccinations'));
  });

  const list: VaccinationRecord[] = [];
  for (const rec of rawRecords) {
    try {
      const parsed = await decryptPayload<VaccinationRecord>(key, rec.iv, rec.ciphertext);
      if (parsed && typeof parsed.vaccineId === 'string' && typeof parsed.dateKey === 'string') {
        list.push({
          ...parsed,
          vaccineName: typeof parsed.vaccineName === 'string' ? parsed.vaccineName : parsed.vaccineId,
          time: typeof parsed.time === 'string' ? parsed.time : '09:00',
          timestamp: typeof parsed.timestamp === 'number' && Number.isFinite(parsed.timestamp) ? parsed.timestamp : rec.updatedAt || Date.now(),
          doseNumber: typeof parsed.doseNumber === 'string' ? parsed.doseNumber : '',
          batchNumber: typeof parsed.batchNumber === 'string' ? parsed.batchNumber : '',
          location: typeof parsed.location === 'string' ? parsed.location : '',
          nextDueDate: typeof parsed.nextDueDate === 'string' ? parsed.nextDueDate : '',
          notes: typeof parsed.notes === 'string' ? parsed.notes : '',
          createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : rec.updatedAt || Date.now(),
          updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : rec.updatedAt || Date.now(),
        });
      }
    } catch {
      // Skip corrupted records
    }
  }
  return list.sort((a, b) => {
    const tsDiff = (b.timestamp ?? 0) - (a.timestamp ?? 0);
    if (tsDiff !== 0) return tsDiff;
    return (b.dateKey || '').localeCompare(a.dateKey || '');
  });
}

export async function deleteVaccinationRecord(id: string): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_VACCINATIONS, 'readwrite');
    tx.objectStore(STORE_VACCINATIONS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete vaccination'));
  });
}

// ---------- Encrypted Dental Care & Physiotherapy CRUD ----------

export async function saveCareVisitRecord(record: CareVisitRecord): Promise<void> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const { iv, ciphertext } = await encryptPayload(key, record);
  const encrypted: EncryptedRecord = {
    id: record.id,
    dateKey: record.dateKey,
    updatedAt: record.updatedAt || Date.now(),
    iv,
    ciphertext,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CARE_VISITS, 'readwrite');
    tx.objectStore(STORE_CARE_VISITS).put(encrypted);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted care visit'));
  });
}

export async function saveCareVisitRecordsBatch(records: CareVisitRecord[]): Promise<void> {
  if (records.length === 0) return;
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const encryptedRecords: EncryptedRecord[] = [];
  for (const rec of records) {
    const { iv, ciphertext } = await encryptPayload(key, rec);
    encryptedRecords.push({
      id: rec.id,
      dateKey: rec.dateKey,
      updatedAt: rec.updatedAt || Date.now(),
      iv,
      ciphertext,
    });
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CARE_VISITS, 'readwrite');
    const store = tx.objectStore(STORE_CARE_VISITS);
    for (const r of encryptedRecords) {
      store.put(r);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted care visits batch'));
  });
}

export async function loadAllCareVisits(): Promise<CareVisitRecord[]> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const rawRecords = await new Promise<EncryptedRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_CARE_VISITS, 'readonly');
    const req = tx.objectStore(STORE_CARE_VISITS).getAll();
    req.onsuccess = () => resolve(req.result as EncryptedRecord[]);
    req.onerror = () => reject(req.error ?? new Error('Failed to read care visits'));
  });

  const list: CareVisitRecord[] = [];
  for (const rec of rawRecords) {
    try {
      const parsed = await decryptPayload<CareVisitRecord>(key, rec.iv, rec.ciphertext);
      if (parsed && typeof parsed.dateKey === 'string' && typeof parsed.treatmentType === 'string') {
        list.push({
          ...parsed,
          discipline: parsed.discipline === 'physio' ? 'physio' : 'dental',
          time: typeof parsed.time === 'string' ? parsed.time : '09:00',
          timestamp:
            typeof parsed.timestamp === 'number' && Number.isFinite(parsed.timestamp)
              ? parsed.timestamp
              : rec.updatedAt || Date.now(),
          description: typeof parsed.description === 'string' ? parsed.description : '',
          providerName: typeof parsed.providerName === 'string' ? parsed.providerName : '',
          nextVisitDate: typeof parsed.nextVisitDate === 'string' ? parsed.nextVisitDate : '',
          notes: typeof parsed.notes === 'string' ? parsed.notes : '',
          createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : rec.updatedAt || Date.now(),
          updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : rec.updatedAt || Date.now(),
        });
      }
    } catch {
      // Skip corrupted records
    }
  }
  return list.sort((a, b) => {
    const tsDiff = (b.timestamp ?? 0) - (a.timestamp ?? 0);
    if (tsDiff !== 0) return tsDiff;
    return (b.dateKey || '').localeCompare(a.dateKey || '');
  });
}

export async function deleteCareVisitRecord(id: string): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CARE_VISITS, 'readwrite');
    tx.objectStore(STORE_CARE_VISITS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete care visit'));
  });
}

// ---------- Encrypted Daily Exercise CRUD ----------

export async function saveExerciseRecord(record: ExerciseRecord): Promise<void> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const { iv, ciphertext } = await encryptPayload(key, record);
  const encrypted: EncryptedRecord = {
    id: record.id,
    dateKey: record.dateKey,
    updatedAt: record.updatedAt || Date.now(),
    iv,
    ciphertext,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_EXERCISES, 'readwrite');
    tx.objectStore(STORE_EXERCISES).put(encrypted);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted exercise'));
  });
}

export async function saveExerciseRecordsBatch(records: ExerciseRecord[]): Promise<void> {
  if (records.length === 0) return;
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const encryptedRecords: EncryptedRecord[] = [];
  for (const rec of records) {
    const { iv, ciphertext } = await encryptPayload(key, rec);
    encryptedRecords.push({
      id: rec.id,
      dateKey: rec.dateKey,
      updatedAt: rec.updatedAt || Date.now(),
      iv,
      ciphertext,
    });
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_EXERCISES, 'readwrite');
    const store = tx.objectStore(STORE_EXERCISES);
    for (const r of encryptedRecords) {
      store.put(r);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted exercises batch'));
  });
}

export async function loadAllExercises(): Promise<ExerciseRecord[]> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const rawRecords = await new Promise<EncryptedRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_EXERCISES, 'readonly');
    const req = tx.objectStore(STORE_EXERCISES).getAll();
    req.onsuccess = () => resolve(req.result as EncryptedRecord[]);
    req.onerror = () => reject(req.error ?? new Error('Failed to read exercises'));
  });

  const list: ExerciseRecord[] = [];
  for (const rec of rawRecords) {
    try {
      const parsed = await decryptPayload<ExerciseRecord>(key, rec.iv, rec.ciphertext);
      if (parsed && typeof parsed.exerciseTypeId === 'string' && typeof parsed.dateKey === 'string') {
        const hours = Math.max(0, Math.floor(Number(parsed.hours) || 0));
        const minutes = Math.max(0, Math.min(59, Math.floor(Number(parsed.minutes) || 0)));
        const computedTotal = hours * 60 + minutes;
        const totalMinutes =
          typeof parsed.totalMinutes === 'number' && Number.isFinite(parsed.totalMinutes) && parsed.totalMinutes > 0
            ? Math.round(parsed.totalMinutes)
            : computedTotal;
        list.push({
          ...parsed,
          exerciseTypeName: typeof parsed.exerciseTypeName === 'string' ? parsed.exerciseTypeName : parsed.exerciseTypeId,
          time: typeof parsed.time === 'string' ? parsed.time : '08:00',
          timestamp:
            typeof parsed.timestamp === 'number' && Number.isFinite(parsed.timestamp)
              ? parsed.timestamp
              : rec.updatedAt || Date.now(),
          hours: Math.floor(totalMinutes / 60),
          minutes: totalMinutes % 60,
          totalMinutes,
          notes: typeof parsed.notes === 'string' ? parsed.notes : '',
          createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : rec.updatedAt || Date.now(),
          updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : rec.updatedAt || Date.now(),
        });
      }
    } catch {
      // Skip corrupted records
    }
  }
  return list.sort((a, b) => {
    const tsDiff = (b.timestamp ?? 0) - (a.timestamp ?? 0);
    if (tsDiff !== 0) return tsDiff;
    return (b.dateKey || '').localeCompare(a.dateKey || '');
  });
}

export async function deleteExerciseRecord(id: string): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_EXERCISES, 'readwrite');
    tx.objectStore(STORE_EXERCISES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete exercise'));
  });
}

export async function saveAdvisorReport(report: AdvisorReport): Promise<void> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const { iv, ciphertext } = await encryptPayload(key, report);
  const record: EncryptedRecord = {
    id: report.id,
    updatedAt: report.createdAt,
    iv,
    ciphertext,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_REPORTS, 'readwrite');
    tx.objectStore(STORE_REPORTS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted report'));
  });
}

export async function saveAdvisorReportsBatch(reports: AdvisorReport[]): Promise<void> {
  if (reports.length === 0) return;
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const encryptedRecords: EncryptedRecord[] = [];
  for (const report of reports) {
    const { iv, ciphertext } = await encryptPayload(key, report);
    encryptedRecords.push({
      id: report.id,
      updatedAt: report.createdAt || Date.now(),
      iv,
      ciphertext,
    });
  }

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_REPORTS, 'readwrite');
    const store = tx.objectStore(STORE_REPORTS);
    for (const r of encryptedRecords) {
      store.put(r);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted reports batch'));
  });
}

export async function loadAllAdvisorReports(): Promise<AdvisorReport[]> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const rawRecords = await new Promise<EncryptedRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_REPORTS, 'readonly');
    const req = tx.objectStore(STORE_REPORTS).getAll();
    req.onsuccess = () => resolve(req.result as EncryptedRecord[]);
    req.onerror = () => reject(req.error ?? new Error('Failed to read reports'));
  });

  const reports: AdvisorReport[] = [];
  for (const rec of rawRecords) {
    try {
      const parsed = await decryptPayload<AdvisorReport>(key, rec.iv, rec.ciphertext);
      reports.push({
        ...parsed,
        followUps: Array.isArray(parsed.followUps) ? parsed.followUps : [],
      });
    } catch {
      // Ignore unreadable records
    }
  }
  return reports.sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteAdvisorReport(id: string): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_REPORTS, 'readwrite');
    tx.objectStore(STORE_REPORTS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete report'));
  });
}

export async function savePreferences(prefs: AppPreferences): Promise<void> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const { iv, ciphertext } = await encryptPayload(key, prefs);
  const record: EncryptedRecord = {
    id: PREFS_RECORD_ID,
    updatedAt: Date.now(),
    iv,
    ciphertext,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PREFS, 'readwrite');
    tx.objectStore(STORE_PREFS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save encrypted preferences'));
  });
}

export async function loadPreferences(): Promise<AppPreferences> {
  const db = await openVaultDB();
  const key = await getOrCreateEncryptionKey(db);
  const raw = await new Promise<EncryptedRecord | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_PREFS, 'readonly');
    const req = tx.objectStore(STORE_PREFS).get(PREFS_RECORD_ID);
    req.onsuccess = () => resolve(req.result as EncryptedRecord | undefined);
    req.onerror = () => reject(req.error ?? new Error('Failed to load preferences'));
  });

  if (!raw) return DEFAULT_PREFERENCES;
  try {
    const decoded = await decryptPayload<Partial<AppPreferences>>(key, raw.iv, raw.ciphertext);
    const validProviders = new Set(['openrouter', 'openai', 'anthropic', 'mistral', 'groq', 'google', 'custom']);
    const storedAdvisor = decoded.advisor;
    const isValidProvider = storedAdvisor && validProviders.has(String(storedAdvisor.provider));
    const hydratedPersons =
      Array.isArray(decoded.persons) && decoded.persons.length > 0
        ? decoded.persons.slice(0, MAX_PERSONS)
        : [createDefaultPerson()];
    const activePersonId =
      decoded.activePersonId && hydratedPersons.some((p) => p.id === decoded.activePersonId)
        ? decoded.activePersonId
        : hydratedPersons[0].id;

    const hydratedLanguage: LanguageCode =
      decoded.language && VALID_LANGUAGE_CODES.has(decoded.language as LanguageCode)
        ? (decoded.language as LanguageCode)
        : getInitialStoredLanguage();

    return {
      ...DEFAULT_PREFERENCES,
      ...decoded,
      language: hydratedLanguage,
      persons: hydratedPersons,
      activePersonId,
      customSymptoms: Array.isArray(decoded.customSymptoms) ? decoded.customSymptoms : [],
      customTriggers: Array.isArray(decoded.customTriggers) ? decoded.customTriggers : [],
      customReliefs: Array.isArray(decoded.customReliefs) ? decoded.customReliefs : [],
      editedCatalogItems:
        decoded.editedCatalogItems && typeof decoded.editedCatalogItems === 'object'
          ? decoded.editedCatalogItems
          : {},
      hiddenCatalogIds: Array.isArray(decoded.hiddenCatalogIds) ? decoded.hiddenCatalogIds : [],
      customParameters: Array.isArray(decoded.customParameters) ? decoded.customParameters : [],
      hiddenParameterIds: Array.isArray(decoded.hiddenParameterIds) ? decoded.hiddenParameterIds : [],
      customVaccines: Array.isArray(decoded.customVaccines) ? decoded.customVaccines : [],
      vaccineOverrides:
        decoded.vaccineOverrides && typeof decoded.vaccineOverrides === 'object'
          ? decoded.vaccineOverrides
          : {},
      hiddenVaccineIds: Array.isArray(decoded.hiddenVaccineIds) ? decoded.hiddenVaccineIds : [],
      customExerciseTypes: Array.isArray(decoded.customExerciseTypes) ? decoded.customExerciseTypes : [],
      exerciseTypeOverrides:
        decoded.exerciseTypeOverrides && typeof decoded.exerciseTypeOverrides === 'object'
          ? decoded.exerciseTypeOverrides
          : {},
      hiddenExerciseTypeIds: Array.isArray(decoded.hiddenExerciseTypeIds) ? decoded.hiddenExerciseTypeIds : [],
      advisor: isValidProvider
        ? {
            ...DEFAULT_PREFERENCES.advisor,
            ...storedAdvisor,
            savedProfiles: Array.isArray(storedAdvisor.savedProfiles) ? storedAdvisor.savedProfiles : [],
          }
        : DEFAULT_PREFERENCES.advisor,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function deleteRecordsBatchByIds(ids: {
  entryIds?: string[];
  measurementIds?: string[];
  diagnosisIds?: string[];
  medicationIds?: string[];
  vaccinationIds?: string[];
  careVisitIds?: string[];
  exerciseIds?: string[];
  reportIds?: string[];
}): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      [
        STORE_ENTRIES,
        STORE_MEASUREMENTS,
        STORE_DIAGNOSES,
        STORE_MEDICATIONS,
        STORE_VACCINATIONS,
        STORE_CARE_VISITS,
        STORE_EXERCISES,
        STORE_REPORTS,
      ],
      'readwrite'
    );
    const eStore = tx.objectStore(STORE_ENTRIES);
    const mStore = tx.objectStore(STORE_MEASUREMENTS);
    const dStore = tx.objectStore(STORE_DIAGNOSES);
    const medStore = tx.objectStore(STORE_MEDICATIONS);
    const vacStore = tx.objectStore(STORE_VACCINATIONS);
    const careStore = tx.objectStore(STORE_CARE_VISITS);
    const exStore = tx.objectStore(STORE_EXERCISES);
    const rStore = tx.objectStore(STORE_REPORTS);
    for (const id of ids.entryIds ?? []) eStore.delete(id);
    for (const id of ids.measurementIds ?? []) mStore.delete(id);
    for (const id of ids.diagnosisIds ?? []) dStore.delete(id);
    for (const id of ids.medicationIds ?? []) medStore.delete(id);
    for (const id of ids.vaccinationIds ?? []) vacStore.delete(id);
    for (const id of ids.careVisitIds ?? []) careStore.delete(id);
    for (const id of ids.exerciseIds ?? []) exStore.delete(id);
    for (const id of ids.reportIds ?? []) rStore.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete linked person records'));
  });
}

export async function clearAllVaultData(): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      [
        STORE_ENTRIES,
        STORE_MEASUREMENTS,
        STORE_DIAGNOSES,
        STORE_MEDICATIONS,
        STORE_VACCINATIONS,
        STORE_CARE_VISITS,
        STORE_EXERCISES,
        STORE_REPORTS,
      ],
      'readwrite'
    );
    tx.objectStore(STORE_ENTRIES).clear();
    tx.objectStore(STORE_MEASUREMENTS).clear();
    tx.objectStore(STORE_DIAGNOSES).clear();
    tx.objectStore(STORE_MEDICATIONS).clear();
    tx.objectStore(STORE_VACCINATIONS).clear();
    tx.objectStore(STORE_CARE_VISITS).clear();
    tx.objectStore(STORE_EXERCISES).clear();
    tx.objectStore(STORE_REPORTS).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to erase local vault data'));
  });
}

export async function getVaultStorageSummary(): Promise<{
  encryptedRecordsCount: number;
  estimatedBytes: number;
  algorithm: string;
}> {
  const db = await openVaultDB();
  const getStoreBytes = (storeName: string) =>
    new Promise<{ count: number; bytes: number }>((resolve) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => {
        const items = req.result as EncryptedRecord[];
        let bytes = 0;
        for (const item of items) {
          bytes += (item.ciphertext?.byteLength ?? 0) + (item.iv?.byteLength ?? 0);
        }
        resolve({ count: items.length, bytes });
      };
      req.onerror = () => resolve({ count: 0, bytes: 0 });
    });

  const [
    entriesStat,
    measurementsStat,
    diagnosesStat,
    medicationsStat,
    vaccinationsStat,
    careVisitsStat,
    exercisesStat,
    reportsStat,
  ] = await Promise.all([
    getStoreBytes(STORE_ENTRIES),
    getStoreBytes(STORE_MEASUREMENTS),
    getStoreBytes(STORE_DIAGNOSES),
    getStoreBytes(STORE_MEDICATIONS),
    getStoreBytes(STORE_VACCINATIONS),
    getStoreBytes(STORE_CARE_VISITS),
    getStoreBytes(STORE_EXERCISES),
    getStoreBytes(STORE_REPORTS),
  ]);

  return {
    encryptedRecordsCount:
      entriesStat.count +
      measurementsStat.count +
      diagnosesStat.count +
      medicationsStat.count +
      vaccinationsStat.count +
      careVisitsStat.count +
      exercisesStat.count +
      reportsStat.count,
    estimatedBytes:
      entriesStat.bytes +
      measurementsStat.bytes +
      diagnosesStat.bytes +
      medicationsStat.bytes +
      vaccinationsStat.bytes +
      careVisitsStat.bytes +
      exercisesStat.bytes +
      reportsStat.bytes,
    algorithm: 'AES-256-GCM (Web Crypto)',
  };
}
