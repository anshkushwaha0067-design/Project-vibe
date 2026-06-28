/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Calendar, Clock, FastForward, RotateCcw, Info } from 'lucide-react';

interface TimeMachineProps {
  simulatedTime: Date;
  onTimeChange: (newTime: Date) => void;
}

export default function TimeMachine({ simulatedTime, onTimeChange }: TimeMachineProps) {
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  };

  const adjustTime = (hours: number = 0, days: number = 0) => {
    const newTime = new Date(simulatedTime);
    newTime.setDate(newTime.getDate() + days);
    newTime.setHours(newTime.getHours() + hours);
    onTimeChange(newTime);
  };

  const handleManualChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.value) {
      onTimeChange(new Date(e.target.value));
    }
  };

  const resetToCurrent = () => {
    onTimeChange(new Date());
  };

  return (
    <div id="time-machine" className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-4.5 shadow-2xl text-white">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-pink-500/10 rounded-lg text-pink-400">
            <Clock className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-wide text-white/70 uppercase">Simulated Time Matrix</h2>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xl font-bold font-mono text-pink-200">
                {formatTime(simulatedTime)}
              </span>
              <span className="text-xs font-medium text-white/80 px-2 py-0.5 bg-white/10 border border-white/5 rounded-full flex items-center gap-1">
                <Calendar className="w-3 h-3 text-pink-300" />
                {formatDate(simulatedTime)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            id="btn-time-reset"
            onClick={resetToCurrent}
            className="p-2 bg-white/10 hover:bg-white/15 active:scale-95 border border-white/10 transition rounded-lg text-white hover:text-white flex items-center gap-1.5 text-xs font-medium cursor-pointer"
            title="Reset to real device system time"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Sync Now
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
        <button
          id="btn-time-add-1h"
          onClick={() => adjustTime(1, 0)}
          className="flex items-center justify-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-pink-500/25 border border-white/10 hover:border-pink-500/35 rounded-xl text-xs font-medium text-white transition-all duration-200 hover:shadow-sm cursor-pointer"
        >
          <FastForward className="w-3.5 h-3.5 text-pink-400" />
          +1 Hour
        </button>
        <button
          id="btn-time-add-1d"
          onClick={() => adjustTime(0, 1)}
          className="flex items-center justify-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-pink-500/25 border border-white/10 hover:border-pink-500/35 rounded-xl text-xs font-medium text-white transition-all duration-200 hover:shadow-sm cursor-pointer"
        >
          <FastForward className="w-3.5 h-3.5 text-pink-400" />
          +1 Day
        </button>
        <button
          id="btn-time-add-3d"
          onClick={() => adjustTime(0, 3)}
          className="flex items-center justify-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-pink-500/25 border border-white/10 hover:border-pink-500/35 rounded-xl text-xs font-medium text-white transition-all duration-200 hover:shadow-sm cursor-pointer"
        >
          <FastForward className="w-3.5 h-3.5 text-pink-400 animate-pulse" />
          +3 Days
        </button>

        <div className="relative">
          <input
            id="input-manual-time"
            type="datetime-local"
            onChange={handleManualChange}
            value={simulatedTime.toISOString().slice(0, 16)}
            className="w-full text-center px-2 py-2 bg-white/10 border border-white/10 rounded-xl text-[11px] font-medium text-white focus:outline-none focus:ring-1 focus:ring-pink-500 focus:border-pink-500 transition-all cursor-pointer"
          />
        </div>
      </div>

      <div className="mt-3 flex items-start gap-2 bg-white/5 border border-white/10 rounded-xl p-3 text-[11px] text-white/80 leading-relaxed">
        <Info className="w-4 h-4 text-pink-300 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-pink-200">Test Notification Engine:</span> Try advancing the time to watch reminders activate automatically. Tasks due in <span className="underline decoration-pink-400 font-semibold">3-4 days</span> trigger Text Messages, and tasks due in <span className="underline decoration-pink-400 font-semibold">1-2 days</span> trigger simulated Phone Calls!
        </div>
      </div>
    </div>
  );
}
