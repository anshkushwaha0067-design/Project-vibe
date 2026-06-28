/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef } from 'react';
import { 
  Phone, PhoneOff, MessageSquare, ShieldAlert, Clock, 
  Trash2, Volume2, VolumeX, Smartphone, Inbox, ChevronRight, X 
} from 'lucide-react';
import { ReminderAlert } from '../types';
import { playPhoneRingSound, ActiveRingHandle } from '../utils/audio';

interface AlertSimulatorProps {
  alerts: ReminderAlert[];
  activeCall: ReminderAlert | null;
  onAnswerCall: (alertId: string) => void;
  onDeclineCall: (alertId: string) => void;
  onDismissAlert: (alertId: string) => void;
  onClearAllAlerts: () => void;
  onTriggerTestCall?: () => void;
}

export default function AlertSimulator({
  alerts,
  activeCall,
  onAnswerCall,
  onDeclineCall,
  onDismissAlert,
  onClearAllAlerts,
  onTriggerTestCall
}: AlertSimulatorProps) {
  const [callTimer, setCallTimer] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [speechActive, setSpeechActive] = useState(false);
  const [speechError, setSpeechError] = useState(false);
  const [fallbackSubtitle, setFallbackSubtitle] = useState('');
  
  const ringHandleRef = useRef<ActiveRingHandle | null>(null);
  const callIntervalRef = useRef<any>(null);
  const fallbackIntervalRef = useRef<any>(null);

  // Fallback Audio & Subtitle voice synthesizer for sandboxed iframe environments
  const triggerAudioFallback = () => {
    if (fallbackIntervalRef.current) {
      clearInterval(fallbackIntervalRef.current);
    }
    setSpeechActive(true);
    setSpeechError(true);

    const textToSpeak = `Hello there! This is your task reminder assistant calling. Your deadline for ${activeCall?.taskTitle || 'your active quest'} is coming up soon. Please complete this event on your dashboard to claim your points!`;
    const words = textToSpeak.split(' ');
    let currentWordIndex = 0;

    const playBeep = (freq: number) => {
      if (isMuted) return;
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContextClass) return;
        const ctx = new AudioContextClass();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime);

        gain.gain.setValueAtTime(0.04, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        osc.stop(ctx.currentTime + 0.12);
      } catch (e) {}
    };

    fallbackIntervalRef.current = setInterval(() => {
      if (currentWordIndex >= words.length) {
        clearInterval(fallbackIntervalRef.current);
        setSpeechActive(false);
        setFallbackSubtitle('');
        return;
      }

      const chunk = words.slice(currentWordIndex, currentWordIndex + 4).join(' ');
      setFallbackSubtitle(chunk);

      // Play robotic tone simulation
      const pitchOffset = 300 + (currentWordIndex % 4) * 45 + Math.sin(currentWordIndex) * 20;
      playBeep(pitchOffset);

      currentWordIndex += 4;
    }, 450);
  };

  // Play ringtone on incoming call
  useEffect(() => {
    if (activeCall && activeCall.status === 'active') {
      // Start ringing sound
      if (!isMuted) {
        ringHandleRef.current = playPhoneRingSound();
      }
      setCallTimer(0);
    } else {
      // Stop ringing sound
      if (ringHandleRef.current) {
        ringHandleRef.current.stop();
        ringHandleRef.current = null;
      }
      if (callIntervalRef.current) {
        clearInterval(callIntervalRef.current);
        callIntervalRef.current = null;
      }
      setCallTimer(0);
      setSpeechActive(false);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }

    return () => {
      if (ringHandleRef.current) {
        ringHandleRef.current.stop();
      }
      if (callIntervalRef.current) {
        clearInterval(callIntervalRef.current);
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [activeCall, isMuted]);

  // Handle active answered call timer and text-to-speech
  useEffect(() => {
    if (activeCall && activeCall.status === 'answered') {
      // Start timer
      callIntervalRef.current = setInterval(() => {
        setCallTimer(prev => prev + 1);
      }, 1000);

      setSpeechError(false);
      setFallbackSubtitle('');

      // Web Speech API Text-to-Speech simulation with custom robotic fallback for iframe security blocks
      if (typeof window !== 'undefined' && 'speechSynthesis' in window && !isMuted) {
        try {
          window.speechSynthesis.cancel(); // Clear prior speech
          
          const textToSpeak = `Hello there! This is your task reminder assistant. We are calling to remind you about your upcoming event: ${activeCall.taskTitle}. There are ${Math.abs(activeCall.daysRemaining).toFixed(0)} days remaining until the deadline. Please complete this task on your dashboard to secure your points! Thank you and goodbye.`;
          
          const utterance = new SpeechSynthesisUtterance(textToSpeak);
          utterance.rate = 1.0;
          utterance.pitch = 1.1;
          
          utterance.onstart = () => {
            setSpeechActive(true);
            setSpeechError(false);
          };
          utterance.onend = () => setSpeechActive(false);
          utterance.onerror = (e) => {
            console.warn("SpeechSynthesis error, running fallback:", e);
            setSpeechActive(false);
            setSpeechError(true);
            triggerAudioFallback();
          };

          window.speechSynthesis.speak(utterance);

          // Fallback if browser says it is speaking but no sound actually emerges or if it is blocked
          const speechCheckTimeout = setTimeout(() => {
            if (typeof window !== 'undefined' && 'speechSynthesis' in window && !window.speechSynthesis.speaking && !speechActive) {
              console.warn("SpeechSynthesis did not start within timeout. Running fallback.");
              setSpeechError(true);
              triggerAudioFallback();
            }
          }, 1500);

          return () => {
            clearTimeout(speechCheckTimeout);
          };
        } catch (err) {
          console.error("SpeechSynthesis error:", err);
          setSpeechError(true);
          triggerAudioFallback();
        }
      } else {
        setSpeechError(true);
        triggerAudioFallback();
      }
    }

    return () => {
      if (callIntervalRef.current) {
        clearInterval(callIntervalRef.current);
        callIntervalRef.current = null;
      }
      if (fallbackIntervalRef.current) {
        clearInterval(fallbackIntervalRef.current);
        fallbackIntervalRef.current = null;
      }
    };
  }, [activeCall?.status]);

  const toggleMute = () => {
    setIsMuted(!isMuted);
    if (!isMuted) {
      if (ringHandleRef.current) {
        ringHandleRef.current.stop();
        ringHandleRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  };

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Filter alerts (SMS logs and history)
  const smsAlerts = alerts.filter(a => a.type === 'text');
  const pastCalls = alerts.filter(a => a.type === 'call' && a.status !== 'active');

  return (
    <div id="alert-simulator" className="space-y-4">
      
      {/* 📞 FULLSCREEN PHONE CALL MODAL INTERFACE */}
      {activeCall && (
        <div 
          id="incoming-call-modal" 
          className="fixed inset-0 bg-slate-950/90 z-50 flex flex-col items-center justify-center p-4 text-white transition-all duration-300 backdrop-blur-md"
        >
          {/* Incoming Call Header */}
          <div className="text-center space-y-2 max-w-sm px-4">
            <div className="relative mx-auto w-24 h-24 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mb-4">
              <div className="absolute inset-0 rounded-full bg-rose-500/10 animate-ping" />
              <Phone className="w-10 h-10 text-rose-400 animate-bounce" />
            </div>

            <span className="text-xs font-bold tracking-widest text-rose-400 uppercase bg-rose-500/10 px-3 py-1 rounded-full border border-rose-500/20">
              {activeCall.status === 'active' ? 'INCOMING REMINDER CALL' : 'ACTIVE REMINDER CALL'}
            </span>

            <h2 className="text-2xl font-black text-slate-100 mt-2">
              {activeCall.taskTitle}
            </h2>

            <p className="text-xs text-slate-400 font-semibold tracking-wide">
              Priority Task Alert • {activeCall.daysRemaining} Days Left
            </p>
          </div>

          {/* Answered Call Speaking Visualizer */}
          {activeCall.status === 'answered' ? (
            <div className="mt-8 text-center space-y-4 max-w-md px-6">
              <span className="font-mono text-xl font-bold text-slate-400 bg-slate-900/80 border border-slate-800 px-4 py-1.5 rounded-full">
                {formatTimer(callTimer)}
              </span>

              {/* Glowing Soundwave lines */}
              <div className="flex justify-center items-center gap-1 h-8">
                {[1, 2, 3, 4, 5, 6, 7, 8].map(bar => (
                  <div 
                    key={bar} 
                    className={`w-1 rounded-full bg-rose-400 transition-all duration-300 ${
                      speechActive ? 'animate-pulse' : 'h-1'
                    }`}
                    style={{ 
                      height: speechActive ? `${Math.random() * 24 + 4}px` : '4px',
                      animationDelay: `${bar * 100}ms`
                    }}
                  />
                ))}
              </div>

              {/* Speak Dialog Bubble */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-xs text-slate-300 leading-relaxed italic relative">
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 bg-slate-900 rotate-45 border-t border-l border-slate-800" />
                "Hello there! This is your task reminder assistant calling. Your deadline for <strong>{activeCall.taskTitle}</strong> is coming up soon. Please complete this event on your dashboard to claim your points!"
              </div>

              {speechError ? (
                <div className="flex flex-col items-center gap-1.5 mt-2 bg-amber-500/10 border border-amber-500/20 p-3 rounded-xl max-w-sm">
                  <div className="text-[11px] text-amber-400 font-bold flex items-center gap-1.5 justify-center">
                    <ShieldAlert className="w-4 h-4 animate-bounce shrink-0" />
                    <span>iFrame Speech Restriction Detected</span>
                  </div>
                  <p className="text-[10px] text-slate-300">Browser sandbox restricted default voice. Active robotic synthesis and closed-captions fallback initiated:</p>
                  {fallbackSubtitle && (
                    <p className="mt-2 text-xs font-mono font-bold text-pink-400 tracking-wide bg-black/40 px-3 py-1.5 rounded border border-white/5 animate-pulse w-full text-center">
                      📢 "{fallbackSubtitle}"
                    </p>
                  )}
                </div>
              ) : (
                speechActive && (
                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-rose-400 font-semibold">
                    <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                    <span>Synthesized voice playing aloud...</span>
                  </div>
                )
              )}
            </div>
          ) : (
            <div className="mt-8 text-center text-xs text-slate-400 animate-pulse font-medium">
              Ringing... Simulated telephone ring sound is playing
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-8 mt-12">
            {activeCall.status === 'active' ? (
              <>
                {/* Decline Button */}
                <button
                  id="btn-call-decline"
                  onClick={() => onDeclineCall(activeCall.id)}
                  className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-500 hover:scale-105 active:scale-95 transition-all flex items-center justify-center shadow-lg shadow-red-600/30 border border-red-500/20 cursor-pointer"
                  title="Decline Call"
                >
                  <PhoneOff className="w-7 h-7 text-white" />
                </button>

                {/* Answer Button */}
                <button
                  id="btn-call-answer"
                  onClick={() => onAnswerCall(activeCall.id)}
                  className="w-16 h-16 rounded-full bg-emerald-600 hover:bg-emerald-500 hover:scale-105 active:scale-95 transition-all flex items-center justify-center shadow-lg shadow-emerald-600/30 border border-emerald-500/20 cursor-pointer"
                  title="Answer Call"
                >
                  <Phone className="w-7 h-7 text-white animate-pulse" />
                </button>
              </>
            ) : (
              /* Hang Up Button (once answered) */
              <button
                id="btn-call-hangup"
                onClick={() => onDeclineCall(activeCall.id)}
                className="px-8 py-3 rounded-full bg-red-600 hover:bg-red-500 hover:scale-105 active:scale-95 transition-all flex items-center gap-2 shadow-lg shadow-red-600/30 border border-red-500/20 text-sm font-bold cursor-pointer"
              >
                <PhoneOff className="w-5 h-5 text-white" />
                Hang Up Call
              </button>
            )}
          </div>

          {/* Mute Ringtone Switch */}
          <button
            onClick={toggleMute}
            className="absolute bottom-8 text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1.5 transition px-3 py-1 bg-slate-900 border border-slate-800 rounded-lg"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            {isMuted ? 'Unmute Call Audio' : 'Mute Call Audio'}
          </button>
        </div>
      )}

      {/* 📱 SMARTPHONE NOTIFICATION BOX IN SIDEBAR */}
      <div id="device-notifs" className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-5 shadow-2xl text-white">
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-white/10 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-pink-500/10 rounded-lg text-pink-400">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Smartphone Alert Hub</h2>
              <p className="text-[10px] text-white/60">SMS Inboxes & Phone logs</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onTriggerTestCall && (
              <button
                id="btn-trigger-test-call"
                onClick={onTriggerTestCall}
                className="text-[10px] bg-pink-500/20 border border-pink-500/30 text-pink-300 hover:bg-pink-500/35 px-2.5 py-1 rounded-lg font-black tracking-wider uppercase transition cursor-pointer flex items-center gap-1"
                title="Immediately trigger an incoming test call to verify system behavior"
              >
                <Phone className="w-3 h-3 animate-pulse" />
                Test Call
              </button>
            )}
            {alerts.length > 0 && (
              <button
                id="btn-clear-alerts"
                onClick={onClearAllAlerts}
                className="text-[10px] text-white/50 hover:text-pink-300 flex items-center gap-1 font-semibold transition cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Clear Log
              </button>
            )}
          </div>
        </div>

        {alerts.length === 0 ? (
          <div className="text-center py-10">
            <Inbox className="w-8 h-8 text-white/20 mx-auto mb-2" />
            <h3 className="text-xs font-bold text-white/50">Device is quiet</h3>
            <p className="text-[10px] text-white/30 mt-0.5">Reminders appear automatically when dates draw close!</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
            {/* Display list of alerts */}
            {[...alerts].reverse().map((alert) => {
              const isSMS = alert.type === 'text';
              
              return (
                <div
                  id={`alert-row-${alert.id}`}
                  key={alert.id}
                  className={`p-3 rounded-xl border text-xs leading-relaxed transition-all ${
                    isSMS 
                      ? 'bg-white/10 border-white/10 hover:bg-white/15' 
                      : 'bg-[#ec4899]/10 border-pink-500/20 hover:bg-[#ec4899]/15'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <span className={`text-[9px] font-black tracking-wider uppercase px-2 py-0.5 rounded-full border ${
                      isSMS 
                        ? 'bg-pink-500/20 text-pink-300 border-pink-500/30' 
                        : 'bg-violet-500/20 text-violet-300 border-violet-500/30'
                    }`}>
                      {isSMS ? '💬 SMS Alert' : '📞 Call Log'}
                    </span>

                    <span className="text-[9px] text-white/40 font-mono flex items-center gap-0.5 font-bold">
                      <Clock className="w-2.5 h-2.5" />
                      {alert.timestamp}
                    </span>
                  </div>

                  <p className="text-white/90 text-xs font-medium">{alert.message}</p>

                  <div className="mt-2 flex items-center justify-between border-t border-white/5 pt-1.5 text-[10px] text-white/50">
                    <span className="font-semibold">Task: {alert.taskTitle}</span>
                    <button
                      id={`btn-dismiss-alert-${alert.id}`}
                      onClick={() => onDismissAlert(alert.id)}
                      className="text-white/40 hover:text-white font-bold flex items-center cursor-pointer transition"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
