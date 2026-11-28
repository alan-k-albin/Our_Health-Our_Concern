import { Patient, TestReceipt, EncryptedRecord, QueueItem, CardDeviceStore, Prescription } from '../types';
import { generateCryptographicSeed, DEMO_PINS } from '../crypto/seedGenerator';
import { SEED_PRESCRIPTIONS } from '../config/seedPrescriptions';
import { db, isConnected, stripUndefined } from './firebase';
import { 
  collection, 
  doc, 
  setDoc, 
  onSnapshot, 
  query, 
  orderBy 
} from 'firebase/firestore';

const STORAGE_KEYS = {
  PATIENTS: 'carereceipt_patients',
  RECEIPTS: 'carereceipt_receipts',
  RECORDS: 'carereceipt_records',
  QUEUE: 'carereceipt_queue',
  PRESCRIPTIONS: 'carereceipt_prescriptions',
  INITIALIZED: 'carereceipt_initialized_crypto_v1',
  CARD_PREFIX: 'carereceipt_card_',
};

class StorageService {
  private listeners: Map<string, Set<(data: any) => void>> = new Map();
  private broadcastChannel: BroadcastChannel | null = null;
  private isInitializing: Promise<void> | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.broadcastChannel = new BroadcastChannel('carereceipt_sync_channel');
        this.broadcastChannel.onmessage = (event) => {
          const { key, data } = event.data;
          this.notifyLocalListeners(key, data);
        };
      } catch {
        // Fallback
      }
      this.initStorage();
    }
  }

  public async initStorage(forceReset = false): Promise<void> {
    if (typeof window === 'undefined') return;

    if (this.isInitializing) {
      await this.isInitializing;
      if (!forceReset && localStorage.getItem(STORAGE_KEYS.INITIALIZED)) {
        return;
      }
    }

    const isInitialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED);
    if (!isInitialized || forceReset) {
      this.isInitializing = (async () => {
        try {
          const seed = await generateCryptographicSeed();

          // 1. Central / Firestore storage receives ONLY ciphertext & metadata
          localStorage.setItem(STORAGE_KEYS.PATIENTS, JSON.stringify(seed.patients));
          localStorage.setItem(STORAGE_KEYS.RECEIPTS, JSON.stringify(seed.receipts));
          localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(seed.records));
          localStorage.setItem(STORAGE_KEYS.QUEUE, JSON.stringify(seed.queue));
          localStorage.setItem(STORAGE_KEYS.PRESCRIPTIONS, JSON.stringify(SEED_PRESCRIPTIONS));
          localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');

          // 2. Physical Card Stores (stored strictly in card-only device keys)
          // NEVER sent to Firestore or central storage!
          for (const [patientId, cardStore] of Object.entries(seed.cardStores)) {
            localStorage.setItem(
              `${STORAGE_KEYS.CARD_PREFIX}${patientId}`,
              JSON.stringify(cardStore)
            );
          }

          // Sync to Firestore in background without blocking local initialization
          if (isConnected && db) {
            this.syncSeedToFirestore(seed);
          }

          this.broadcast(STORAGE_KEYS.PATIENTS, seed.patients);
          this.broadcast(STORAGE_KEYS.RECEIPTS, seed.receipts);
          this.broadcast(STORAGE_KEYS.RECORDS, seed.records);
          this.broadcast(STORAGE_KEYS.QUEUE, seed.queue);
        } catch (e) {
          console.error('Error generating cryptographic seed:', e);
        } finally {
          this.isInitializing = null;
        }
      })();

      return this.isInitializing;
    }
  }

  private async syncSeedToFirestore(seed: { patients: Patient[]; receipts: TestReceipt[]; records: EncryptedRecord[]; queue: QueueItem[] }) {
    if (!db) return;
    try {
      for (const p of seed.patients) {
        setDoc(doc(db, 'patients', p.id), stripUndefined(p), { merge: true }).catch(() => {});
      }
      for (const r of seed.receipts) {
        setDoc(doc(db, 'receipts', r.receiptId), stripUndefined(r), { merge: true }).catch(() => {});
      }
      for (const rec of seed.records) {
        setDoc(doc(db, 'records', rec.recordId), stripUndefined(rec), { merge: true }).catch(() => {});
      }
      for (const q of seed.queue) {
        setDoc(doc(db, 'queue', q.id), stripUndefined(q), { merge: true }).catch(() => {});
      }
    } catch {
      // Ignore background sync errors in offline mode
    }
  }

  private broadcast(key: string, data: any) {
    this.notifyLocalListeners(key, data);
    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({ key, data });
      } catch {
        // Ignore
      }
    }
  }

  private notifyLocalListeners(key: string, data: any) {
    const subs = this.listeners.get(key);
    if (subs) {
      subs.forEach((cb) => cb(data));
    }
  }

  // Patients (Holds public key and recovery-wrapped copy; NO PIN-wrapped key or card secret)
  public getPatients(): Patient[] {
    const raw = localStorage.getItem(STORAGE_KEYS.PATIENTS);
    return raw ? JSON.parse(raw) : [];
  }

  public getPatient(id: string): Patient | undefined {
    return this.getPatients().find((p) => p.id === id);
  }

  public addPatient(patient: Patient): void {
    const sanitizedPatient = stripUndefined(patient);
    const patients = this.getPatients();
    const updated = [...patients.filter((p) => p.id !== sanitizedPatient.id), sanitizedPatient];
    localStorage.setItem(STORAGE_KEYS.PATIENTS, JSON.stringify(updated));
    this.broadcast(STORAGE_KEYS.PATIENTS, updated);

    if (isConnected && db) {
      setDoc(doc(db, 'patients', sanitizedPatient.id), sanitizedPatient).catch((e) =>
        console.warn('Firestore addPatient error:', e)
      );
    }
  }

  // Card Device Store (Stored strictly on-device for the physical card/wallet)
  public getCardStore(patientId: string): CardDeviceStore | null {
    const raw = localStorage.getItem(`${STORAGE_KEYS.CARD_PREFIX}${patientId}`);
    return raw ? JSON.parse(raw) : null;
  }

  public saveCardStore(store: CardDeviceStore): void {
    localStorage.setItem(
      `${STORAGE_KEYS.CARD_PREFIX}${store.patientId}`,
      JSON.stringify(store)
    );
  }

  // Receipts
  public getReceipts(patientPublicId?: string): TestReceipt[] {
    const raw = localStorage.getItem(STORAGE_KEYS.RECEIPTS);
    const all: TestReceipt[] = raw ? JSON.parse(raw) : [];
    if (patientPublicId) {
      return all.filter((r) => r.patientPublicId === patientPublicId);
    }
    return all;
  }

  public addReceipt(receipt: TestReceipt): void {
    const sanitizedReceipt = stripUndefined(receipt);
    const receipts = this.getReceipts();
    const updated = [sanitizedReceipt, ...receipts.filter((r) => r.receiptId !== sanitizedReceipt.receiptId)];
    localStorage.setItem(STORAGE_KEYS.RECEIPTS, JSON.stringify(updated));
    this.broadcast(STORAGE_KEYS.RECEIPTS, updated);

    if (isConnected && db) {
      setDoc(doc(db, 'receipts', sanitizedReceipt.receiptId), sanitizedReceipt).catch((e) =>
        console.warn('Firestore addReceipt error:', e)
      );
    }
  }

  // Encrypted Records
  public getEncryptedRecords(patientPublicId?: string): EncryptedRecord[] {
    const raw = localStorage.getItem(STORAGE_KEYS.RECORDS);
    const all: EncryptedRecord[] = raw ? JSON.parse(raw) : [];
    if (patientPublicId) {
      return all.filter((r) => r.patientPublicId === patientPublicId);
    }
    return all;
  }

  public addEncryptedRecord(record: EncryptedRecord): void {
    const sanitizedRecord = stripUndefined(record);
    const records = this.getEncryptedRecords();
    const updated = [sanitizedRecord, ...records.filter((r) => r.recordId !== sanitizedRecord.recordId)];
    localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(updated));
    this.broadcast(STORAGE_KEYS.RECORDS, updated);

    if (isConnected && db) {
      setDoc(doc(db, 'records', sanitizedRecord.recordId), sanitizedRecord).catch((e) =>
        console.warn('Firestore addRecord error:', e)
      );
    }
  }

  // Queue
  public getQueue(department?: string): QueueItem[] {
    const raw = localStorage.getItem(STORAGE_KEYS.QUEUE);
    const all: QueueItem[] = raw ? JSON.parse(raw) : [];
    if (department) {
      return all.filter((q) => q.department === department);
    }
    return all;
  }

  public enqueue(item: QueueItem): void {
    const sanitizedItem = stripUndefined(item);
    const queue = this.getQueue();
    const updated = [...queue, sanitizedItem];
    localStorage.setItem(STORAGE_KEYS.QUEUE, JSON.stringify(updated));
    this.broadcast(STORAGE_KEYS.QUEUE, updated);

    if (isConnected && db) {
      setDoc(doc(db, 'queue', sanitizedItem.id), sanitizedItem).catch((e) =>
        console.warn('Firestore enqueue error:', e)
      );
    }
  }

  public updateQueueStatus(id: string, status: QueueItem['status']): void {
    const queue = this.getQueue();
    const updated = queue.map((item) => (item.id === id ? { ...item, status } : item));
    localStorage.setItem(STORAGE_KEYS.QUEUE, JSON.stringify(updated));
    this.broadcast(STORAGE_KEYS.QUEUE, updated);

    if (isConnected && db) {
      setDoc(doc(db, 'queue', id), stripUndefined({ status }), { merge: true }).catch((e) =>
        console.warn('Firestore updateQueueStatus error:', e)
      );
    }
  }

  // Subscriptions
  public subscribeToQueue(callback: (queue: QueueItem[]) => void): () => void {
    const key = STORAGE_KEYS.QUEUE;
    if (!this.listeners.has(key)) {
      this.listeners.set(key, new Set());
    }
    const set = this.listeners.get(key)!;
    set.add(callback);

    callback(this.getQueue());

    let unsubscribeFirestore: (() => void) | null = null;
    if (isConnected && db) {
      try {
        const q = query(collection(db, 'queue'), orderBy('createdAt', 'asc'));
        unsubscribeFirestore = onSnapshot(q, (snapshot) => {
          if (!snapshot.empty) {
            const items = snapshot.docs.map((doc) => doc.data() as QueueItem);
            localStorage.setItem(STORAGE_KEYS.QUEUE, JSON.stringify(items));
            this.broadcast(STORAGE_KEYS.QUEUE, items);
          }
        });
      } catch (e) {
        console.warn('Firestore realtime queue fallback:', e);
      }
    }

    return () => {
      set.delete(callback);
      if (unsubscribeFirestore) unsubscribeFirestore();
    };
  }

  public subscribeToReceipts(callback: (receipts: TestReceipt[]) => void): () => void {
    const key = STORAGE_KEYS.RECEIPTS;
    if (!this.listeners.has(key)) {
      this.listeners.set(key, new Set());
    }
    const set = this.listeners.get(key)!;
    set.add(callback);

    callback(this.getReceipts());

    return () => {
      set.delete(callback);
    };
  }

  // Prescriptions
  public getPrescriptions(patientId?: string): Prescription[] {
    const raw = localStorage.getItem(STORAGE_KEYS.PRESCRIPTIONS);
    const all: Prescription[] = raw ? JSON.parse(raw) : [];
    if (patientId) {
      return all.filter((p) => p.patientId === patientId);
    }
    return all;
  }

  public addPrescription(prescription: Prescription): void {
    const existing = this.getPrescriptions();
    const updated = [prescription, ...existing.filter((p) => p.id !== prescription.id)];
    localStorage.setItem(STORAGE_KEYS.PRESCRIPTIONS, JSON.stringify(updated));
    this.broadcast(STORAGE_KEYS.PRESCRIPTIONS, updated);
  }

  public updatePrescriptionStatus(
    id: string, 
    dispensed: boolean, 
    pharmacistName?: string
  ): void {
    const existing = this.getPrescriptions();
    const updated = existing.map((p) =>
      p.id === id
        ? {
            ...p,
            dispensed,
            dispensedAt: dispensed ? new Date().toISOString() : undefined,
            pharmacistName: pharmacistName || p.pharmacistName,
          }
        : p
    );
    localStorage.setItem(STORAGE_KEYS.PRESCRIPTIONS, JSON.stringify(updated));
    this.broadcast(STORAGE_KEYS.PRESCRIPTIONS, updated);
  }

  public subscribeToPrescriptions(callback: (prescriptions: Prescription[]) => void): () => void {
    const key = STORAGE_KEYS.PRESCRIPTIONS;
    if (!this.listeners.has(key)) {
      this.listeners.set(key, new Set());
    }
    const set = this.listeners.get(key)!;
    set.add(callback);

    callback(this.getPrescriptions());

    return () => {
      set.delete(callback);
    };
  }

  public async resetDemoData(): Promise<void> {
    await this.initStorage(true);
  }

  public getDemoPin(patientId: string): string {
    return DEMO_PINS[patientId] || '123456';
  }
}

export const storageService = new StorageService();
export { stripUndefined };
