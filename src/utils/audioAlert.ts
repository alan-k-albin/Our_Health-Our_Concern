/**
 * Accessible Alert Audio & Speech Synthesis Utilities
 * 
 * 1. Web Audio API gentle synthetic chime (no external MP3/WAV dependencies)
 * 2. Mobile vibration support
 * 3. Web Speech API read-aloud voice guidance in English, Hindi, and Malayalam
 */

// Gentle two-tone synthetic chime for 5-tokens-ahead callout
export function playSyntheticChime(): void {
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    // First tone (523.25 Hz - C5)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, now);
    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.exponentialRampToValueAtTime(0.2, now + 0.05);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.4);

    // Second harmonious tone (659.25 Hz - E5)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(659.25, now + 0.2);
    gain2.gain.setValueAtTime(0.001, now + 0.2);
    gain2.gain.exponentialRampToValueAtTime(0.25, now + 0.25);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.2);
    osc2.stop(now + 0.7);
  } catch (err) {
    console.warn('Web Audio chime not permitted or supported:', err);
  }
}

// Gentle vibration trigger for mobile devices
export function triggerHapticFeedback(): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([200, 100, 200]);
    } catch {
      // Haptics not allowed
    }
  }
}

// Web Speech API read-aloud helper with fallback
export function speakGuidance(text: string, lang: 'en' | 'hi' | 'ml'): void {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;

  try {
    window.speechSynthesis.cancel(); // Stop any pending speech
    const utterance = new SpeechSynthesisUtterance(text);
    
    // Select best matching voice tag
    if (lang === 'hi') {
      utterance.lang = 'hi-IN';
    } else if (lang === 'ml') {
      utterance.lang = 'ml-IN';
    } else {
      utterance.lang = 'en-IN';
    }
    
    utterance.rate = 0.95; // Slightly slower for clarity in hospital settings
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  } catch (err) {
    console.warn('Speech synthesis error:', err);
  }
}
