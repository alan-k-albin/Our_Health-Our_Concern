import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import { 
  CreditCard, 
  ShieldCheck, 
  Lock, 
  Unlock, 
  RotateCcw, 
  Key, 
  Clock, 
  AlertTriangle, 
  Cpu, 
  Users, 
  FileText, 
  Timer, 
  Eye,
  EyeOff,
  Smartphone,
  CheckCircle2
} from 'lucide-react';
import { storageService } from '../services/storage';
import { getApprovedPatientSummary, PatientSummary } from '../services/patientSummary';
import { 
  derivePinWrappingKey, 
  unwrapPrivateKey, 
  decryptRecordPayload, 
  checkPinRateLimit, 
  recordPinAttempt, 
  benchmarkKdf, 
  verifyReceipt,
  deriveRecoveryWrappingKey,
  wrapPrivateKey,
  randomBytes,
  bytesToHex
} from '../crypto/core';
import { 
  getChannelSession, 
  sendPatientChannelPayload, 
  ChannelDoc, 
  PatientHandshakePayload 
} from '../services/channelHandshake';
import { HOSPITAL_REGISTRY } from '../config/hospitals';
import { Patient, TestReceipt, DecryptedRecordPayload, QueueItem } from '../types';
import { QueueAlertBanner } from '../components/queue/QueueAlertBanner';

