/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Calendar, Plus, Sparkles, AlertTriangle, BadgeAlert } from 'lucide-react';
import { TaskCategory, TaskPriority } from '../types';

interface TaskFormProps {
  onAddTask: (taskData: {
    title: string;
    description: string;
    category: TaskCategory;
    dueDate: string;
    priority: TaskPriority;
  }) => void;
}

export default function TaskForm({ onAddTask }: TaskFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TaskCategory>('assignment');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');

  // Calculate potential XP based on priority & category
  const calculateEstimatedPoints = () => {
    let base = 50;
    if (priority === 'high') base = 120;
    if (priority === 'medium') base = 80;
    if (priority === 'low') base = 40;

    // Category modifiers
    let mod = 0;
    if (category === 'deadline') mod = 30;
    if (category === 'meeting') mod = 10;
    if (category === 'assignment') mod = 20;

    return base + mod;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate) return;

    onAddTask({
      title: title.trim(),
      description: description.trim(),
      category,
      dueDate,
      priority,
    });

    // Reset fields
    setTitle('');
    setDescription('');
    setCategory('assignment');
    setDueDate('');
    setPriority('medium');
  };

  return (
    <div id="task-creator" className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-5 shadow-2xl text-white">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-2 bg-pink-500/10 rounded-lg text-pink-400">
          <Plus className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-white">Initiate New Quest</h2>
          <p className="text-xs text-white/60">Log events & set urgency parameters</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Title */}
        <div>
          <label className="block text-xs font-semibold text-white/70 mb-1">Quest Title *</label>
          <input
            id="input-task-title"
            type="text"
            required
            placeholder="e.g. Physics Lab Report, Math Study Group..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-black/25 border border-white/10 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-pink-500 focus:border-pink-500 transition-all text-white placeholder-white/30"
            maxLength={60}
          />
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-semibold text-white/70 mb-1">Description (Optional)</label>
          <textarea
            id="input-task-desc"
            placeholder="Key notes, links, zoom passwords..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="w-full px-3.5 py-2 bg-black/25 border border-white/10 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-pink-500 focus:border-pink-500 transition-all text-white placeholder-white/30 resize-none"
            maxLength={200}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Category Selector */}
          <div>
            <label className="block text-xs font-semibold text-white/70 mb-1">Quest Type</label>
            <select
              id="select-task-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as TaskCategory)}
              className="w-full px-3.5 py-2.5 bg-black/25 border border-white/10 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-pink-500 text-white cursor-pointer [&>option]:bg-[#1a1c2c] [&>option]:text-white"
            >
              <option value="assignment">📚 Assignment</option>
              <option value="meeting">🤝 Meeting / Sync</option>
              <option value="deadline">⏰ Hard Deadline</option>
              <option value="event">🌟 Activity / Event</option>
            </select>
          </div>

          {/* Due Date & Time */}
          <div>
            <label className="block text-xs font-semibold text-white/70 mb-1">Due Date & Time *</label>
            <div className="relative">
              <input
                id="input-task-due"
                type="datetime-local"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-black/25 border border-white/10 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-pink-500 text-white cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Urgency Priority Level Segmented Control */}
        <div>
          <label className="block text-xs font-semibold text-white/70 mb-1">
            Urgency / Danger Rating (Prioritization)
          </label>
          <div className="grid grid-cols-3 gap-2">
            <button
              id="btn-priority-low"
              type="button"
              onClick={() => setPriority('low')}
              className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex flex-col items-center gap-0.5 cursor-pointer ${
                priority === 'low'
                  ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300 font-extrabold shadow-sm'
                  : 'bg-black/20 border-white/10 text-white/60 hover:text-white'
              }`}
            >
              <span>Low</span>
              <span className="text-[10px] font-medium opacity-80">Casual Tier</span>
            </button>
            <button
              id="btn-priority-medium"
              type="button"
              onClick={() => setPriority('medium')}
              className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex flex-col items-center gap-0.5 cursor-pointer ${
                priority === 'medium'
                  ? 'bg-amber-500/20 border-amber-500/60 text-amber-300 font-extrabold shadow-sm'
                  : 'bg-black/20 border-white/10 text-white/60 hover:text-white'
              }`}
            >
              <span>Medium</span>
              <span className="text-[10px] font-medium opacity-80">Core Mission</span>
            </button>
            <button
              id="btn-priority-high"
              type="button"
              onClick={() => setPriority('high')}
              className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex flex-col items-center gap-0.5 cursor-pointer ${
                priority === 'high'
                  ? 'bg-rose-500/20 border-rose-500/60 text-rose-300 font-extrabold shadow-sm'
                  : 'bg-black/20 border-white/10 text-white/60 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-1">
                <BadgeAlert className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                Critical
              </span>
              <span className="text-[10px] font-medium opacity-80">Raid Boss</span>
            </button>
          </div>
        </div>

        {/* Quest Rewards Preview Footer */}
        <div className="p-3 bg-white/5 border border-white/10 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-pink-400 animate-pulse" />
            <div>
              <span className="text-xs font-bold text-white/90 block">Est. Completion Reward</span>
              <span className="text-[10px] text-white/60">Bonus multiplier will be applied for early completion!</span>
            </div>
          </div>
          <div className="text-right">
            <span className="text-lg font-black text-pink-300 font-mono">
              +{calculateEstimatedPoints()}
            </span>
            <span className="text-[10px] text-white/50 font-bold ml-0.5">XP</span>
          </div>
        </div>

        <button
          id="btn-submit-task"
          type="submit"
          disabled={!title.trim() || !dueDate}
          className={`w-full py-2.5 rounded-xl font-extrabold text-sm text-center transition-all cursor-pointer ${
            title.trim() && dueDate
              ? 'bg-gradient-to-r from-pink-500 to-violet-500 hover:opacity-90 text-white shadow-lg shadow-pink-500/10 active:scale-95'
              : 'bg-white/5 text-white/30 border border-white/5 cursor-not-allowed'
          }`}
        >
          Add to Quest Log
        </button>
      </form>
    </div>
  );
}
