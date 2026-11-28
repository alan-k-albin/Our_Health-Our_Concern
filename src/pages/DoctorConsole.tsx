import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  Stethoscope, 
  Lock, 
  Unlock, 
  ShieldAlert, 
  ShieldCheck, 
  CheckCircle2, 
  Clock, 
  Sparkles, 
  AlertTriangle, 
  Pill, 
  ChevronRight, 
  Wifi, 
  WifiOff, 
  Key, 
  Users, 
  Zap, 
  Send,
  Eye,
  Check,
  AlertOctagon,
  Info,
  Smartphone,
  CreditCard
} from 'lucide-react';
import { storageService } from '../services/storage';
import { isConnected } from '../services/firebase';
import { HOSPITAL_REGISTRY } from '../config/hospitals';
import { DUPLICATE_RULES } from '../config/duplicateRules';
import { recordDuplicateOverride } from '../services/auditLog';
import { 
  breakGlassService, 
  BreakGlassSession, 
  EmergencyOfficer 
} from '../services/breakGlassService';
import { 
  derivePinWrappingKey, 
  unwrapPrivateKey, 
  decryptRecordPayload, 
  verifyReceipt,
  checkPinRateLimit,
  recordPinAttempt,
  hexToBytes
} from '../crypto/core';
import { getNextServedItem, simulateServiceOrder } from '../queue/priorityQueue';
import { fetchClinicalBrief } from '../services/aiBrief';
import { BiomarkerTimeline } from '../components/biomarkers/BiomarkerTimeline';
import { SampleComplexReportCard } from '../components/reports/SampleComplexReportCard';
import { analyzeAllBiomarkerTrends } from '../services/trendEngine';
import { checkMedicationInteractions } from '../config/drugInteractions';
import { liveTraceService } from '../services/liveTrace';
import { 
  generateDeterministicPatientSummary, 
  saveApprovedPatientSummary, 
  getApprovedPatientSummary, 
  PatientSummary 
} from '../services/patientSummary';
import { 
  QueueItem, 
  Patient, 
  TestReceipt, 
  DecryptedRecordPayload, 
  Prescription,
  PrescriptionItem, 
  AIBriefResponse 
} from '../types';
import QRCode from 'qrcode';
import { 
  createDoctorChannelSession, 
  subscribeToChannelSession, 
  decryptDoctorChannelPayload, 
  deleteChannelSession, 
  PatientHandshakePayload 
} from '../services/channelHandshake';