export const CardWallet: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('P-1005'); // Default to Ananya Sen (Hero)
  const [activePatient, setActivePatient] = useState<Patient | null>(null);
  const [receipts, setReceipts] = useState<TestReceipt[]>([]);
  const [verifiedReceiptIds, setVerifiedReceiptIds] = useState<Set<string>>(new Set());
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [showCardBack, setShowCardBack] = useState<boolean>(false);

  // In-Memory ONLY Session State (Never persisted)
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [sessionSecondsLeft, setSessionSecondsLeft] = useState<number>(0);
  const [decryptedRecords, setDecryptedRecords] = useState<DecryptedRecordPayload[]>([]);
  
  // Channel Pairing State (Part B: Phone-to-Doctor Handshake)
  const [showPairModal, setShowPairModal] = useState<boolean>(false);
  const [pairSessionIdInput, setPairSessionIdInput] = useState<string>('');
  const [activeChannelDoc, setActiveChannelDoc] = useState<ChannelDoc | null>(null);
  const [pairPinInput, setPairPinInput] = useState<string>('');
  const [pairShareReceipts, setPairShareReceipts] = useState<boolean>(true);
  const [pairShareHistory, setPairShareHistory] = useState<boolean>(true);
  const [pairError, setPairError] = useState<string | null>(null);
  const [pairMatchCode, setPairMatchCode] = useState<string | null>(null);
  const [isPairingSending, setIsPairingSending] = useState<boolean>(false);
  
  // PIN modal & rate limit state
  const [pinInput, setPinInput] = useState<string>('');
  const [showPinModal, setShowPinModal] = useState<boolean>(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [remainingAttempts, setRemainingAttempts] = useState<number>(3);
  const [lockoutSeconds, setLockoutSeconds] = useState<number>(0);
  const [isDerivingKey, setIsDerivingKey] = useState<boolean>(false);

  // Recovery modal state
  const [showRecoveryModal, setShowRecoveryModal] = useState<boolean>(false);
  const [recoveryCodeInput, setRecoveryCodeInput] = useState<string>('');
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [recoverySuccess, setRecoverySuccess] = useState<string | null>(null);

  // Benchmarking state
  const [benchmarkLogs, setBenchmarkLogs] = useState<{ iterations: number; elapsedMs: number }[]>([]);
  const [isBenchmarking, setIsBenchmarking] = useState<boolean>(false);

  // Queue state for 5-tokens-ahead alert
  const [allQueue, setAllQueue] = useState<QueueItem[]>([]);
  const [activeQueueItem, setActiveQueueItem] = useState<QueueItem | null>(null);

  // Demo Mode state (defaults to false)
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('carereceipt_demo_mode');
    return saved !== null ? saved === 'true' : false;
  });

  const [patientSummary, setPatientSummary] = useState<PatientSummary | null>(null);
  const [summaryLang, setSummaryLang] = useState<'en' | 'hi' | 'ml'>('en');

  useEffect(() => {
    if (activePatient) {
      setPatientSummary(getApprovedPatientSummary(activePatient.id));
    } else {
      setPatientSummary(null);
    }
  }, [activePatient]);

  useEffect(() => {
    const demoHandler = () => {
      const saved = localStorage.getItem('carereceipt_demo_mode');
      setIsDemoMode(saved !== null ? saved === 'true' : false);
    };
    window.addEventListener('carereceipt_demo_mode_changed', demoHandler);
    return () => window.removeEventListener('carereceipt_demo_mode_changed', demoHandler);
  }, []);

  // Ref to hold unmounted cleanup
  const sessionTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Queue Subscription
  useEffect(() => {
    const unsub = storageService.subscribeToQueue((items) => {
      setAllQueue(items);
      if (activePatient) {
        const item = items.find((q) => q.patientPublicId === activePatient.id && q.status === 'waiting');
        setActiveQueueItem(item || null);
      }
    });
    return unsub;
  }, [activePatient]);

  // Auto-open pairing modal if channel parameter present in URL (Part B)
  useEffect(() => {
    const channelParam = searchParams.get('channel');
    if (channelParam) {
      setPairSessionIdInput(channelParam);
      setShowPairModal(true);
      getChannelSession(channelParam)
        .then((doc) => {
          if (doc) setActiveChannelDoc(doc);
        })
        .catch((err) => {
          setPairError(err.message || 'Invalid or expired channel pairing link');
        });
    }
  }, [searchParams]);

  // 1. Initial Load & Subscriptions
  useEffect(() => {
    storageService.initStorage().then(() => {
      const allPatients = storageService.getPatients();
      setPatients(allPatients);
      const urlPatientId = searchParams.get('patientId');
      const targetId = urlPatientId || selectedPatientId;
      setSelectedPatientId(targetId);
    });
  }, [searchParams]);

  useEffect(() => {
    if (!selectedPatientId) return;
    const patient = storageService.getPatient(selectedPatientId);
    if (patient) {
      setActivePatient(patient);
      const patientReceipts = storageService.getReceipts(patient.id);
      setReceipts(patientReceipts);

      // Verify all receipts offline using bundled hospital public keys
      const verifiedSet = new Set<string>();
      Promise.all(
        patientReceipts.map(async (r) => {
          const hospital = HOSPITAL_REGISTRY.get(r.issuerHospitalId);
          if (hospital) {
            const valid = await verifyReceipt(r, hospital.publicKeyJwk);
            if (valid) verifiedSet.add(r.receiptId);
          }
        })
      ).then(() => {
        setVerifiedReceiptIds(verifiedSet);
      });

      // Generate offline card QR code
      const qrPayload = JSON.stringify({
        id: patient.id,
        name: patient.name,
        pk: patient.publicKeyHex.slice(0, 32) + '...',
        receipts: patientReceipts.map((r) => ({
          code: r.testCode,
          date: r.performedAt.slice(0, 10),
          iss: r.issuerHospitalId,
        })),
      });
      QRCode.toDataURL(qrPayload, { width: 200, margin: 1 }).then(setQrDataUrl);

      // Reset any active session when switching patients
      lockSession();
    }
  }, [selectedPatientId]);

  // Rate-limiting check on modal open
  useEffect(() => {
    if (activePatient) {
      const status = checkPinRateLimit(activePatient.id);
      setRemainingAttempts(status.remainingAttempts);
      setLockoutSeconds(status.lockoutSecondsRemaining);
    }
  }, [activePatient, showPinModal]);

  // Lockout countdown timer
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (lockoutSeconds > 0) {
      timer = setInterval(() => {
        setLockoutSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(timer!);
            if (activePatient) {
              const status = checkPinRateLimit(activePatient.id);
              setRemainingAttempts(status.remainingAttempts);
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [lockoutSeconds, activePatient]);

  // Active Session 10-minute timer with auto re-lock
  useEffect(() => {
    if (isUnlocked && sessionSecondsLeft > 0) {
      sessionTimerRef.current = setInterval(() => {
        setSessionSecondsLeft((prev) => {
          if (prev <= 1) {
            lockSession();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
    };
  }, [isUnlocked, sessionSecondsLeft]);

  // Cleanup on unmount (guarantees in-memory decrypted content is wiped on route departure)
  useEffect(() => {
    return () => {
      lockSession();
    };
  }, []);

  const lockSession = () => {
    setIsUnlocked(false);
    setSessionSecondsLeft(0);
    setDecryptedRecords([]);
    setPinInput('');
    setPinError(null);
    if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
  };

  // PIN Unlock Submission
  const handlePinUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatient) return;

    if (lockoutSeconds > 0) {
      setPinError(`Device locked due to multiple failed attempts. Wait ${lockoutSeconds}s.`);
      return;
    }

    if (!/^\d{6}$/.test(pinInput)) {
      setPinError('Please enter a valid 6-digit numeric PIN');
      return;
    }

    setIsDerivingKey(true);
    setPinError(null);

    try {
      // 1. Get physical card store (cardSecret and salt)
      const cardStore = storageService.getCardStore(activePatient.id);
      if (!cardStore) {
        throw new Error('Physical card secret not found on this device');
      }

      const salt = new Uint8Array(
        cardStore.saltHex.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16))
      );

      // 2. Derive wrapping key from PIN + cardSecret
      const wrappingKey = await derivePinWrappingKey(
        pinInput,
        cardStore.cardSecretHex,
        salt,
        cardStore.iterations
      );

      // 3. Attempt to unwrap patient private key
      // AES-GCM tag verification will fail if PIN is wrong
      let patientPrivateKey: CryptoKey;
      try {
        const [ivHex, wrappedHex] = cardStore.wrappedPrivateKeyPinHex.includes(':')
          ? cardStore.wrappedPrivateKeyPinHex.split(':')
          : [cardStore.saltHex.slice(0, 24), cardStore.wrappedPrivateKeyPinHex];

        patientPrivateKey = await unwrapPrivateKey(
          wrappedHex,
          ivHex,
          wrappingKey,
          'deriveKey'
        );
      } catch {
        // Record failed attempt
        const status = recordPinAttempt(activePatient.id, false);
        setRemainingAttempts(status.remainingAttempts);
        setLockoutSeconds(status.lockoutSecondsRemaining);
        if (status.lockoutSecondsRemaining > 0) {
          throw new Error(
            `3 failed attempts. Card locked for ${status.lockoutSecondsRemaining} seconds.`
          );
        } else {
          throw new Error(
            `Incorrect 6-digit PIN. ${status.remainingAttempts} attempt(s) remaining.`
          );
        }
      }

      // 4. PIN is correct! Record success
      recordPinAttempt(activePatient.id, true);

      // 5. Decrypt all encrypted records for this patient strictly in memory
      const encryptedRecords = storageService.getEncryptedRecords(activePatient.id);
      const decryptedList: DecryptedRecordPayload[] = [];
      for (const rec of encryptedRecords) {
        try {
          const decrypted = await decryptRecordPayload(
            {
              ciphertextHex: rec.ciphertextHex,
              ivHex: rec.ivHex,
              ephemeralPublicKeyJwk: rec.ephemeralPublicKeyJwk,
              wrappedContentKeyHex: rec.wrappedContentKeyHex,
            },
            patientPrivateKey
          );
          decryptedList.push(decrypted);
        } catch (decErr) {
          console.warn(`Failed decrypting record ${rec.recordId}:`, decErr);
        }
      }

      // Set active in-memory session: 10 minutes (600 seconds)
      setIsUnlocked(true);
      setSessionSecondsLeft(600);
      setDecryptedRecords(decryptedList);
      setShowPinModal(false);
      setPinInput('');
    } catch (err: any) {
      setPinError(err.message || 'Decryption failed');
    } finally {
      setIsDerivingKey(false);
    }
  };

  // Recovery Code Flow (Re-keys card with new PIN)
  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatient) return;

    try {
      setRecoveryError(null);
      // Parse recovery blob from patient: iv:salt:wrapped
      const parts = activePatient.wrappedPrivateKeyRecoveryHex.split(':');
      if (parts.length !== 3) {
        throw new Error('Invalid recovery blob structure');
      }
      const [ivHex, saltHex, wrappedHex] = parts;
      const salt = new Uint8Array(saltHex.match(/.{1,2}/g)!.map((b) => parseInt(b, 16)));

      // Derive key from recovery code
      const recoveryKey = await deriveRecoveryWrappingKey(recoveryCodeInput, salt);
      const privateKey = await unwrapPrivateKey(wrappedHex, ivHex, recoveryKey, 'deriveKey');

      // Re-key card with a fresh PIN and fresh 256-bit card secret
      const newCardSecret = randomBytes(32);
      const newCardSecretHex = bytesToHex(newCardSecret);
      const newPinSalt = randomBytes(16);
      const defaultNewPin = '123456';

      const newPinWrappingKey = await derivePinWrappingKey(
        defaultNewPin,
        newCardSecretHex,
        newPinSalt
      );
      const { wrappedHex: newWrappedHex, ivHex: newIvHex } = await wrapPrivateKey(privateKey, newPinWrappingKey);

      // Save updated card store
      storageService.saveCardStore({
        patientId: activePatient.id,
        cardSecretHex: newCardSecretHex,
        wrappedPrivateKeyPinHex: `${newIvHex}:${newWrappedHex}`,
        saltHex: bytesToHex(newPinSalt),
        iterations: 150000,
        updatedAt: new Date().toISOString(),
      });

      setRecoverySuccess(
        `Card successfully restored! Default PIN reset to 123456 with fresh card secret.`
      );
      setTimeout(() => {
        setShowRecoveryModal(false);
        setRecoverySuccess(null);
        setRecoveryCodeInput('');
      }, 2500);
    } catch (err: any) {
      setRecoveryError(err.message || 'Recovery unwrap failed. Check code.');
    }
  };

  // Run PBKDF2 Benchmarks live on this device
  const handleRunBenchmark = async () => {
    setIsBenchmarking(true);
    const iterationLevels = [50000, 100000, 150000];
    const results: { iterations: number; elapsedMs: number }[] = [];

    for (const iter of iterationLevels) {
      const res = await benchmarkKdf(iter);
      results.push(res);
    }

    setBenchmarkLogs(results);
    setIsBenchmarking(false);
  };

  // Verify or lookup channel session (Part B: Phone-to-Doctor Handshake)
  const handleVerifyChannel = async (idToVerify?: string) => {
    const targetId = (idToVerify || pairSessionIdInput).trim().toUpperCase();
    if (!targetId) {
      setPairError('Please enter a session code or scan a QR');
      return;
    }
    setPairError(null);
    try {
      const channel = await getChannelSession(targetId);
      if (!channel) {
        setPairError(`Channel ${targetId} not found or expired (2-minute window)`);
        return;
      }
      setActiveChannelDoc(channel);
    } catch (err: any) {
      setPairError(err.message || 'Failed to retrieve channel session');
    }
  };

  // Submit handshake from patient phone (Part B)
  const handlePairSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatient || !activeChannelDoc) return;

    if (!/^\d{6}$/.test(pairPinInput)) {
      setPairError('Please enter your 6-digit Card PIN');
      return;
    }

    const rateStatus = checkPinRateLimit(activePatient.id);
    if (rateStatus.lockoutSecondsRemaining > 0) {
      setPairError(`Device locked. Please wait ${rateStatus.lockoutSecondsRemaining}s.`);
      return;
    }

    setIsPairingSending(true);
    setPairError(null);

    try {
      // 1. Get physical card store and unwrap patient private key
      const cardStore = storageService.getCardStore(activePatient.id);
      if (!cardStore) {
        throw new Error('Card cryptographic store not found on this device');
      }

      const salt = new Uint8Array(
        cardStore.saltHex.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16))
      );

      const wrappingKey = await derivePinWrappingKey(
        pairPinInput,
        cardStore.cardSecretHex,
        salt,
        cardStore.iterations
      );

      let patientPrivateKey: CryptoKey;
      try {
        const [ivHex, wrappedHex] = cardStore.wrappedPrivateKeyPinHex.includes(':')
          ? cardStore.wrappedPrivateKeyPinHex.split(':')
          : [cardStore.saltHex.slice(0, 24), cardStore.wrappedPrivateKeyPinHex];

        patientPrivateKey = await unwrapPrivateKey(
          wrappedHex,
          ivHex,
          wrappingKey,
          'deriveKey'
        );
      } catch {
        const status = recordPinAttempt(activePatient.id, false);
        if (status.lockoutSecondsRemaining > 0) {
          throw new Error(`3 failed attempts. Card locked for ${status.lockoutSecondsRemaining}s.`);
        }
        throw new Error(`Incorrect PIN. ${status.remainingAttempts} attempt(s) remaining.`);
      }

      recordPinAttempt(activePatient.id, true);

      // 2. Decrypt records locally if consented
      const decryptedList: DecryptedRecordPayload[] = [];
      if (pairShareHistory) {
        const encryptedRecords = storageService.getEncryptedRecords(activePatient.id);
        for (const rec of encryptedRecords) {
          try {
            const dec = await decryptRecordPayload(
              {
                ciphertextHex: rec.ciphertextHex,
                ivHex: rec.ivHex,
                ephemeralPublicKeyJwk: rec.ephemeralPublicKeyJwk,
                wrappedContentKeyHex: rec.wrappedContentKeyHex,
              },
              patientPrivateKey
            );
            decryptedList.push(dec);
          } catch (decErr) {
            console.warn(`Failed decrypting record ${rec.recordId} for transfer:`, decErr);
          }
        }
      }

      // 3. Assemble patient handshake payload
      const payload: PatientHandshakePayload = {
        patientId: activePatient.id,
        patientName: activePatient.name,
        receipts: pairShareReceipts ? receipts : [],
        decryptedRecords: decryptedList,
        consent: {
          shareReceipts: pairShareReceipts,
          shareHistory: pairShareHistory,
        },
      };

      // 4. Encrypt to doctor ephemeral public key and update channel
      const result = await sendPatientChannelPayload(
        activeChannelDoc.sessionId,
        payload,
        activeChannelDoc.doctorEphPubJwk
      );

      setPairMatchCode(result.matchCode);
    } catch (err: any) {
      setPairError(err.message || 'Pairing transmission failed');
    } finally {
      setIsPairingSending(false);
    }
  };

  const handleClosePairModal = () => {
    setShowPairModal(false);
    setPairSessionIdInput('');
    setActiveChannelDoc(null);
    setPairPinInput('');
    setPairMatchCode(null);
    setPairError(null);
    if (searchParams.has('channel')) {
      searchParams.delete('channel');
      setSearchParams(searchParams);
    }
  };

  if (!activePatient) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="text-slate-500 text-sm">Loading card wallet...</div>
      </div>
    );
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-6 space-y-6">
      {/* Top Patient Selector for Hackathon Demo */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-sky-600" />
          <span className="font-bold text-sm text-slate-800">Select Demo Cardholder:</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {patients.map((p) => {
            const isSelected = p.id === selectedPatientId;
            return (
              <button
                key={p.id}
                onClick={() => {
                  setSelectedPatientId(p.id);
                  setSearchParams({ patientId: p.id });
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{p.name}</span>
                <span className="text-[10px] opacity-80">({p.id})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Queue Token & 5-Tokens-Ahead Alert Modality */}
      {activeQueueItem && (
        <QueueAlertBanner
          userTokenNumber={activeQueueItem.tokenNumber}
          queue={allQueue}
          servedCount={0}
          alertMode={activeQueueItem.alertMode}
          department={activeQueueItem.department}
        />
      )}

      {/* Main Card Graphic & Actions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Virtual Health Card (Left Column) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 text-lg flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-600" />
              <span>{t('card.title')}</span>
            </h2>
            <button
              onClick={() => setShowCardBack(!showCardBack)}
              className="text-xs font-semibold text-sky-600 hover:text-sky-700 flex items-center gap-1"
            >
              {showCardBack ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{showCardBack ? t('card.showFront') : t('card.flipToBack')}</span>
            </button>
          </div>

          {/* Realistic Card Representation */}
          <div
            className={`w-full max-w-md mx-auto aspect-[1.586/1] rounded-2xl p-6 text-white shadow-2xl relative overflow-hidden transition-all duration-300 ${
              showCardBack
                ? 'bg-gradient-to-tr from-slate-900 via-sky-950 to-slate-900 border border-slate-700'
                : 'bg-gradient-to-tr from-emerald-800 via-teal-900 to-slate-900 border border-emerald-500/30'
            }`}
          >
            {/* Card Background Pattern */}
            <div className="absolute inset-0 bg-[radial-gradient(#ffffff0a_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

            {!showCardBack ? (
              /* CARD FRONT */
              <div className="h-full flex flex-col justify-between relative z-10">
                {/* Header: Chip + Logo */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {/* EMV Chip Graphic */}
                    <div className="w-12 h-9 rounded-md bg-gradient-to-br from-amber-200 via-amber-400 to-amber-500 p-1 flex flex-col justify-between shadow border border-amber-300">
                      <div className="w-full h-[1px] bg-amber-600/60" />
                      <div className="flex justify-between items-center h-full">
                        <div className="w-[1px] h-full bg-amber-600/60" />
                        <Cpu className="w-4 h-4 text-amber-800/80" />
                        <div className="w-[1px] h-full bg-amber-600/60" />
                      </div>
                      <div className="w-full h-[1px] bg-amber-600/60" />
                    </div>

                    {/* Contactless waves icon */}
                    <div className="text-emerald-300 opacity-80">
                      <svg className="w-6 h-6 rotate-90" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0" />
                      </svg>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="font-extrabold text-sm tracking-wider text-emerald-200">
                      CareReceipt
                    </span>
                    <span className="block text-[9px] text-emerald-400 font-mono">
                      {t('card.offlineVerifiableBadge')}
                    </span>
                  </div>
                </div>

                {/* Cardholder Details */}
                <div className="space-y-1">
                  <div className="text-xs uppercase tracking-widest text-emerald-300/80 font-semibold">
                    {t('card.patientMedicalCard')}
                  </div>
                  <div className="text-xl font-bold tracking-wide text-white drop-shadow">
                    {activePatient.name}
                  </div>
                  <div className="text-xs text-emerald-200/90 font-mono flex items-center gap-3">
                    <span>ID: {activePatient.id}</span>
                    <span>•</span>
                    <span>{t('card.age')}: {activePatient.age}y</span>
                    <span>•</span>
                    <span>{t('card.bloodGroup')}: <strong className="text-white">{activePatient.bloodGroup}</strong></span>
                  </div>
                </div>

                {/* Footer Badges */}
                <div className="flex items-center justify-between text-[11px] pt-2 border-t border-emerald-500/20">
                  <div className="flex items-center gap-1 text-emerald-300">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{t('card.ecdhRegistered')}</span>
                  </div>
                  <div className="flex items-center gap-1 text-amber-300 font-semibold">
                    {activePatient.accessibility.mobility === 'wheelchair' && `♿ ${t('card.wheelchairPriority')}`}
                    {activePatient.accessibility.vision === 'low-vision' && `👁 ${t('card.highContrast')}`}
                    {activePatient.accessibility.hearing === 'deaf' && `🧏 ${t('card.visualAlert')}`}
                  </div>
                </div>
              </div>
            ) : (
              /* CARD BACK (QR Code + Receipts) */
              <div className="h-full flex items-center justify-between gap-4 relative z-10">
                <div className="space-y-2 flex-1">
                  <div className="text-xs font-bold text-sky-300 uppercase tracking-wider">
                    {t('card.offlineQrTitle')}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    {t('card.offlineQrDesc')}
                  </p>
                  <div className="text-[10px] text-slate-400 font-mono pt-1">
                    {t('card.receiptsAttached')}: {receipts.length} <br />
                    {t('card.publicKey')}: {activePatient.publicKeyHex.slice(0, 16)}...
                  </div>
                </div>

                {qrDataUrl && (
                  <div className="p-2 bg-white rounded-xl shadow-lg shrink-0">
                    <img src={qrDataUrl} alt="Offline Health Card QR" className="w-28 h-28" />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* PIN Lock / Unlock Session Status Card */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {isUnlocked ? (
                  <Unlock className="w-5 h-5 text-emerald-600" />
                ) : (
                  <Lock className="w-5 h-5 text-amber-600" />
                )}
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    {isUnlocked ? 'Active Decrypted Session' : 'Protected Card History'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isUnlocked
                      ? 'Full clinical observations decrypted in memory.'
                      : 'Enter 6-digit card PIN to decrypt medical records.'}
                  </p>
                </div>
              </div>

              {isUnlocked ? (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
                    <Timer className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                    <span>{formatTime(sessionSecondsLeft)}</span>
                  </div>
                  <button
                    onClick={lockSession}
                    className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
                  >
                    Lock Now
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowPinModal(true)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow transition flex items-center gap-1.5"
                >
                  <Key className="w-4 h-4" />
                  <span>Enter PIN to Unlock</span>
                </button>
              )}
            </div>

            {/* Locked Hint (Visible only when Demo Mode is ON) */}
            {!isUnlocked && isDemoMode && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 flex items-center justify-between text-xs text-slate-600">
                <span>Demo 6-digit PIN for {activePatient.name}:</span>
                <code className="bg-white px-2 py-0.5 rounded border border-slate-200 font-bold text-slate-900">
                  {storageService.getDemoPin(activePatient.id)}
                </code>
              </div>
            )}

            {/* Phone-to-Doctor Terminal Pairing Trigger (Part B) */}
            <div className="pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setShowPairModal(true);
                  setPairError(null);
                }}
                className="w-full py-2.5 px-4 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold shadow-sm transition flex items-center justify-center gap-2"
              >
                <Smartphone className="w-4 h-4" />
                <span>Pair Phone with Doctor's Terminal</span>
              </button>
            </div>
          </div>

          {/* Patient Care Summary Card (Approved by Doctor) */}
          {patientSummary && patientSummary.approvedByDoctor && (
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-teal-200 space-y-3">
              <div className="flex items-center justify-between border-b border-teal-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-teal-600" />
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">Doctor Care Summary</h3>
                    <p className="text-[11px] text-teal-700">Reviewed & Approved by {patientSummary.doctorName}</p>
                  </div>
                </div>

                {/* Multilingual Switcher Tabs */}
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setSummaryLang('en')}
                    className={`px-2 py-0.5 rounded transition ${
                      summaryLang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setSummaryLang('hi')}
                    className={`px-2 py-0.5 rounded transition ${
                      summaryLang === 'hi' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    HI
                  </button>
                  <button
                    type="button"
                    onClick={() => setSummaryLang('ml')}
                    className={`px-2 py-0.5 rounded transition ${
                      summaryLang === 'ml' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    ML
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 text-xs text-slate-700">
                <div className="p-2.5 rounded-lg bg-teal-50/50 border border-teal-100 space-y-0.5">
                  <span className="font-bold text-teal-950 uppercase tracking-wider text-[10px]">What was found</span>
                  <p className="leading-relaxed">{patientSummary[summaryLang].whatWasFound}</p>
                </div>

                <div className="p-2.5 rounded-lg bg-teal-50/50 border border-teal-100 space-y-0.5">
                  <span className="font-bold text-teal-950 uppercase tracking-wider text-[10px]">Next steps</span>
                  <p className="leading-relaxed">{patientSummary[summaryLang].nextSteps}</p>
                </div>

                <div className="p-2.5 rounded-lg bg-teal-50/50 border border-teal-100 space-y-0.5">
                  <span className="font-bold text-teal-950 uppercase tracking-wider text-[10px]">When to return</span>
                  <p className="leading-relaxed">{patientSummary[summaryLang].whenToReturn}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Verified Receipts & Recovery */}
        <div className="lg:col-span-5 space-y-6">
          {/* Hospital-Signed Receipts List */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-sky-600" />
                <h3 className="font-bold text-sm text-slate-900">Hospital-Signed Receipts</h3>
              </div>
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Offline Verified
              </span>
            </div>

            {receipts.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No signed receipts on card yet.</p>
            ) : (
              <div className="space-y-3">
                {receipts.map((r) => {
                  const isVerified = verifiedReceiptIds.has(r.receiptId);
                  const isHeroMri = r.testCode === 'RAD-MRI-BRAIN';

                  return (
                    <div
                      key={r.receiptId}
                      className={`p-3.5 rounded-xl border text-xs space-y-2 transition ${
                        isHeroMri
                          ? 'bg-amber-50/70 border-amber-300'
                          : 'bg-slate-50 border-slate-200/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <span>{r.testName}</span>
                            {isHeroMri && (
                              <span className="bg-amber-200 text-amber-900 font-bold px-1.5 py-0.2 rounded text-[10px]">
                                Hero Test
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Issued by: <strong className="text-slate-700">{r.issuerHospitalName}</strong>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 font-semibold text-[11px] text-emerald-700 shrink-0">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{isVerified ? 'ECDSA Valid' : 'Verifying...'}</span>
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-600 flex flex-wrap gap-x-4 gap-y-1 pt-1 border-t border-slate-200/40">
                        <span>Date: <strong>{new Date(r.performedAt).toLocaleDateString()}</strong></span>
                        <span>Code: <code>{r.testCode}</code></span>
                        <span>Hash: <code className="text-[10px]">{r.reportHash.slice(0, 10)}...</code></span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* KDF Diagnostics Benchmark Box */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-purple-600" />
                <span>Device KDF Benchmark</span>
              </h3>
              <button
                onClick={handleRunBenchmark}
                disabled={isBenchmarking}
                className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-lg text-xs font-semibold transition"
              >
                {isBenchmarking ? 'Testing...' : 'Benchmark Device'}
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Measures PBKDF2-SHA256 iterations on your hardware to verify key derivation unlocks within target (&lt;1.5s).
            </p>

            {benchmarkLogs.length > 0 && (
              <div className="space-y-1.5 pt-2 text-xs">
                {benchmarkLogs.map((log) => (
                  <div
                    key={log.iterations}
                    className="flex items-center justify-between p-2 rounded bg-purple-50/50 border border-purple-100 font-mono text-[11px]"
                  >
                    <span>{log.iterations.toLocaleString()} iterations:</span>
                    <span className="font-bold text-purple-900">{log.elapsedMs} ms</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Lost Card & Recovery Section */}
          <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-sm border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <h3 className="font-bold text-sm">Lost Card Recovery</h3>
              </div>
              <button
                onClick={() => setShowRecoveryModal(true)}
                className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 rounded-lg text-xs font-semibold transition"
              >
                Recover Card
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              If the physical card is misplaced, the patient uses their printed one-time recovery code to re-key to a new card.
            </p>
          </div>
        </div>
      </div>

      {/* Decrypted History Section (Active In-Memory Session ONLY) */}
      {isUnlocked && (
        <div className="bg-white rounded-2xl p-6 shadow-md border-2 border-emerald-500/40 space-y-6 animate-in fade-in duration-300">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold mb-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Decrypted In-Memory Only (Zero Central Plaintext)</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                Medical Records: {activePatient.name}
              </h2>
            </div>

            <button
              onClick={lockSession}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold transition flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock Session</span>
            </button>
          </div>

          {decryptedRecords.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No clinical records attached to this cardholder.
            </p>
          ) : (
            <div className="space-y-4">
              {decryptedRecords.map((item) => (
                <div
                  key={item.recordId}
                  className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">{item.testName}</h4>
                      <p className="text-xs text-slate-500">
                        Prescribing Clinician: {item.prescribingDoctor} • Reported: {new Date(item.reportedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono px-2 py-0.5 bg-white text-slate-700 rounded border border-slate-200">
                      {item.recordId}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div>
                      <strong className="text-slate-700 block mb-0.5">Findings:</strong>
                      <p className="text-slate-600 leading-relaxed bg-white p-3 rounded-xl border border-slate-200/80">
                        {item.findings}
                      </p>
                    </div>

                    <div>
                      <strong className="text-slate-700 block mb-0.5">Impression:</strong>
                      <p className="text-slate-800 font-medium bg-emerald-50/50 p-3 rounded-xl border border-emerald-200/60">
                        {item.impression}
                      </p>
                    </div>

                    {item.vitals && (
                      <div className="flex flex-wrap gap-3 pt-1 text-slate-600 font-mono text-[11px]">
                        {item.vitals.bp && <span>BP: {item.vitals.bp}</span>}
                        {item.vitals.pulse && <span>Pulse: {item.vitals.pulse} bpm</span>}
                        {item.vitals.spO2 && <span>SpO2: {item.vitals.spO2}%</span>}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PIN Unlock Modal */}
      {showPinModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95 duration-200">
            <div className="text-center space-y-1">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-2">
                <Key className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg text-slate-900">Enter Card PIN</h3>
              <p className="text-xs text-slate-500">
                Unlock {activePatient.name}'s encrypted medical history for 10 minutes.
              </p>
            </div>

            {lockoutSeconds > 0 ? (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-center space-y-2">
                <AlertTriangle className="w-6 h-6 text-red-600 mx-auto" />
                <div className="font-bold text-xs text-red-800">Card Temporarily Locked</div>
                <p className="text-[11px] text-red-700">
                  Multiple wrong attempts. Please wait <strong>{lockoutSeconds}s</strong> before trying again.
                </p>
              </div>
            ) : (
              <form onSubmit={handlePinUnlock} className="space-y-4">
                <div>
                  <input
                    type="password"
                    maxLength={6}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••••"
                    className="w-full text-center tracking-[0.5em] text-2xl font-bold py-3 px-4 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    autoFocus
                  />
                  <div className="flex justify-between items-center text-[11px] text-slate-500 mt-1 px-1">
                    <span>Attempts left: <strong>{remainingAttempts}</strong></span>
                    <span>6 digits</span>
                  </div>
                </div>

                {pinError && (
                  <div className="text-xs text-red-600 font-medium text-center bg-red-50 p-2 rounded-lg">
                    {pinError}
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPinModal(false);
                      setPinInput('');
                      setPinError(null);
                    }}
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isDerivingKey || pinInput.length !== 6}
                    className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {isDerivingKey ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Deriving...</span>
                      </>
                    ) : (
                      <span>Unlock</span>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Recovery Code Modal */}
      {showRecoveryModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95 duration-200">
            <div className="text-center space-y-1">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto mb-2">
                <RotateCcw className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg text-slate-900">Card Key Recovery</h3>
              <p className="text-xs text-slate-500">
                Enter the printed 128-bit emergency recovery code issued with {activePatient.name}'s card.
              </p>
            </div>

            <form onSubmit={handleRecoverySubmit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  128-Bit Recovery Code:
                </label>
                <input
                  type="text"
                  value={recoveryCodeInput}
                  onChange={(e) => setRecoveryCodeInput(e.target.value)}
                  placeholder="e.g. RECV-4819-2035-7788"
                  className="w-full text-sm font-mono py-2.5 px-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Seeded code: <code>{activePatient.recoveryCode}</code>
                </span>
              </div>

              {recoveryError && (
                <div className="text-xs text-red-600 font-medium bg-red-50 p-2 rounded-lg">
                  {recoveryError}
                </div>
              )}

              {recoverySuccess && (
                <div className="text-xs text-emerald-700 font-medium bg-emerald-50 p-2 rounded-lg">
                  {recoverySuccess}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowRecoveryModal(false);
                    setRecoveryCodeInput('');
                    setRecoveryError(null);
                  }}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recoveryCodeInput.trim().length < 8}
                  className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition disabled:opacity-50"
                >
                  Re-Key Card
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Part B: Phone-to-Doctor Handshake Modal */}
      {showPairModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95 duration-200">
            <div className="text-center space-y-1">
              <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center mx-auto mb-2">
                <Smartphone className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg text-slate-900">Pair Phone with Doctor's Terminal</h3>
              <p className="text-xs text-slate-500">
                Transmit your health card to the doctor's consultation monitor via ephemeral ECDH encryption. PIN stays on your phone.
              </p>
            </div>

            {pairMatchCode ? (
              /* Success / Match Code Screen */
              <div className="space-y-4">
                <div className="p-5 rounded-2xl bg-emerald-50 border-2 border-emerald-500 text-center space-y-2">
                  <div className="text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Security Match Code</span>
                  </div>
                  <div className="text-4xl font-mono font-black tracking-widest text-emerald-950 py-1">
                    {pairMatchCode}
                  </div>
                  <p className="text-xs text-emerald-800 font-medium leading-relaxed">
                    Verify this 4-digit code matches the code on the doctor's monitor before the doctor accepts the transfer.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1">
                  <div className="font-semibold text-slate-800">Transfer Summary:</div>
                  <div>• Cardholder: <strong>{activePatient.name}</strong> ({activePatient.id})</div>
                  <div>• Signed Receipts Shared: <strong>{pairShareReceipts ? receipts.length : 0}</strong></div>
                  <div>• Clinical History Records Shared: <strong>{pairShareHistory ? 'Yes' : 'No'}</strong></div>
                  <div>• Channel ID: <code className="font-mono text-slate-700">{activeChannelDoc?.sessionId}</code></div>
                </div>

                <button
                  type="button"
                  onClick={handleClosePairModal}
                  className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition"
                >
                  Done
                </button>
              </div>
            ) : !activeChannelDoc ? (
              /* Step 1: Connect to Terminal Session */
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Enter Doctor Terminal Short Code:
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={pairSessionIdInput}
                      onChange={(e) => setPairSessionIdInput(e.target.value.toUpperCase())}
                      placeholder="e.g. CR-A4B2"
                      className="flex-1 text-base font-mono font-bold uppercase py-2.5 px-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleVerifyChannel()}
                      disabled={!pairSessionIdInput.trim()}
                      className="px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition disabled:opacity-50"
                    >
                      Connect
                    </button>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Displayed under the QR code on the Doctor Console.
                  </span>
                </div>

                {pairError && (
                  <div className="text-xs text-red-600 font-medium bg-red-50 p-2.5 rounded-lg border border-red-200">
                    {pairError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleClosePairModal}
                  className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition"
                >
                  Cancel
                </button>
              </div>
            ) : (
              /* Step 2: Patient PIN & Consent on Phone */
              <form onSubmit={handlePairSubmit} className="space-y-4">
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-sky-700 font-semibold block">Connected to Doctor Terminal:</span>
                    <strong className="text-sky-950 font-mono text-sm">{activeChannelDoc.sessionId}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveChannelDoc(null)}
                    className="text-[11px] text-sky-600 underline font-semibold"
                  >
                    Change
                  </button>
                </div>

                {/* Patient-Only PIN Entry */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Enter Your 6-Digit Card PIN:
                  </label>
                  <input
                    type="password"
                    maxLength={6}
                    value={pairPinInput}
                    onChange={(e) => setPairPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••••"
                    className="w-full text-center tracking-[0.5em] text-2xl font-bold py-2.5 px-4 rounded-xl border border-slate-300 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                    autoFocus
                  />
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Entered strictly on this phone. PIN is never transmitted over the network.
                  </span>
                  {isDemoMode && (
                    <div className="mt-1 text-[11px] text-slate-500">
                      Demo PIN for {activePatient.name}: <strong className="font-mono text-slate-800">{storageService.getDemoPin(activePatient.id)}</strong>
                    </div>
                  )}
                </div>

                {/* Patient Granular Consent */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="text-xs font-bold text-slate-800">Patient Data Consent:</div>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pairShareReceipts}
                      onChange={(e) => setPairShareReceipts(e.target.checked)}
                      className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                    />
                    <span>Share signed test receipts (enables duplicate test check)</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pairShareHistory}
                      onChange={(e) => setPairShareHistory(e.target.checked)}
                      className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                    />
                    <span>Share minimized clinical history for this consultation</span>
                  </label>
                </div>

                {pairError && (
                  <div className="text-xs text-red-600 font-medium bg-red-50 p-2.5 rounded-lg border border-red-200">
                    {pairError}
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleClosePairModal}
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isPairingSending || pairPinInput.length !== 6 || (!pairShareReceipts && !pairShareHistory)}
                    className="flex-1 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {isPairingSending ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Encrypting...</span>
                      </>
                    ) : (
                      <span>Transmit to Terminal</span>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
