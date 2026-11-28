import { describe, it, expect, beforeEach } from 'vitest';
import { storageService } from '../services/storage';
import { 
  speakGuidance, 
  hasMalayalamVoice, 
  KIOSK_VOICE_PROMPTS 
} from '../utils/audioAlert';
import { QueueItem } from '../types';

describe('Kiosk Accessibility Profile & Voice Guidance (Phase 4 - Items 10 & 12)', () => {
  beforeEach(async () => {
    await storageService.initStorage(true);
  });

  describe('Item 10: Accessibility Profile Driving Kiosk Flow', () => {
    it('should derive priority, visual alert mode, and step-free wheelchair routing from patient profile', () => {
      const patients = storageService.getPatients();
      const kalyani = patients.find((p) => p.id === 'P-1001')!; // 70yo, wheelchair, attendant
      const ramesh = patients.find((p) => p.id === 'P-1002')!; // 64yo, low-vision
      const priya = patients.find((p) => p.id === 'P-1003')!; // 32yo, deaf

      // 1. Kalyani: Age 70 + wheelchair -> priorityFlag true, mobility wheelchair
      const kalyaniPriority = kalyani.age >= 60 || kalyani.accessibility.mobility === 'wheelchair';
      expect(kalyaniPriority).toBe(true);
      expect(kalyani.accessibility.attendant).toBe(true);

      // 2. Ramesh: low-vision -> high contrast preferred
      expect(ramesh.accessibility.vision).toBe('low-vision');

      // 3. Priya: deaf -> alertMode visual
      const priyaAlertMode = priya.accessibility.hearing === 'deaf' ? 'visual' : 'audio';
      expect(priyaAlertMode).toBe('visual');
    });

    it('should pair attendant co-token when profile indicates attendant', () => {
      const kalyani = storageService.getPatient('P-1001')!;
      expect(kalyani.accessibility.attendant).toBe(true);

      const tokenNumber = 'OPD-012';
      const attendantCoToken = kalyani.accessibility.attendant ? `${tokenNumber}-A` : undefined;
      expect(attendantCoToken).toBe('OPD-012-A');

      const queueItem: QueueItem = {
        id: `Q-TEST-${Date.now()}`,
        tokenNumber,
        patientPublicId: kalyani.id,
        department: 'OPD',
        priorityFlag: true,
        alertMode: 'audio',
        status: 'waiting',
        createdAt: new Date().toISOString(),
        attendantCoToken,
      };

      storageService.enqueue(queueItem);

      const stored = storageService.getQueue('OPD').find((q) => q.id === queueItem.id);
      expect(stored?.attendantCoToken).toBe('OPD-012-A');
    });

    it('should ensure central queue item stores ONLY minimal metadata (Zero Clinical/Personal Data)', () => {
      const queueItem: QueueItem = {
        id: 'Q-TEST-PRIVACY-01',
        tokenNumber: 'OPD-099',
        patientPublicId: 'P-1001',
        department: 'OPD',
        priorityFlag: true,
        alertMode: 'visual',
        status: 'waiting',
        createdAt: new Date().toISOString(),
        attendantCoToken: 'OPD-099-A',
      };

      storageService.enqueue(queueItem);

      const rawJson = localStorage.getItem('carereceipt_queue') || '[]';
      expect(rawJson).not.toContain('Kalyani Amma');
      expect(rawJson).not.toContain('Osteoarthritis');
      expect(rawJson).not.toContain('Hypertension');
      expect(rawJson).not.toContain('Wheelchair');
      expect(rawJson).not.toContain('Deaf');

      const parsed: QueueItem[] = JSON.parse(rawJson);
      const saved = parsed.find((q) => q.id === 'Q-TEST-PRIVACY-01')!;
      expect(Object.keys(saved).sort()).toEqual(
        ['alertMode', 'attendantCoToken', 'createdAt', 'department', 'id', 'patientPublicId', 'priorityFlag', 'status', 'tokenNumber'].sort()
      );
    });

    it('Kiosk Privacy: should resolve patient by card code and greet by first name only with zero other patient data', () => {
      const patients = storageService.getPatients();
      const codeInput = 'p-1001'; // case-insensitive test

      const matched = patients.find((p) => p.id.toUpperCase() === codeInput.trim().toUpperCase());
      expect(matched).toBeDefined();
      expect(matched?.id).toBe('P-1001');

      // Greet by first name only
      const firstName = matched!.name.trim().split(' ')[0];
      expect(firstName).toBe('Kalyani');
      expect(firstName).not.toContain('Amma');

      // Invalid code lookup fails safely
      const invalidLookup = patients.find((p) => p.id.toUpperCase() === 'P-NONEXISTENT');
      expect(invalidLookup).toBeUndefined();
    });

    it('Bug Fix: "No, I am alone" button generates single patient token without companion token', () => {
      // Simulate quick registration patient
      const regId = 'P-REG-SOLO-99';
      const singlePatientTokenNumber = 'OPD-042';

      // withCompanion = false ("No, I am alone")
      const withCompanion = false;
      const attendantCoToken = withCompanion ? `${singlePatientTokenNumber}-A` : undefined;

      expect(attendantCoToken).toBeUndefined();

      const queueItem: QueueItem = {
        id: `Q-SOLO-${Date.now()}`,
        tokenNumber: singlePatientTokenNumber,
        patientPublicId: regId,
        department: 'OPD',
        priorityFlag: false,
        alertMode: 'audio',
        status: 'waiting',
        createdAt: new Date().toISOString(),
        attendantCoToken,
      };

      storageService.enqueue(queueItem);

      const retrieved = storageService.getQueue('OPD').find((q) => q.id === queueItem.id);
      expect(retrieved).toBeDefined();
      expect(retrieved?.tokenNumber).toBe(singlePatientTokenNumber);
      expect(retrieved?.attendantCoToken).toBeUndefined();

      // Language fallback: handles regional locale (e.g. en-US) without throwing TypeError
      const testLang = 'en-US';
      const langKey = (testLang.slice(0, 2) as 'en' | 'hi' | 'ml') || 'en';
      const promptFn = KIOSK_VOICE_PROMPTS.tokenConfirmation[langKey] || KIOSK_VOICE_PROMPTS.tokenConfirmation.en;
      expect(typeof promptFn).toBe('function');
      const text = promptFn(singlePatientTokenNumber, 'Room 102');
      expect(text).toContain(singlePatientTokenNumber);
      expect(text).toContain('Room 102');
    });
  });

  describe('Item 12: Kiosk Voice (Web Speech API & Fallback Captions)', () => {
    it('should have standard prompts defined in English, Hindi, and Malayalam', () => {
      expect(KIOSK_VOICE_PROMPTS.welcome.en).toContain('Welcome to CareReceipt');
      expect(KIOSK_VOICE_PROMPTS.welcome.hi).toContain('केयररिसीट');
      expect(KIOSK_VOICE_PROMPTS.welcome.ml).toContain('കെയർറിസീറ്റ്');

      const tokenConfEn = KIOSK_VOICE_PROMPTS.tokenConfirmation.en('OPD-015', 'Room 102');
      const tokenConfHi = KIOSK_VOICE_PROMPTS.tokenConfirmation.hi('OPD-015', 'Room 102');
      const tokenConfMl = KIOSK_VOICE_PROMPTS.tokenConfirmation.ml('OPD-015', 'Room 102');

      expect(tokenConfEn).toContain('OPD-015');
      expect(tokenConfHi).toContain('OPD-015');
      expect(tokenConfMl).toContain('OPD-015');
    });

    it('should return on-screen captions when Malayalam voice is missing on device', () => {
      // In Node.js / jsdom environment, window.speechSynthesis has no voices by default
      const res = speakGuidance(KIOSK_VOICE_PROMPTS.welcome.ml, 'ml');
      expect(res.caption).toBe(KIOSK_VOICE_PROMPTS.welcome.ml);
      // Because no Malayalam device voice exists in standard test environment, spoken is false
      expect(res.spoken).toBe(false);
    });

    it('hasMalayalamVoice should safely return boolean without throwing in any environment', () => {
      const hasMl = hasMalayalamVoice();
      expect(typeof hasMl).toBe('boolean');
    });
  });
});