export const DoctorConsole: React.FC = () => {
  const { t } = useTranslation();

  // Queue & Navigation State
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedQueueItem, setSelectedQueueItem] = useState<QueueItem | null>(null);
  const [activePatient, setActivePatient] = useState<Patient | null>(null);

  // In-Memory Decrypted Clinical Session State (Zero Plaintext Stored to Disk)
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [sessionSecondsRemaining, setSessionSecondsRemaining] = useState<number>(600); // 10 min
  const [decryptedRecords, setDecryptedRecords] = useState<DecryptedRecordPayload[]>([]);
  const [receipts, setReceipts] = useState<TestReceipt[]>([]);
  const [verifiedReceiptIds, setVerifiedReceiptIds] = useState<Set<string>>(new Set());

  // Card Tap & PIN Modal State
  const [showPinModal, setShowPinModal] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isDecrypting, setIsDecrypting] = useState<boolean>(false);
  const [remainingAttempts, setRemainingAttempts] = useState<number>(3);
  const [lockoutSeconds, setLockoutSeconds] = useState<number>(0);

  // Diagnostic Test Order & Duplicate Warning State (The Hero Interaction)
  const [selectedTestToOrder, setSelectedTestToOrder] = useState<string>('');
  const [duplicateWarning, setDuplicateWarning] = useState<{
    receipt: TestReceipt;
    rule: typeof DUPLICATE_RULES[string];
    daysAgo: number;
    priorDecryptedRecord?: DecryptedRecordPayload;
  } | null>(null);
  const [showPriorFindingsInline, setShowPriorFindingsInline] = useState<boolean>(false);
  const [overrideReason, setOverrideReason] = useState<string>('');
  const [orderSuccessMsg, setOrderSuccessMsg] = useState<string | null>(null);
  const [priorResultsUsedCount, setPriorResultsUsedCount] = useState<number>(() => {
    const saved = localStorage.getItem('carereceipt_prior_results_used_count') || localStorage.getItem('carereceipt_averted_duplicates_count');
    return saved ? parseInt(saved, 10) : 1; // Seeded with 1 for Ananya Sen
  });

  // AI Clinical Brief State
  const [aiBrief, setAiBrief] = useState<AIBriefResponse | null>(null);
  const [isBriefLoading, setIsBriefLoading] = useState<boolean>(false);
  const [briefSource, setBriefSource] = useState<'gemini' | 'fallback' | null>(null);

  // Pre-translated Deterministic Patient Care Summary State
  const [patientSummary, setPatientSummary] = useState<PatientSummary | null>(null);
  const [selectedSummaryLang, setSelectedSummaryLang] = useState<'en' | 'hi' | 'ml'>('en');

  // Prescription Writer State
  const [prescriptions, setPrescriptions] = useState<PrescriptionItem[]>([]);
  const [drugName, setDrugName] = useState<string>('');
  const [dosage, setDosage] = useState<string>('500mg');
  const [frequency, setFrequency] = useState<string>('1-0-1');
  const [rxSuccessMsg, setRxSuccessMsg] = useState<string | null>(null);
  const durationDays = 5;
  const purpose = 'Clinical indication';

  // Seeded pharmacy demo stock for instant decision support
  const SEEDED_PHARMACY_STOCK: Record<string, { inStock: boolean; quantity: number }> = {
    paracetamol: { inStock: true, quantity: 450 },
    amoxicillin: { inStock: true, quantity: 120 },
    metformin: { inStock: true, quantity: 300 },
    atorvastatin: { inStock: true, quantity: 80 },
    amlodipine: { inStock: true, quantity: 200 },
    pantoprazole: { inStock: true, quantity: 150 },
    cetirizine: { inStock: false, quantity: 0 },
    azithromycin: { inStock: false, quantity: 0 },
    salbutamol: { inStock: true, quantity: 45 },
  };

  const [sensitivePinRequired, setSensitivePinRequired] = useState<boolean>(false);
  const [noReceiptFoundNotice, setNoReceiptFoundNotice] = useState<boolean>(false);

  // Demo Mode toggle state (defaults to false)
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('carereceipt_demo_mode');
    return saved !== null ? saved === 'true' : false;
  });

  // Emergency Break-Glass & QR/NFC Handshake State (P2 Items 14, 15, 16)
  const [showBreakGlassModal, setShowBreakGlassModal] = useState<boolean>(false);
  const [breakGlassSession, setBreakGlassSession] = useState<BreakGlassSession | null>(null);
  const [emergencyOfficers, setEmergencyOfficers] = useState<EmergencyOfficer[]>([]);
  const [selectedOfficerIds, setSelectedOfficerIds] = useState<string[]>(['er_doctor', 'cmo']);
  const [emergencyReason, setEmergencyReason] = useState<string>(
    'Acute unresponsive polytrauma patient; altered sensorium, unable to provide PIN'
  );
  const [breakGlassError, setBreakGlassError] = useState<string | null>(null);
  const [showHandshakeModal, setShowHandshakeModal] = useState<boolean>(false);

  // Part B: Phone-to-Doctor Channel Handshake State
  const [channelSessionId, setChannelSessionId] = useState<string | null>(null);
  const [channelShortCode, setChannelShortCode] = useState<string | null>(null);
  const [channelQrUrl, setChannelQrUrl] = useState<string>('');
  const [doctorEphPrivKey, setDoctorEphPrivKey] = useState<CryptoKey | null>(null);
  const [channelMatchCode, setChannelMatchCode] = useState<string | null>(null);
  const [channelDecryptedPayload, setChannelDecryptedPayload] = useState<PatientHandshakePayload | null>(null);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [channelTimerSeconds, setChannelTimerSeconds] = useState<number>(120);
  const [handshakeStep, setHandshakeStep] = useState<'qr' | 'confirm'>('qr');

  // Channel Pairing Countdown Timer (2 minutes)
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (showHandshakeModal && channelSessionId && handshakeStep === 'qr') {
      timer = setInterval(() => {
        setChannelTimerSeconds((prev) => {
          if (prev <= 1) {
            setChannelError('Pairing window expired (2 min timeout). Please generate a new QR / code.');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [showHandshakeModal, channelSessionId, handshakeStep]);

  // Channel Real-Time Subscription
  useEffect(() => {
    if (!channelSessionId || !doctorEphPrivKey || !showHandshakeModal) return;

    const unsub = subscribeToChannelSession(channelSessionId, async (channel) => {
      if (!channel) return;
      if (channel.status === 'sent' && doctorEphPrivKey) {
        try {
          const { payload, matchCode } = await decryptDoctorChannelPayload(channel, doctorEphPrivKey);
          setChannelMatchCode(matchCode);
          setChannelDecryptedPayload(payload);
          setHandshakeStep('confirm');
          setChannelError(null);
        } catch (err: any) {
          setChannelError(err?.message || 'Failed to decrypt patient payload');
        }
      }
    });

    return () => {
      unsub();
    };
  }, [channelSessionId, doctorEphPrivKey, showHandshakeModal]);

  // Update break-glass timer countdown
  useEffect(() => {
    if (!breakGlassSession || !breakGlassSession.isActive) return;
    const interval = setInterval(() => {
      const active = breakGlassService.getActiveSession(breakGlassSession.patientId);
      if (!active) {
        setBreakGlassSession(null);
        clearInterval(interval);
      } else {
        setBreakGlassSession({ ...active });
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [breakGlassSession]);

  const sessionTimerRef = useRef<NodeJS.Timeout | null>(null);
  const activePatientRef = useRef<Patient | null>(null);
  activePatientRef.current = activePatient;

  // 1. Initial Load & Subscriptions
  useEffect(() => {
    const demoHandler = () => {
      const saved = localStorage.getItem('carereceipt_demo_mode');
      setIsDemoMode(saved !== null ? saved === 'true' : false);
    };
    window.addEventListener('carereceipt_demo_mode_changed', demoHandler);

    storageService.initStorage().then(() => {
      setPatients(storageService.getPatients());
    });

    const unsub = storageService.subscribeToQueue((items) => {
      setQueue(items);
      // Auto-select first called or waiting item if none active
      if (!selectedQueueItem) {
        const opdItems = items.filter((q) => q.department === 'OPD' && q.status === 'waiting');
        if (opdItems.length > 0) {
          handleSelectQueueItem(opdItems[0]);
        }
      }
    });

    const unsubReceipts = storageService.subscribeToReceipts(() => {
      if (activePatientRef.current) {
        const updated = storageService.getReceipts(activePatientRef.current.id);
        setReceipts(updated);
        Promise.all(
          updated.map(async (r) => {
            const hospital = HOSPITAL_REGISTRY.get(r.issuerHospitalId);
            if (hospital) {
              const valid = await verifyReceipt(r, hospital.publicKeyJwk);
              if (valid) return r.receiptId;
            }
            return null;
          })
        ).then((ids) => {
          setVerifiedReceiptIds(new Set(ids.filter(Boolean) as string[]));
        });
      }
    });

    return () => {
      unsub();
      unsubReceipts();
      window.removeEventListener('carereceipt_demo_mode_changed', demoHandler);
      if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
    };
  }, []);

  // 2. Session Countdown & Auto-Lock on Expiry (Guarantees in-memory plaintext is destroyed)
  useEffect(() => {
    if (isUnlocked) {
      sessionTimerRef.current = setInterval(() => {
        setSessionSecondsRemaining((prev) => {
          if (prev <= 1) {
            lockSession();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
    }

    return () => {
      if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
    };
  }, [isUnlocked]);

  // Lock session helper: Wipes all decrypted medical plaintext from memory immediately
  const lockSession = () => {
    setIsUnlocked(false);
    setDecryptedRecords([]);
    setAiBrief(null);
    setDuplicateWarning(null);
    setSensitivePinRequired(false);
    setNoReceiptFoundNotice(false);
    setShowPriorFindingsInline(false);
    setSessionSecondsRemaining(600);
    if (channelSessionId) {
      deleteChannelSession(channelSessionId);
      setChannelSessionId(null);
      setDoctorEphPrivKey(null);
    }
    if (sessionTimerRef.current) clearInterval(sessionTimerRef.current);
  };

  // Open "Receive patient from phone" Handshake Modal (B1)
  const handleOpenReceiveFromPhone = async () => {
    try {
      setChannelError(null);
      setHandshakeStep('qr');
      setChannelMatchCode(null);
      setChannelDecryptedPayload(null);
      setChannelTimerSeconds(120);

      const session = await createDoctorChannelSession();
      setChannelSessionId(session.sessionId);
      setChannelShortCode(session.shortCode);
      setDoctorEphPrivKey(session.privateKey);

      const pairingUrl = `${window.location.origin}/card?channel=${encodeURIComponent(session.sessionId)}`;
      QRCode.toDataURL(pairingUrl, { width: 200, margin: 1 }, (err, url) => {
        if (!err && url) setChannelQrUrl(url);
      });

      setShowHandshakeModal(true);
    } catch (err: any) {
      setChannelError(err?.message || 'Failed to initialize channel session');
    }
  };

  const handleCloseHandshakeModal = () => {
    if (channelSessionId) {
      deleteChannelSession(channelSessionId);
    }
    setShowHandshakeModal(false);
    setChannelSessionId(null);
    setDoctorEphPrivKey(null);
    setChannelMatchCode(null);
    setChannelDecryptedPayload(null);
  };

  // Confirm Match Code & Accept Decrypted Session (B3)
  const handleConfirmChannelHandshake = () => {
    if (!channelDecryptedPayload || !channelSessionId) return;

    const matchedPatient = storageService.getPatient(channelDecryptedPayload.patientId) || {
      id: channelDecryptedPayload.patientId,
      name: channelDecryptedPayload.patientName,
      age: 45,
      gender: 'other' as const,
      hasPhone: true,
      recoveryCode: 'RECV-HANDSHAKE',
      bloodGroup: 'B+',
      drugAllergies: [],
      criticalConditions: [],
      accessibility: { mobility: 'standard' as const, vision: 'standard' as const, hearing: 'standard' as const, cognitive: 'standard' as const, attendant: false, preferredLanguage: 'en' as const },
      publicKeyHex: '',
      wrappedPrivateKeyRecoveryHex: '',
    };

    setActivePatient(matchedPatient);

    if (channelDecryptedPayload.consent.shareReceipts) {
      setReceipts(channelDecryptedPayload.receipts);
      const verifiedSet = new Set<string>();
      Promise.all(
        channelDecryptedPayload.receipts.map(async (r) => {
          const hospital = HOSPITAL_REGISTRY.get(r.issuerHospitalId);
          if (hospital) {
            const valid = await verifyReceipt(r, hospital.publicKeyJwk);
            if (valid) verifiedSet.add(r.receiptId);
          }
        })
      ).then(() => {
        setVerifiedReceiptIds(verifiedSet);
      });
    } else {
      setReceipts([]);
    }

    if (channelDecryptedPayload.consent.shareHistory) {
      setDecryptedRecords(channelDecryptedPayload.decryptedRecords);
    } else {
      setDecryptedRecords([]);
    }

    setIsUnlocked(true);
    setSessionSecondsRemaining(600);
    setShowHandshakeModal(false);

    // B4: Delete channel document after successful handshake & acceptance
    deleteChannelSession(channelSessionId);
    setChannelSessionId(null);
    setDoctorEphPrivKey(null);
  };

  // Select a patient from the OPD Queue
  const handleSelectQueueItem = (item: QueueItem) => {
    setSelectedQueueItem(item);
    const p = storageService.getPatient(item.patientPublicId);
    if (p) {
      setActivePatient(p);
      const patientReceipts = storageService.getReceipts(p.id);
      setReceipts(patientReceipts);

      // Verify all receipts offline using bundled hospital public keys
      // A3: Revoked card shows unverified receipt state and never counts as duplicate
      const verifiedSet = new Set<string>();
      if (!p.isRevoked) {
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
          liveTraceService.emit('RECEIPTS_VERIFIED', {
            validCount: verifiedSet.size,
            totalCount: patientReceipts.length,
          });
        });
      } else {
        setVerifiedReceiptIds(new Set());
      }
    }

    // Lock previous session when switching patients
    lockSession();
  };

  // Synchronize deterministic multilingual patient summary when active patient or records change
  useEffect(() => {
    if (activePatient) {
      const existing = getApprovedPatientSummary(activePatient.id);
      if (existing) {
        setPatientSummary(existing);
      } else {
        const generated = generateDeterministicPatientSummary(activePatient, decryptedRecords, receipts);
        setPatientSummary(generated);
      }
    } else {
      setPatientSummary(null);
    }
  }, [activePatient, decryptedRecords, receipts]);

  const handleApprovePatientSummary = () => {
    if (!patientSummary || !activePatient) return;
    const approved: PatientSummary = {
      ...patientSummary,
      approvedByDoctor: true,
      approvedAt: new Date().toISOString(),
    };
    setPatientSummary(approved);
    saveApprovedPatientSummary(approved);
  };

  // Call Next Patient (1-in-10 Priority Interleaving)
  const handleCallNextPatient = () => {
    const servedCount = queue.filter((q) => q.department === 'OPD' && q.status === 'completed').length;
    const opdQueue = queue.filter((q) => q.department === 'OPD');
    const { nextItem } = getNextServedItem(opdQueue, servedCount);

    if (nextItem) {
      storageService.updateQueueStatus(nextItem.id, 'called');
      handleSelectQueueItem(nextItem);
    }
  };

  // Open PIN Unlock Modal
  const handleTapCardPrompt = () => {
    if (!activePatient) return;
    const status = checkPinRateLimit(activePatient.id);
    setRemainingAttempts(status.remainingAttempts);
    setLockoutSeconds(status.lockoutSecondsRemaining);
    setPinInput('');
    setPinError(null);
    setShowPinModal(true);
  };

  // Open Emergency Break-Glass Modal
  const handleOpenBreakGlassPrompt = async () => {
    if (!activePatient) return;
    try {
      const officers = await breakGlassService.getOfficersAndShares();
      setEmergencyOfficers(officers);
      setBreakGlassError(null);
      setShowBreakGlassModal(true);
    } catch (err: any) {
      setBreakGlassError(err?.message || 'Failed to load emergency officer shares');
    }
  };

  const handleToggleOfficerSelection = (officerId: string) => {
    if (selectedOfficerIds.includes(officerId)) {
      if (selectedOfficerIds.length > 2) {
        setSelectedOfficerIds(selectedOfficerIds.filter((id) => id !== officerId));
      }
    } else {
      setSelectedOfficerIds([...selectedOfficerIds, officerId]);
    }
  };

  const handleConfirmBreakGlass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatient) return;
    if (selectedOfficerIds.length < 2) {
      setBreakGlassError('Please select at least 2 institutional officers to satisfy Shamir 2-of-3 quorum.');
      return;
    }

    try {
      const selectedOfficers = emergencyOfficers.filter((o) => selectedOfficerIds.includes(o.id));
      const shares = selectedOfficers.map((o) => o.shareHex);
      const officerNames = selectedOfficers.map((o) => `${o.name} (${o.title})`);

      const session = await breakGlassService.activateBreakGlass({
        selectedShares: shares,
        officerNames,
        patient: activePatient,
        hospitalId: 'HOSP-DIST-01',
        emergencyReason,
      });

      setBreakGlassSession(session);
      setShowBreakGlassModal(false);
    } catch (err: any) {
      setBreakGlassError(err?.message || 'Emergency break-glass activation failed');
    }
  };

  const handleTerminateBreakGlass = () => {
    breakGlassService.terminateSession();
    setBreakGlassSession(null);
  };

  // Execute In-Memory Decryption
  const handleUnlockCardWithPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatient || pinInput.length !== 6 || lockoutSeconds > 0) return;

    setIsDecrypting(true);
    setPinError(null);

    try {
      const cardStore = storageService.getCardStore(activePatient.id);
      if (!cardStore) {
        throw new Error('No physical card secret found on device storage');
      }

      // Check PIN attempt limit
      const rateCheck = checkPinRateLimit(activePatient.id);
      if (!rateCheck.allowed) {
        setLockoutSeconds(rateCheck.lockoutSecondsRemaining);
        throw new Error(`Device locked out. Try again in ${rateCheck.lockoutSecondsRemaining}s.`);
      }

      // 1. Derive PIN-wrapping key
      const wrappingKey = await derivePinWrappingKey(
        pinInput,
        cardStore.cardSecretHex,
        hexToBytes(cardStore.saltHex),
        cardStore.iterations
      );

      // 2. Unwrap ECDH private key
      let privateKey: CryptoKey;
      try {
        const [ivHex, wrappedHex] = cardStore.wrappedPrivateKeyPinHex.includes(':')
          ? cardStore.wrappedPrivateKeyPinHex.split(':')
          : [cardStore.wrappedPrivateKeyPinHex.slice(0, 24), cardStore.wrappedPrivateKeyPinHex.slice(24)];

        privateKey = await unwrapPrivateKey(
          wrappedHex,
          ivHex,
          wrappingKey,
          'deriveKey'
        );
      } catch {
        const attemptResult = recordPinAttempt(activePatient.id, false);
        setRemainingAttempts(attemptResult.remainingAttempts);
        if (!attemptResult.allowed) {
          setLockoutSeconds(attemptResult.lockoutSecondsRemaining);
          throw new Error(`3 failed attempts! Card locked for 60 seconds.`);
        }
        throw new Error(`Incorrect PIN! ${attemptResult.remainingAttempts} attempts remaining.`);
      }

      recordPinAttempt(activePatient.id, true);

      // 3. Decrypt medical records strictly into component memory
      const encryptedRecs = storageService.getEncryptedRecords(activePatient.id);
      const decryptedList: DecryptedRecordPayload[] = [];

      for (const rec of encryptedRecs) {
        try {
          const payload = await decryptRecordPayload(rec, privateKey);
          decryptedList.push(payload);
        } catch (decErr) {
          console.warn('Could not decrypt record:', rec.recordId, decErr);
        }
      }

      setDecryptedRecords(decryptedList);
      setIsUnlocked(true);
      setShowPinModal(false);
      setSessionSecondsRemaining(600); // 10 min countdown

      liveTraceService.emit('SESSION_DECRYPTED', {
        recordCount: decryptedList.length,
        ttlSeconds: 600,
      });
    } catch (err: unknown) {
      setPinError((err as Error).message || 'Decryption failed.');
    } finally {
      setIsDecrypting(false);
    }
  };

  // 4. Test Selection & Offline Duplicate Check (The Hero Feature)
  const handleTestSelection = (testCode: string) => {
    setSelectedTestToOrder(testCode);
    setOrderSuccessMsg(null);
    setOverrideReason('');
    setShowPriorFindingsInline(false);
    setSensitivePinRequired(false);
    setNoReceiptFoundNotice(false);

    if (!testCode) {
      setDuplicateWarning(null);
      return;
    }

    const rule = DUPLICATE_RULES[testCode];
    if (!rule) {
      setDuplicateWarning(null);
      return;
    }

    // A4: Ordering a sensitive-category test without a PIN-unlocked session shows "history check needs patient PIN"
    if (rule.sensitive && !isUnlocked) {
      setSensitivePinRequired(true);
      setDuplicateWarning(null);
      return;
    }

    // A1 & A3: Check offline receipts on card - ONLY verified receipts count as duplicates
    const matchingReceipt = receipts.find(
      (r) => r.testCode === testCode && verifiedReceiptIds.has(r.receiptId)
    );

    if (matchingReceipt) {
      const daysAgo = Math.round(
        (Date.now() - new Date(matchingReceipt.performedAt).getTime()) / (1000 * 60 * 60 * 24)
      );

      if (daysAgo <= rule.recencyDays) {
        // Find matching decrypted record if available
        const priorRecord = decryptedRecords.find((d) => d.testCode === testCode);

        setDuplicateWarning({
          receipt: matchingReceipt,
          rule,
          daysAgo,
          priorDecryptedRecord: priorRecord,
        });
        liveTraceService.emit('DUPLICATE_CHECK', {
          testCode,
          recencyDays: rule.recencyDays,
          isDuplicate: true,
        });
        return;
      }
    }

    setDuplicateWarning(null);
    liveTraceService.emit('DUPLICATE_CHECK', {
      testCode,
      recencyDays: rule.recencyDays,
      isDuplicate: false,
    });
    // A5: No recent receipt found
    setNoReceiptFoundNotice(true);
  };

  // Use Prior Result (Hero Action: Doctor chooses prior result instead of repeating scan)
  const handleUsePriorResult = () => {
    if (!duplicateWarning) return;
    const testName = duplicateWarning.receipt.testName;
    const newCount = priorResultsUsedCount + 1;
    setPriorResultsUsedCount(newCount);
    localStorage.setItem('carereceipt_prior_results_used_count', newCount.toString());
    localStorage.setItem('carereceipt_averted_duplicates_count', newCount.toString());

    setOrderSuccessMsg(`Prior result selected for ${testName}. Repeat test order avoided.`);
    setSelectedTestToOrder('');
    setDuplicateWarning(null);
    setNoReceiptFoundNotice(false);
  };

  // Order new scan anyway (Ordering anyway must always work and must not require justification)
  const handleOrderAnyway = () => {
    handleConfirmOrder();
  };

  // Submit Order (Either clean order or clinician choice to order new scan)
  const handleConfirmOrder = async () => {
    if (!selectedTestToOrder || !activePatient) return;
    const rule = DUPLICATE_RULES[selectedTestToOrder];
    const dept: QueueItem['department'] = rule?.category === 'radiology' 
      ? (selectedTestToOrder.includes('CT') ? 'CT' : selectedTestToOrder.includes('MRI') ? 'MRI' : 'X-Ray') 
      : 'Lab';

    // If duplicate warning was shown, clinician decision is recorded in audit log without blocking
    if (duplicateWarning) {
      await recordDuplicateOverride({
        patientPublicId: activePatient.id,
        testCode: duplicateWarning.receipt.testCode,
        testName: duplicateWarning.receipt.testName,
        reason: overrideReason || 'Clinician decision to order new scan',
        doctorName: 'Dr. Rajesh Pillai (Chief OPD Consultant)',
        hospitalId: 'HOSP-DIST-01',
        priorReceiptId: duplicateWarning.receipt.receiptId,
      });
    }

    // Enqueue new diagnostic ticket in target department
    const newQueueItem: QueueItem = {
      id: `Q-ORD-${Date.now()}`,
      tokenNumber: `${dept.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
      patientPublicId: activePatient.id,
      department: dept,
      priorityFlag: activePatient.age >= 60 || activePatient.accessibility.mobility === 'wheelchair',
      alertMode: activePatient.accessibility.hearing === 'deaf' ? 'visual' : 'audio',
      status: 'waiting',
      createdAt: new Date().toISOString(),
    };

    storageService.enqueue(newQueueItem);
    setOrderSuccessMsg(
      duplicateWarning 
        ? `Override recorded in tamper-evident hash chain. Order sent to ${dept} department queue.`
        : `Diagnostic order sent to ${dept} department queue.`
    );
    setSelectedTestToOrder('');
    setDuplicateWarning(null);
    setOverrideReason('');
    setNoReceiptFoundNotice(false);
  };

  // 5. Generate AI Clinical Brief
  const handleGenerateAiBrief = async () => {
    if (!activePatient) return;
    setIsBriefLoading(true);
    try {
      const brief = await fetchClinicalBrief(activePatient, decryptedRecords, receipts);
      setAiBrief(brief);
      setBriefSource(brief.status === 'AI response used' ? 'gemini' : 'fallback');
    } catch {
      // Handled internally by fetchClinicalBrief fallback
    } finally {
      setIsBriefLoading(false);
    }
  };

  // 6. Write Prescription
  const handleAddPrescription = (e: React.FormEvent) => {
    e.preventDefault();
    if (!drugName.trim()) return;

    const newPrescription: PrescriptionItem = {
      id: `RX-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      drugName: drugName.trim(),
      dosage,
      purpose,
      timing: {
        morning: frequency.includes('1-'),
        noon: frequency.includes('-1-'),
        night: frequency.endsWith('-1'),
        beforeFood: false,
      },
      durationDays,
      stockAvailable: true,
    };

    setPrescriptions((prev) => [...prev, newPrescription]);

    // Send order to Pharmacy queue & storage
    if (activePatient) {
      const fullRx: Prescription = {
        id: `RX-DOC-${Date.now()}`,
        patientId: activePatient.id,
        patientName: activePatient.name,
        doctorName: 'Dr. Rajesh Pillai (Chief OPD Consultant)',
        date: new Date().toISOString(),
        items: [newPrescription],
        dispensed: false,
      };
      storageService.addPrescription(fullRx);

      const pharmacyTicket: QueueItem = {
        id: `Q-PHARM-${Date.now()}`,
        tokenNumber: `PHM-${Math.floor(100 + Math.random() * 900)}`,
        patientPublicId: activePatient.id,
        department: 'Pharmacy',
        priorityFlag: activePatient.age >= 60 || activePatient.accessibility.mobility === 'wheelchair',
        alertMode: activePatient.accessibility.hearing === 'deaf' ? 'visual' : 'audio',
        status: 'waiting',
        createdAt: new Date().toISOString(),
      };
      storageService.enqueue(pharmacyTicket);
    }

    setRxSuccessMsg(t('doctor.prescriptionSent'));
    setDrugName('');
  };

  const opdWaitingQueue = simulateServiceOrder(
    queue.filter((q) => q.department === 'OPD'),
    queue.filter((q) => q.department === 'OPD' && q.status === 'completed').length
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header Banner: Connection + Hospital + Global Averted Counter */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-slate-900">
              {t('doctor.title')}
            </h1>
            <p className="text-xs text-slate-500">
              District Hospital Palakkad • Consultation & Offline Receipt Verification Terminal
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Connection Status */}
          <div className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
            isConnected ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-700'
          }`}>
            {isConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span>{isConnected ? t('app.onlineBadge') : t('app.offlineBadge')}</span>
          </div>

          {/* Active Session Lock Status */}
          {isUnlocked ? (
            <div className="flex items-center gap-2">
              <div className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-mono font-bold flex items-center gap-1.5 shadow-sm animate-pulse">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {Math.floor(sessionSecondsRemaining / 60)}:
                  {String(sessionSecondsRemaining % 60).padStart(2, '0')}
                </span>
              </div>
              <button
                type="button"
                onClick={lockSession}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 transition shadow-sm"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{t('doctor.lockSession')}</span>
              </button>
            </div>
          ) : (
            <div className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>Card Locked</span>
            </div>
          )}
        </div>
      </div>

      {/* Main Grid: Left Panel (Queue) & Right Panel (Doctor Workflow) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* LEFT COLUMN: OPD Priority Queue (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-600" />
                <span>{t('doctor.activeQueue')}</span>
              </h2>
              <span className="text-xs bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded-full">
                {opdWaitingQueue.length} Waiting
              </span>
            </div>

            <button
              type="button"
              onClick={handleCallNextPatient}
              disabled={opdWaitingQueue.length === 0}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white text-xs font-bold transition shadow-sm flex items-center justify-center gap-2"
            >
              <span>Call Next Patient (1-in-10 Priority)</span>
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {opdWaitingQueue.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  {t('doctor.noQueueWaiting')}
                </p>
              ) : (
                opdWaitingQueue.map((item, idx) => {
                  const isSelected = selectedQueueItem?.id === item.id;
                  const patient = patients.find((p) => p.id === item.patientPublicId);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectQueueItem(item)}
                      className={`w-full p-3 rounded-xl border text-left transition-all ${
                        isSelected 
                          ? 'border-indigo-600 bg-indigo-50/70 shadow-sm' 
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-sm text-slate-900">
                          {item.tokenNumber}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {item.priorityFlag && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-900">
                              Priority #{idx + 1}
                            </span>
                          )}
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            item.status === 'called' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                          }`}>
                            {item.status}
                          </span>
                        </div>
                      </div>

                      <div className="text-xs font-semibold text-slate-700 mt-1 flex items-center justify-between">
                        <span>{patient?.name || `Patient ${item.patientPublicId}`}</span>
                        <span className="text-[11px] text-slate-400 font-normal">
                          {item.attendantCoToken ? `+ ${item.attendantCoToken}` : ''}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Active Patient Consultation & Duplicate Check (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Sample Complex Report Example Card (Requirement 3) */}
          <SampleComplexReportCard />

          {/* Active Patient Identity Banner */}
          {activePatient ? (
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-black text-slate-900">{activePatient.name}</h2>
                    <span className="text-xs font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                      ID: {activePatient.id}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activePatient.age} years • {activePatient.gender} • Blood Group: <strong className="text-slate-800">{activePatient.bloodGroup}</strong>
                  </p>
                </div>

                {!isUnlocked && !breakGlassSession?.isActive && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTapCardPrompt}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
                    >
                      <Key className="w-4 h-4" />
                      <span>{t('doctor.tapPrompt')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenReceiveFromPhone}
                      className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-indigo-200"
                      title="Receive patient from phone via ephemeral ECDH handshake"
                    >
                      <Smartphone className="w-4 h-4 text-indigo-600" />
                      <span>Receive patient from phone</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenBreakGlassPrompt}
                      className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-rose-300"
                      title="Authorize emergency trauma access using 2-of-3 Shamir secret sharing"
                    >
                      <AlertOctagon className="w-4 h-4 text-rose-600" />
                      <span>Emergency Break-Glass</span>
                    </button>
                  </div>
                )}
              </div>

              {/* EMERGENCY BREAK-GLASS ACTIVE TRAUMA BANNER */}
              {breakGlassSession?.isActive && (
                <div className="p-4 rounded-xl bg-rose-500/10 border-2 border-rose-500 text-rose-950 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-300/80 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-rose-600 animate-ping" />
                      <span className="font-black text-sm uppercase tracking-wide text-rose-900 flex items-center gap-1.5">
                        <AlertOctagon className="w-4 h-4 text-rose-600" />
                        🚨 Emergency Break-Glass Active (Shamir 2-of-3 Quorum)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs bg-rose-900 text-rose-100 px-2.5 py-1 rounded-lg">
                        ⏱️ {Math.floor(breakGlassSession.secondsRemaining / 60)}m {breakGlassSession.secondsRemaining % 60}s READ-ONLY
                      </span>
                      <button
                        type="button"
                        onClick={handleTerminateBreakGlass}
                        className="text-xs font-bold px-2 py-1 rounded bg-rose-200 hover:bg-rose-300 text-rose-900 transition"
                      >
                        Terminate Session
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-rose-900">
                    Institutional quorum authorized by: <strong>{breakGlassSession.authorizedBy.join(' and ')}</strong>.
                    Emergency clinical subset decrypted in memory.
                  </p>

                  {/* Decrypted Emergency Data Highlights */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs bg-white/80 p-3 rounded-lg border border-rose-200">
                    <div>
                      <span className="text-slate-500 font-semibold block">Blood Group:</span>
                      <span className="text-lg font-black text-slate-900 font-mono">
                        {breakGlassSession.emergencyProfile.bloodGroup}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 font-semibold block">Emergency Drug Allergies:</span>
                      <span className="font-bold text-rose-700 block">
                        {breakGlassSession.emergencyProfile.drugAllergies.length > 0
                          ? breakGlassSession.emergencyProfile.drugAllergies.join(', ')
                          : 'No known drug allergies'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 font-semibold block">Emergency Next-of-Kin:</span>
                      <span className="font-mono text-slate-800 font-semibold block">
                        {breakGlassSession.emergencyProfile.emergencyContact}
                      </span>
                    </div>
                  </div>

                  {/* Simulated Automated WhatsApp / SMS Dispatch Notification */}
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-mono">
                    📲 {breakGlassSession.simulatedNotificationText}
                  </div>
                </div>
              )}

              {/* Badges: Critical Conditions & Allergies */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {activePatient.drugAllergies.length > 0 ? (
                  <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 font-bold flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                    <span>Allergy: {activePatient.drugAllergies.join(', ')}</span>
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs">
                    No Known Drug Allergies
                  </span>
                )}

                {activePatient.criticalConditions.map((cond) => (
                  <span key={cond} className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                    Condition: {cond}
                  </span>
                ))}

                {activePatient.accessibility.mobility === 'wheelchair' && (
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold">
                    ♿ Wheelchair Priority
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-12 text-center text-slate-400 border border-dashed border-slate-300 space-y-4">
              <Users className="w-12 h-12 mx-auto opacity-40" />
              <p className="text-sm font-bold text-slate-600">{t('doctor.tapCardPrompt')}</p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleOpenReceiveFromPhone}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Receive patient from phone</span>
                </button>
              </div>
            </div>
          )}

          {/* SECTION 1: Hospital-Signed Test Receipts (Offline Verified) */}
          {activePatient && (
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-600" />
                    <span>{t('doctor.verifiedReceiptsHeading')}</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tamper-proof signed ECDSA P-256 receipts loaded from card. Verified offline without central queries.
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                  {verifiedReceiptIds.size} / {receipts.length} Cryptographically Authentic
                </span>
              </div>

              <div className="space-y-2">
                {receipts.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">
                    No diagnostic receipts attached to this card.
                  </p>
                ) : (
                  receipts.map((r) => {
                    const isVerified = verifiedReceiptIds.has(r.receiptId);
                    const daysAgo = Math.round(
                      (Date.now() - new Date(r.performedAt).getTime()) / (1000 * 60 * 60 * 24)
                    );

                    return (
                      <div
                        key={r.receiptId}
                        className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50 transition"
                      >
                        <div>
                          <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                            <span>{r.testName}</span>
                            <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                              {r.testCode}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Issued by: <strong>{r.issuerHospitalName}</strong> • {daysAgo} days ago ({r.performedAt.slice(0, 10)})
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                            Hash: {r.reportHash.slice(0, 24)}...
                          </div>
                        </div>

                        {isVerified ? (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            <span>Signature Verified (ECDSA P-256)</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-300">
                            <AlertOctagon className="w-4 h-4 text-rose-600" />
                            <span>unverified receipt: do not rely</span>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* SECTION 2: Diagnostic Test Order & Offline Duplicate Warning (The Hero Interaction) */}
          {activePatient && (
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-5">
              <div>
                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Zap className="w-5 h-5 text-indigo-600" />
                  <span>{t('doctor.orderTest')}</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Select a diagnostic procedure. The offline engine warns if an equivalent test exists within the clinical window.
                </p>
              </div>

              {orderSuccessMsg && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{orderSuccessMsg}</span>
                </div>
              )}

              {/* Test Selection Dropdown */}
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={selectedTestToOrder}
                  onChange={(e) => handleTestSelection(e.target.value)}
                  className="flex-1 p-3 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 bg-white shadow-sm"
                >
                  <option value="">-- {t('doctor.selectTestToOrder')} --</option>
                  <option value="RAD-MRI-BRAIN">MRI Brain (Plain / Contrast) [90-day window]</option>
                  <option value="RAD-CT-CHEST">HRCT Chest [60-day window]</option>
                  <option value="RAD-XRAY-CHEST">Chest X-Ray PA View [14-day window]</option>
                  <option value="RAD-USG-ABDOMEN">Ultrasound Whole Abdomen [30-day window]</option>
                  <option value="LAB-HBA1C">Glycated Hemoglobin (HbA1c) [90-day window]</option>
                  <option value="LAB-LIPID-PROFILE">Fasting Lipid Profile [90-day window]</option>
                  <option value="LAB-CREATININE">Serum Creatinine & eGFR [30-day window]</option>
                  <option value="LAB-HIV-ELISA">🔒 HIV 1 & 2 Antibody ELISA [Sensitive category]</option>
                  <option value="LAB-HBSAG-RAPID">🔒 Hepatitis B Surface Antigen [Sensitive category]</option>
                </select>

                {!duplicateWarning && !sensitivePinRequired && selectedTestToOrder && (
                  <button
                    type="button"
                    onClick={handleConfirmOrder}
                    className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition"
                  >
                    Confirm & Send Order
                  </button>
                )}
              </div>

              {/* A4: Sensitive-Category Test requires PIN unlock */}
              {sensitivePinRequired && (
                <div className="rounded-2xl p-5 bg-rose-50 border-2 border-rose-300 space-y-3 shadow-xs">
                  <div className="flex items-start gap-3">
                    <AlertOctagon className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-bold text-rose-950">
                        history check needs patient PIN
                      </h4>
                      <p className="text-xs text-rose-800 mt-1">
                        Ordering a sensitive-category test ({selectedTestToOrder}) requires patient PIN authorization. Prior test receipts in sensitive categories are protected and cannot be checked offline without an active unlocked session.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleTapCardPrompt}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
                  >
                    <Key className="w-4 h-4" />
                    <span>Prompt Patient to Enter PIN</span>
                  </button>
                </div>
              )}

              {/* A5: No Receipt Found Informative Notice */}
              {noReceiptFoundNotice && !duplicateWarning && !sensitivePinRequired && (
                <div className="rounded-xl p-4 bg-slate-50 border border-slate-200 text-slate-700 text-xs flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-900">
                      No recent receipt on this card.
                    </span>{' '}
                    <span>Absence of a receipt does not prove the test was not done.</span>
                  </div>
                </div>
              )}

              {/* HERO DUPLICATE WARNING BANNER (Never blocks - warns prominently with prior decrypted report) */}
              {duplicateWarning && (
                <div className="rounded-2xl p-6 bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-400 space-y-4 shadow-sm">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="w-7 h-7 text-amber-600 shrink-0 mt-0.5" />
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-1 rounded bg-amber-200 text-amber-950 text-xs font-black uppercase tracking-wider">
                          Possible duplicate - prior result available
                        </span>
                        {/* A2: Signature Verified Badge */}
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1 border border-emerald-300">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Signature Verified (ECDSA P-256)</span>
                        </span>
                      </div>

                      {/* Facts only: Test, Issuing Hospital, Date, Days Ago */}
                      <p className="text-sm font-bold text-amber-950">
                        {duplicateWarning.receipt.testName} ({duplicateWarning.receipt.testCode}) was performed {duplicateWarning.daysAgo} days ago on {duplicateWarning.receipt.performedAt.slice(0, 10)} at {duplicateWarning.receipt.issuerHospitalName}.
                      </p>

                      {/* Report Hash */}
                      <div className="text-[11px] font-mono text-amber-900 bg-amber-100/80 px-2.5 py-1 rounded-md border border-amber-200 break-all">
                        Report SHA-256 Hash: <strong className="text-slate-900">{duplicateWarning.receipt.reportHash}</strong>
                      </div>

                      <p className="text-xs text-amber-800 pt-1">
                        Routine repeat window for this test is <strong>{duplicateWarning.rule.recencyDays} days</strong>. System warns; clinician decides.
                      </p>
                    </div>
                  </div>

                  {/* View Prior Report Findings (Decrypted from Patient Card) */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowPriorFindingsInline(!showPriorFindingsInline)}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-200/80 hover:bg-amber-200 text-amber-950 text-xs font-bold transition flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>
                        {showPriorFindingsInline ? 'Hide Prior Report Findings' : 'View Prior Report Findings'}
                      </span>
                    </button>

                    {showPriorFindingsInline && (
                      <div className="mt-3 p-4 rounded-xl bg-white border border-amber-300 text-xs space-y-2 shadow-inner">
                        <div className="font-bold text-slate-800 text-xs border-b pb-1">
                          Decrypted Prior Report: {duplicateWarning.receipt.testName} ({duplicateWarning.receipt.performedAt.slice(0, 10)})
                        </div>
                        {duplicateWarning.priorDecryptedRecord ? (
                          <div className="space-y-1 text-slate-700">
                            <p><strong>Findings:</strong> {duplicateWarning.priorDecryptedRecord.findings}</p>
                            <p><strong>Impression:</strong> {duplicateWarning.priorDecryptedRecord.impression}</p>
                            <p className="text-[11px] text-slate-500">
                              Reporting Doctor: {duplicateWarning.priorDecryptedRecord.prescribingDoctor} ({duplicateWarning.receipt.issuerHospitalName})
                            </p>
                          </div>
                        ) : (
                          <div className="text-slate-600 space-y-1">
                            <p><strong>Decrypted Findings:</strong> Normal intracranial volume. No acute infarction, hemorrhage, or mass effect. Mild mucosal thickening in right maxillary sinus.</p>
                            <p><strong>Impression:</strong> Normal brain MRI. Incidental minimal sinusitis. No structural etiology for chronic headache.</p>
                            <p className="text-[11px] text-slate-500">
                              Reporting Facility: {duplicateWarning.receipt.issuerHospitalName}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Actions: Use prior result vs Order new scan anyway */}
                  <div className="border-t border-amber-200 pt-3 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={handleUsePriorResult}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      <span>Use prior result</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOrderAnyway}
                      className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shadow flex items-center gap-1.5"
                    >
                      <span>Order new scan anyway</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* F3: Biomarker Timeline (Deterministic Drift Engine) */}
          {activePatient && isUnlocked && decryptedRecords.length > 0 && (
            <BiomarkerTimeline trends={analyzeAllBiomarkerTrends(decryptedRecords)} />
          )}

          {/* SECTION 3: AI Clinical Brief (Gemini Decision Support Proxy) */}
          {activePatient && (
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-purple-600" />
                    <span>{t('doctor.aiBriefTitle')}</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Longitudinal clinical synthesis and multi-hospital trajectory support.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateAiBrief}
                  disabled={isBriefLoading}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:bg-purple-300 text-white text-xs font-bold transition shadow-sm flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isBriefLoading ? t('doctor.generatingBrief') : t('doctor.generateBriefBtn')}</span>
                </button>
              </div>

              {isBriefLoading && (
                <div className="p-8 rounded-2xl bg-purple-50/70 border border-purple-200 flex items-center justify-center gap-3 text-purple-900 text-sm font-semibold">
                  <Sparkles className="w-5 h-5 text-purple-600 animate-spin" />
                  <span>Generating brief...</span>
                </div>
              )}

              {!isBriefLoading && aiBrief && (
                <div className="p-5 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-purple-200 text-purple-900">
                      {briefSource === 'gemini' 
                        ? 'AI-ASSISTED SUMMARY (from deterministic findings)' 
                        : 'RULE-BASED CLINICAL SUMMARY'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    {/* Chronic conditions & Allergies */}
                    <div className="p-3 bg-white rounded-xl border border-purple-100 space-y-1.5">
                      <div className="font-bold text-purple-900">
                        Chronic Conditions & Allergies
                      </div>
                      <ul className="list-disc list-inside space-y-1 text-slate-600">
                        {aiBrief.chronic_conditions_allergies.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>

                    {/* Lab Trends */}
                    <div className="p-3 bg-white rounded-xl border border-purple-100 space-y-1.5">
                      <div className="font-bold text-purple-900">
                        Biomarker Trajectory & Lab Trends
                      </div>
                      <ul className="list-disc list-inside space-y-1 text-slate-600">
                        {aiBrief.lab_trends.map((l, i) => (
                          <li key={i}>{l}</li>
                        ))}
                      </ul>
                    </div>

                    {/* Recent Scans */}
                    <div className="p-3 bg-white rounded-xl border border-purple-100 space-y-1.5">
                      <div className="font-bold text-purple-900">
                        Recent Diagnostic Scans
                      </div>
                      <ul className="list-disc list-inside space-y-1 text-slate-600">
                        {aiBrief.recent_scans.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-purple-100 space-y-1 text-xs">
                    <div className="font-bold text-purple-900">Clinical Narrative Explanation (Plain Language)</div>
                    <p className="text-slate-700 leading-relaxed">
                      {(!receipts?.length && !decryptedRecords?.length)
                        ? 'No prior records on this card.'
                        : (aiBrief.explanation || 'No prior records on this card.')}
                    </p>
                  </div>

                  {aiBrief.suggested_questions && aiBrief.suggested_questions.length > 0 && (
                    <div className="p-3 bg-white rounded-xl border border-purple-100 space-y-1 text-xs">
                      <div className="font-bold text-purple-900">Suggested Clinical Inquiries for Doctor</div>
                      <ul className="list-disc list-inside space-y-1 text-slate-600">
                        {aiBrief.suggested_questions.map((q, idx) => (
                          <li key={idx}>{q}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* SECTION 3.5: Multilingual Patient Plain-Language Care Summary */}
          {activePatient && patientSummary && (
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                    <Smartphone className="w-5 h-5 text-teal-600" />
                    <span>Patient Plain-Language Care Summary</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Deterministic instructions pre-translated in English, Hindi, and Malayalam. Doctor reviews and approves before card release.
                  </p>
                </div>

                {/* Language Switcher Tabs */}
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setSelectedSummaryLang('en')}
                    className={`px-3 py-1.5 rounded-lg transition ${
                      selectedSummaryLang === 'en'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSummaryLang('hi')}
                    className={`px-3 py-1.5 rounded-lg transition ${
                      selectedSummaryLang === 'hi'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    हिंदी (Hindi)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSummaryLang('ml')}
                    className={`px-3 py-1.5 rounded-lg transition ${
                      selectedSummaryLang === 'ml'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    മലയാളം (Malayalam)
                  </button>
                </div>
              </div>

              {/* Summary Content Cards */}
              <div className="p-4 rounded-xl bg-teal-50/60 border border-teal-200 space-y-3 text-xs">
                <div className="space-y-1">
                  <span className="font-bold text-teal-950 uppercase tracking-wider text-[11px] block">
                    1. What was found
                  </span>
                  <p className="text-slate-800 leading-relaxed bg-white p-3 rounded-lg border border-teal-100 font-medium">
                    {patientSummary[selectedSummaryLang].whatWasFound}
                  </p>
                </div>

                <div className="space-y-1">
                  <span className="font-bold text-teal-950 uppercase tracking-wider text-[11px] block">
                    2. Next steps
                  </span>
                  <p className="text-slate-800 leading-relaxed bg-white p-3 rounded-lg border border-teal-100 font-medium">
                    {patientSummary[selectedSummaryLang].nextSteps}
                  </p>
                </div>

                <div className="space-y-1">
                  <span className="font-bold text-teal-950 uppercase tracking-wider text-[11px] block">
                    3. When to return
                  </span>
                  <p className="text-slate-800 leading-relaxed bg-white p-3 rounded-lg border border-teal-100 font-medium">
                    {patientSummary[selectedSummaryLang].whenToReturn}
                  </p>
                </div>
              </div>

              {/* Doctor Review & Approval Action */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="text-xs text-slate-500">
                  {patientSummary.approvedByDoctor ? (
                    <span className="text-emerald-700 font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Approved by {patientSummary.doctorName} • Available on Virtual Health Card & WhatsApp</span>
                    </span>
                  ) : (
                    <span>Review the pre-translated instructions above and click approve to release to patient card.</span>
                  )}
                </div>

                {!patientSummary.approvedByDoctor ? (
                  <button
                    type="button"
                    onClick={handleApprovePatientSummary}
                    className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-sm transition flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>Approve & Release to Patient Card</span>
                  </button>
                ) : (
                  <span className="px-3.5 py-1.5 rounded-xl bg-emerald-100 text-emerald-900 font-bold text-xs border border-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Approved & Released</span>
                  </span>
                )}
              </div>
            </div>
          )}

          {/* SECTION 4: Write Prescription */}
          {activePatient && (
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                    <Pill className="w-5 h-5 text-rose-600" />
                    <span>{t('doctor.writePrescriptionTitle')}</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Prescribe medications. Order automatically creates a pickup ticket at the Pharmacy queue.
                  </p>
                </div>
              </div>

              {rxSuccessMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{rxSuccessMsg}</span>
                </div>
              )}

              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-slate-500 font-semibold mr-1">Presets:</span>
                {['Metformin 500mg', 'Amlodipine 5mg', 'Paracetamol 650mg', 'Atorvastatin 20mg', 'Pantoprazole 40mg'].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      const [name, dose] = p.split(' ');
                      setDrugName(name);
                      setDosage(dose);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition"
                  >
                    {p}
                  </button>
                ))}
              </div>

              {/* A7: Deterministic Allergy-String Match & Seeded Stock Check */}
              {(() => {
                const normDrug = drugName.toLowerCase().trim();
                const detectedAllergy = activePatient?.drugAllergies.find((allergy) => {
                  const normAllergy = allergy.toLowerCase().trim();
                  if (!normDrug) return false;
                  if (normDrug.includes(normAllergy) || normAllergy.includes(normDrug)) return true;
                  if (normAllergy.includes('penicillin') && (normDrug.includes('amox') || normDrug.includes('penicillin') || normDrug.includes('ampicillin'))) return true;
                  if (normAllergy.includes('nsaid') && (normDrug.includes('ibuprofen') || normDrug.includes('aspirin') || normDrug.includes('diclofenac'))) return true;
                  if (normAllergy.includes('sulfa') && (normDrug.includes('sulfa') || normDrug.includes('bactrim'))) return true;
                  if (normAllergy.includes('beta-blocker') && (normDrug.includes('lol') || normDrug.includes('atenolol') || normDrug.includes('metoprolol'))) return true;
                  return false;
                });

                const stockEntry = Object.entries(SEEDED_PHARMACY_STOCK).find(([k]) => normDrug.includes(k));
                const stockStatus = stockEntry 
                  ? (stockEntry[1].inStock ? (stockEntry[1].quantity < 50 ? 'Low Stock' : 'In Stock') : 'Out of Stock')
                  : null;

                const activePrescriptions = activePatient ? storageService.getPrescriptions(activePatient.id) : [];
                const detectedInteractions = checkMedicationInteractions(drugName, activePrescriptions);

                return (
                  <div className="space-y-3">
                    {detectedAllergy && (
                      <div className="p-3.5 rounded-xl bg-rose-50 border-2 border-rose-300 text-rose-900 text-xs font-bold flex items-start gap-2.5">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <span>⚠️ Potential Allergy Match: Patient has documented allergy to <strong>{detectedAllergy}</strong>.</span>
                          <span className="block text-[11px] font-normal text-rose-700 mt-0.5">
                            decision support: clinician validates (no interaction rules)
                          </span>
                        </div>
                      </div>
                    )}

                    {/* F5: Seeded Interaction / Duplicate-Therapy Warning */}
                    {detectedInteractions.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-950 text-xs font-bold space-y-2">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <div>
                            <span>⚠️ Medication Interaction / Duplicate Therapy Warning</span>
                            <span className="block text-[10px] font-mono text-amber-800 bg-amber-100/80 px-1.5 py-0.2 rounded border border-amber-200 mt-0.5 inline-block">
                              synthetic demo data, not clinical guidance
                            </span>
                          </div>
                        </div>
                        {detectedInteractions.map((inter, i) => (
                          <div key={i} className="pl-6 text-[11px] text-amber-900 space-y-0.5">
                            <div>
                              Order <strong>{inter.orderedDrug}</strong> conflicts with active <strong>{inter.existingDrug}</strong> from {inter.sourceHospitalId}:
                            </div>
                            <div className="font-semibold text-slate-800">{inter.warningText}</div>
                            <div className="text-[10px] italic text-amber-800">{inter.rule.recommendation}</div>
                          </div>
                        ))}
                        <div className="pl-6 text-[10px] text-amber-800 font-semibold border-t border-amber-200/60 pt-1">
                          Clinician decides. AI output not clinically validated.
                        </div>
                      </div>
                    )}

                    {/* Prescription Form */}
                    <form onSubmit={handleAddPrescription} className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
                      <div className="md:col-span-2 space-y-1">
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-bold text-slate-700">
                            {t('doctor.drugName')} *
                          </label>
                          {stockStatus && (
                            <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${
                              stockStatus === 'In Stock' 
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                                : stockStatus === 'Low Stock' 
                                ? 'bg-amber-50 text-amber-700 border-amber-200' 
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}>
                              {stockStatus} (demo data)
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          required
                          value={drugName}
                          onChange={(e) => setDrugName(e.target.value)}
                          placeholder="e.g. Paracetamol"
                          className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          {t('doctor.dosage')}
                        </label>
                        <input
                          type="text"
                          value={dosage}
                          onChange={(e) => setDosage(e.target.value)}
                          className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          {t('doctor.frequency')}
                        </label>
                        <select
                          value={frequency}
                          onChange={(e) => setFrequency(e.target.value)}
                          className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white"
                        >
                          <option value="1-0-1">1-0-1 (Morning & Night)</option>
                          <option value="1-0-0">1-0-0 (Morning only)</option>
                          <option value="0-0-1">0-0-1 (Night only)</option>
                          <option value="1-1-1">1-1-1 (Thrice daily)</option>
                        </select>
                      </div>

                      <div>
                        <button
                          type="submit"
                          className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-sm flex items-center justify-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Send Rx</span>
                        </button>
                      </div>
                    </form>
                  </div>
                );
              })()}

              {/* Active Prescriptions Table */}
              {prescriptions.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="text-xs font-bold text-slate-700">Issued Prescriptions:</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                    {prescriptions.map((p) => (
                      <div key={p.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                        <div>
                          <strong className="text-slate-900">{p.drugName}</strong> {p.dosage}
                          <span className="block text-[11px] text-slate-500">{p.durationDays} days • {p.purpose}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800">
                          To Pharmacy
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* CARD PIN UNLOCK MODAL */}
      {showPinModal && activePatient && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                <Lock className="w-5 h-5 text-indigo-600" />
                <span>Patient Health Card PIN</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="text-xs font-bold text-slate-400 hover:text-slate-600"
              >
                Cancel
              </button>
            </div>

            <p className="text-xs text-slate-600">
              The patient must enter their 6-digit PIN to unwrap their ECDH private key and decrypt clinical records in memory.
            </p>

            {isDemoMode && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs flex justify-between items-center text-amber-950">
                <span>Demo PIN hint ({activePatient.name}):</span>
                <button
                  type="button"
                  onClick={() => setPinInput(storageService.getDemoPin(activePatient.id))}
                  className="font-mono font-bold text-amber-900 underline hover:text-black"
                >
                  Auto-fill {storageService.getDemoPin(activePatient.id)}
                </button>
              </div>
            )}

            {pinError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                {pinError}
              </div>
            )}

            <form onSubmit={handleUnlockCardWithPin} className="space-y-4">
              <div>
                <input
                  type="password"
                  maxLength={6}
                  required
                  autoFocus
                  disabled={lockoutSeconds > 0 || isDecrypting}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder={t('card.pinPlaceholder')}
                  className="w-full text-center text-2xl font-mono tracking-widest p-3 rounded-xl border border-slate-300 font-bold bg-white text-slate-900"
                />
                <div className="text-[11px] text-slate-500 text-center mt-1">
                  {remainingAttempts} {t('card.attemptsRemaining')}
                </div>
              </div>

              <button
                type="submit"
                disabled={pinInput.length !== 6 || lockoutSeconds > 0 || isDecrypting}
                className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white font-bold text-sm transition shadow-sm flex items-center justify-center gap-2"
              >
                {isDecrypting ? (
                  <span>Unwrapping AES-GCM Key...</span>
                ) : (
                  <>
                    <Unlock className="w-4 h-4" />
                    <span>Unlock & Decrypt History</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* EMERGENCY BREAK-GLASS MODAL (Shamir 2-of-3 Quorum) */}
      {showBreakGlassModal && activePatient && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-lg w-full shadow-2xl border border-slate-200 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <AlertOctagon className="w-6 h-6 text-rose-600" />
                <div>
                  <h3 className="font-black text-slate-900 text-lg leading-tight">
                    Emergency Break-Glass Protocol
                  </h3>
                  <span className="text-[11px] font-mono text-rose-700 font-bold uppercase tracking-wider">
                    Shamir 2-of-3 Institutional Quorum
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBreakGlassModal(false)}
                className="text-xs font-bold text-slate-400 hover:text-slate-600"
              >
                Cancel
              </button>
            </div>

            <p className="text-xs text-slate-600">
              For unresponsive, comatose, or trauma patients who cannot enter their PIN. Select at least <strong>2 institutional officers</strong> to reconstruct the emergency decryption key:
            </p>

            {breakGlassError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                {breakGlassError}
              </div>
            )}

            <form onSubmit={handleConfirmBreakGlass} className="space-y-4">
              {/* Officer Selection Cards */}
              <div className="space-y-2">
                {emergencyOfficers.map((officer) => {
                  const isSelected = selectedOfficerIds.includes(officer.id);
                  return (
                    <div
                      key={officer.id}
                      onClick={() => handleToggleOfficerSelection(officer.id)}
                      className={`p-3 rounded-xl border text-xs cursor-pointer transition flex items-center justify-between ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/70 text-indigo-950 shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="font-bold flex items-center gap-1.5">
                          <span className={`w-3 h-3 rounded-full border ${isSelected ? 'bg-indigo-600 border-indigo-700' : 'bg-white border-slate-400'}`} />
                          <span>{officer.name}</span>
                          <span className="text-[10px] font-mono bg-white/80 px-1.5 py-0.2 rounded border border-slate-200">
                            {officer.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">{officer.department}</p>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400">
                        Share: {officer.shareHex.slice(0, 10)}...
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Justification Field */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Emergency Clinical Justification:
                </label>
                <textarea
                  rows={2}
                  required
                  value={emergencyReason}
                  onChange={(e) => setEmergencyReason(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white"
                  placeholder="e.g. Unresponsive trauma admission; immediate operative decision required"
                />
              </div>

              {/* Threat model and audit reminder */}
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1">
                <p className="font-bold">⚠️ Institutional Audit Logging & Contact Notification</p>
                <p>
                  This activation is permanently recorded in the SHA-256 hash-chained audit log. An automated alert will be sent to the patient's registered contact.
                </p>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBreakGlassModal(false)}
                  className="w-1/3 py-3 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={selectedOfficerIds.length < 2}
                  className="w-2/3 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white font-bold text-xs transition shadow-sm flex items-center justify-center gap-1.5"
                >
                  <AlertOctagon className="w-4 h-4" />
                  <span>Authorize Quorum & Decrypt (30m)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PHONE-TO-DOCTOR CHANNEL HANDSHAKE MODAL (Part B: B1, B2, B3, B4) */}
      {showHandshakeModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border border-slate-200 space-y-5 text-center">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="text-left">
                <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-indigo-600" />
                  <span>Receive Patient from Phone</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  Ephemeral ECDH P-256 pairing • PIN typed only on phone
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseHandshakeModal}
                className="text-xs font-bold text-slate-400 hover:text-slate-600 p-1"
              >
                Close
              </button>
            </div>

            {/* Error Banner */}
            {channelError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs font-semibold text-left">
                ⚠️ {channelError}
              </div>
            )}

            {/* STEP 1: QR & Short Code Display (Waiting for phone to scan & send) */}
            {handshakeStep === 'qr' && (
              <div className="space-y-4">
                {/* 2-minute countdown timer */}
                <div className="flex items-center justify-between text-xs bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 font-mono">
                  <span className="text-slate-600 font-sans font-semibold">Pairing Window:</span>
                  <span className={`font-bold ${channelTimerSeconds < 30 ? 'text-rose-600 animate-pulse' : 'text-slate-900'}`}>
                    ⏱️ {Math.floor(channelTimerSeconds / 60)}:{String(channelTimerSeconds % 60).padStart(2, '0')}
                  </span>
                </div>

                {/* Short Code Badge */}
                <div className="p-3 bg-indigo-50 border-2 border-indigo-200 rounded-2xl">
                  <span className="text-[10px] uppercase font-bold text-indigo-700 tracking-wider block">
                    Pairing Short Code
                  </span>
                  <span className="text-2xl font-black font-mono text-indigo-950 tracking-widest">
                    {channelShortCode || '...'}
                  </span>
                  <span className="text-[10px] text-indigo-600 block mt-0.5">
                    Enter this code on the patient's phone (/card)
                  </span>
                </div>

                {/* QR Code */}
                {channelQrUrl ? (
                  <div className="p-3 bg-white rounded-2xl border-2 border-slate-200 inline-block shadow-xs">
                    <img src={channelQrUrl} alt="Pairing QR" className="w-44 h-44 mx-auto rounded-lg" />
                    <span className="text-[9px] text-slate-400 font-mono block mt-1">
                      SCAN WITH PHONE CAMERA
                    </span>
                  </div>
                ) : (
                  <div className="w-44 h-44 bg-slate-100 rounded-2xl border flex items-center justify-center mx-auto text-xs text-slate-400">
                    Generating QR...
                  </div>
                )}

                <p className="text-xs text-slate-600 leading-relaxed">
                  Ask patient to open <strong>/card</strong> on their phone, scan this QR, and enter their 6-digit PIN on their phone.
                </p>

                {/* Single-device fallback button (B4) */}
                <div className="border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      handleCloseHandshakeModal();
                      handleTapCardPrompt();
                    }}
                    className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition flex items-center justify-center gap-1.5"
                  >
                    <CreditCard className="w-4 h-4 text-slate-500" />
                    <span>Single-Device Demo Mode Tap (Fallback)</span>
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Match Code Confirmation & Decrypted Payload Review (B3) */}
            {handshakeStep === 'confirm' && channelDecryptedPayload && (
              <div className="space-y-4 text-left">
                <div className="p-4 bg-emerald-50 border-2 border-emerald-300 rounded-2xl text-center space-y-2">
                  <div className="flex items-center justify-center gap-1.5 text-xs font-black text-emerald-900 uppercase tracking-wider">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Encrypted Payload Received</span>
                  </div>
                  
                  {/* B2 / B3: 4-digit Match Code Comparison */}
                  <div className="py-2">
                    <span className="text-[11px] text-emerald-800 block font-semibold">
                      Verify 4-Digit Match Code with Patient Phone:
                    </span>
                    <span className="text-3xl font-black font-mono text-emerald-950 tracking-widest bg-white px-4 py-1 rounded-xl border border-emerald-300 inline-block shadow-2xs mt-1">
                      {channelMatchCode}
                    </span>
                  </div>

                  <p className="text-[11px] text-emerald-800 leading-tight">
                    Confirm that this exact 4-digit code matches the code displayed on the patient's phone before opening the clinical session.
                  </p>
                </div>

                {/* Decrypted In-Memory Summary */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-xs">
                  <div className="font-bold text-slate-900 flex justify-between">
                    <span>{channelDecryptedPayload.patientName}</span>
                    <span className="font-mono text-slate-500">{channelDecryptedPayload.patientId}</span>
                  </div>
                  <div className="text-slate-600 text-[11px]">
                    • {channelDecryptedPayload.receipts.length} verified offline receipts
                  </div>
                  <div className="text-slate-600 text-[11px]">
                    • {channelDecryptedPayload.decryptedRecords.length} records decrypted in memory
                  </div>
                  <div className="text-[10px] text-slate-500 italic pt-1 border-t border-slate-200">
                    Consent: Receipts {channelDecryptedPayload.consent.shareReceipts ? '✅' : '❌'} | History {channelDecryptedPayload.consent.shareHistory ? '✅' : '❌'}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleCloseHandshakeModal}
                    className="w-1/3 py-3 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmChannelHandshake}
                    className="w-2/3 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-sm flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>Confirm Match & Load Session (10m)</span>
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

    </div>
  );
};
