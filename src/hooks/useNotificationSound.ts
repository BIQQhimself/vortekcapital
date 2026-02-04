import { useCallback, useRef } from 'react';

type SoundType = 'notification' | 'win' | 'lose' | 'priceAlert';

export function useNotificationSound() {
  const audioContextRef = useRef<AudioContext | null>(null);

  const getAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    
    const audioContext = audioContextRef.current;
    
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }
    
    return audioContext;
  }, []);

  const playNotificationSound = useCallback(() => {
    try {
      const audioContext = getAudioContext();
      const currentTime = audioContext.currentTime;

      // Pleasant two-tone chime (C5 and E5)
      const frequencies = [523.25, 659.25];
      
      frequencies.forEach((freq, index) => {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = freq;
        oscillator.type = 'sine';
        
        const startTime = currentTime + (index * 0.1);
        gainNode.gain.setValueAtTime(0, startTime);
        gainNode.gain.linearRampToValueAtTime(0.3, startTime + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + 0.5);
        
        oscillator.start(startTime);
        oscillator.stop(startTime + 0.5);
      });
    } catch (error) {
      console.log('Audio notification not supported');
    }
  }, [getAudioContext]);

  const playWinSound = useCallback(() => {
    try {
      const audioContext = getAudioContext();
      const currentTime = audioContext.currentTime;

      // Victory fanfare - ascending arpeggio (C5, E5, G5, C6)
      const frequencies = [523.25, 659.25, 783.99, 1046.50];
      
      frequencies.forEach((freq, index) => {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = freq;
        oscillator.type = 'sine';
        
        const startTime = currentTime + (index * 0.12);
        gainNode.gain.setValueAtTime(0, startTime);
        gainNode.gain.linearRampToValueAtTime(0.4, startTime + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + 0.4);
        
        oscillator.start(startTime);
        oscillator.stop(startTime + 0.4);
      });

      // Add a final sustain chord
      setTimeout(() => {
        const chordFreqs = [523.25, 659.25, 783.99];
        chordFreqs.forEach((freq) => {
          const oscillator = audioContext.createOscillator();
          const gainNode = audioContext.createGain();
          
          oscillator.connect(gainNode);
          gainNode.connect(audioContext.destination);
          
          oscillator.frequency.value = freq;
          oscillator.type = 'triangle';
          
          const startTime = audioContext.currentTime;
          gainNode.gain.setValueAtTime(0, startTime);
          gainNode.gain.linearRampToValueAtTime(0.25, startTime + 0.05);
          gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + 0.8);
          
          oscillator.start(startTime);
          oscillator.stop(startTime + 0.8);
        });
      }, 500);
    } catch (error) {
      console.log('Win sound not supported');
    }
  }, [getAudioContext]);

  const playLoseSound = useCallback(() => {
    try {
      const audioContext = getAudioContext();
      const currentTime = audioContext.currentTime;

      // Descending minor tones (Eb5, Db5, C5)
      const frequencies = [622.25, 554.37, 523.25];
      
      frequencies.forEach((freq, index) => {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = freq;
        oscillator.type = 'sine';
        
        const startTime = currentTime + (index * 0.2);
        gainNode.gain.setValueAtTime(0, startTime);
        gainNode.gain.linearRampToValueAtTime(0.3, startTime + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + 0.5);
        
        oscillator.start(startTime);
        oscillator.stop(startTime + 0.5);
      });
    } catch (error) {
      console.log('Lose sound not supported');
    }
  }, [getAudioContext]);

  const playPriceAlertSound = useCallback(() => {
    try {
      const audioContext = getAudioContext();
      const currentTime = audioContext.currentTime;

      // Quick double beep for price alerts
      [0, 0.15].forEach((delay) => {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 880; // A5
        oscillator.type = 'sine';
        
        const startTime = currentTime + delay;
        gainNode.gain.setValueAtTime(0, startTime);
        gainNode.gain.linearRampToValueAtTime(0.35, startTime + 0.01);
        gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + 0.1);
        
        oscillator.start(startTime);
        oscillator.stop(startTime + 0.1);
      });
    } catch (error) {
      console.log('Price alert sound not supported');
    }
  }, [getAudioContext]);

  const playSound = useCallback((type: SoundType) => {
    switch (type) {
      case 'win':
        playWinSound();
        break;
      case 'lose':
        playLoseSound();
        break;
      case 'priceAlert':
        playPriceAlertSound();
        break;
      default:
        playNotificationSound();
    }
  }, [playNotificationSound, playWinSound, playLoseSound, playPriceAlertSound]);

  return { 
    playNotificationSound, 
    playWinSound, 
    playLoseSound, 
    playPriceAlertSound,
    playSound 
  };
}
