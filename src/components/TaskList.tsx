/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  CheckSquare, Square, Clock, AlertCircle, Calendar, 
  MessageSquare, Phone, Check, Award, Flame, Hourglass,
  Eye, EyeOff, Search, X
} from 'lucide-react';
import { Task, TaskCategory, TaskPriority } from '../types';

interface TaskListProps {
  tasks: Task[];
  simulatedTime: Date;
  onCompleteTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
}

export default function TaskList({ tasks, simulatedTime, onCompleteTask, onDeleteTask }: TaskListProps) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TaskCategory>('all');
  const [hideCompleted, setHideCompleted] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Helpers to categorize and display
  const getCategoryIcon = (cat: TaskCategory) => {
    switch (cat) {
      case 'assignment': return '📚';
      case 'meeting': return '🤝';
      case 'deadline': return '⏰';
      case 'event': return '🌟';
    }
  };

  const getPriorityBadge = (prio: TaskPriority) => {
    switch (prio) {
      case 'high':
        return <span className="text-[10px] bg-rose-500/20 text-rose-300 font-bold border border-rose-500/30 px-2.5 py-0.5 rounded-full">High Urgency</span>;
      case 'medium':
        return <span className="text-[10px] bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30 px-2.5 py-0.5 rounded-full">Medium Priority</span>;
      case 'low':
        return <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30 px-2.5 py-0.5 rounded-full">Low Urgency</span>;
    }
  };

  // Process tasks to calculate remaining time relative to SIMULATED time
  const processedTasks = tasks.map(task => {
    const dueTime = new Date(task.dueDate).getTime();
    const simTime = simulatedTime.getTime();
    const diffTime = dueTime - simTime;
    const diffDays = diffTime / (1000 * 60 * 60 * 24);
    
    let isOverdue = diffDays < 0 && task.status === 'pending';
    
    return {
      ...task,
      diffDays,
      isOverdue,
    };
  });

  // Filter tasks
  const filteredTasks = processedTasks.filter(task => {
    // Basic status filter
    if (filter === 'pending' && task.status !== 'pending') return false;
    if (filter === 'completed' && task.status !== 'completed') return false;
    
    // Category filter
    if (categoryFilter !== 'all' && task.category !== categoryFilter) return false;

    // Search query filter
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      const matchesTitle = task.title.toLowerCase().includes(q);
      const matchesDesc = task.description?.toLowerCase().includes(q) || false;
      if (!matchesTitle && !matchesDesc) return false;
    }
    
    return true;
  });

  // Sort by urgency/priority (High -> Medium -> Low), then due date
  const sortedTasks = [...filteredTasks].sort((a, b) => {
    if (a.status === 'completed' && b.status !== 'completed') return 1;
    if (b.status === 'completed' && a.status !== 'completed') return -1;
    
    // Priority order
    const priorityWeight = { high: 3, medium: 2, low: 1 };
    const pDiff = priorityWeight[b.priority] - priorityWeight[a.priority];
    if (pDiff !== 0) return pDiff;

    return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
  });

  // Separate sorted tasks into active vs completed
  const activeQuests = sortedTasks.filter(task => task.status !== 'completed');
  const completedQuests = sortedTasks.filter(task => task.status === 'completed');

  // Render a visual timeline widget for a specific task
  const renderReminderTimeline = (diffDays: number, isOverdue: boolean, isCompleted: boolean) => {
    if (isCompleted) {
      return (
        <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium py-1 bg-emerald-500/5 rounded-lg px-2 border border-emerald-500/10">
          <Check className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>Task Completed Successfully! Points Claimed</span>
        </div>
      );
    }

    if (isOverdue) {
      return (
        <div className="flex items-center gap-1.5 text-xs text-rose-400 font-semibold py-1 bg-rose-500/5 rounded-lg px-2 border border-rose-500/10">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>Overdue! Reminders ended. Complete now to salvage reduced points.</span>
        </div>
      );
    }

    // Calculate segments for the 4-day window
    // 4 days = 96 hours
    const daysLeft = Math.max(0, diffDays);
    
    let alertStateText = "Safe Zone";
    let alertStateColor = "text-white/40";
    
    if (daysLeft <= 1) {
      alertStateText = "Critical Zone - Calling Active!";
      alertStateColor = "text-pink-400 font-bold animate-pulse";
    } else if (daysLeft <= 2) {
      alertStateText = "Call Alert Zone Active";
      alertStateColor = "text-pink-300 font-bold";
    } else if (daysLeft <= 3) {
      alertStateText = "SMS Warning Active";
      alertStateColor = "text-amber-300 font-semibold";
    } else if (daysLeft <= 4) {
      alertStateText = "SMS Alert Initiated";
      alertStateColor = "text-pink-400/80 font-medium";
    }

    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-white/50 flex items-center gap-1">
            <Hourglass className="w-3 h-3 text-pink-300 shrink-0" />
            Time Status:
          </span>
          <span className={`font-bold ${alertStateColor}`}>{alertStateText}</span>
        </div>

        {/* The Progressive Visual Timeline Bar */}
        <div className="relative h-2.5 bg-black/35 rounded-full overflow-hidden flex border border-white/10">
          {/* Day 4 segment */}
          <div 
            className={`h-full border-r border-black/30 transition-all duration-300 ${
              daysLeft <= 4 ? 'bg-pink-500/80' : 'bg-white/5'
            }`}
            style={{ width: '25%' }}
            title="Day 4: SMS Alert 1"
          />
          {/* Day 3 segment */}
          <div 
            className={`h-full border-r border-black/30 transition-all duration-300 ${
              daysLeft <= 3 ? 'bg-amber-500/85' : 'bg-white/5'
            }`}
            style={{ width: '25%' }}
            title="Day 3: SMS Alert 2"
          />
          {/* Day 2 segment */}
          <div 
            className={`h-full border-r border-black/30 transition-all duration-300 ${
              daysLeft <= 2 ? 'bg-pink-400/90 animate-pulse' : 'bg-white/5'
            }`}
            style={{ width: '25%' }}
            title="Day 2: Calling Alert 1"
          />
          {/* Day 1 segment */}
          <div 
            className={`h-full transition-all duration-300 ${
              daysLeft <= 1 ? 'bg-rose-500 animate-pulse' : 'bg-white/5'
            }`}
            style={{ width: '25%' }}
            title="Day 1 & Due Day: Critical Call Reminder"
          />
        </div>

        {/* Indicators labels underneath */}
        <div className="grid grid-cols-4 text-[9px] text-white/40 font-semibold px-0.5">
          <div className="text-left flex items-center gap-0.5">
            <MessageSquare className="w-2.5 h-2.5 text-pink-400" />
            <span>SMS Day 4</span>
          </div>
          <div className="text-left flex items-center gap-0.5 pl-1">
            <MessageSquare className="w-2.5 h-2.5 text-amber-400" />
            <span>SMS Day 3</span>
          </div>
          <div className="text-left flex items-center gap-0.5 pl-2">
            <Phone className="w-2.5 h-2.5 text-pink-300" />
            <span>Call Day 2</span>
          </div>
          <div className="text-right flex items-center justify-end gap-0.5">
            <Phone className="w-2.5 h-2.5 text-rose-400 animate-pulse" />
            <span>Call Day 1</span>
          </div>
        </div>
      </div>
    );
  };

  const getDueDateLabel = (dueDateStr: string, diffDays: number) => {
    const d = new Date(dueDateStr);
    const dateFormatted = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    const timeFormatted = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    if (diffDays < 0) {
      const overdueHours = Math.abs(Math.floor(diffDays * 24));
      return (
        <span className="text-xs text-rose-400 font-bold flex items-center gap-1 bg-rose-950/20 px-2 py-0.5 border border-rose-500/25 rounded-md">
          Overdue by {overdueHours >= 24 ? `${Math.floor(overdueHours/24)}d` : `${overdueHours}h`}
        </span>
      );
    }

    if (diffDays <= 1) {
      const hoursLeft = Math.floor(diffDays * 24);
      return (
        <span className="text-xs text-rose-300 font-bold flex items-center gap-1 bg-pink-500/20 px-2 py-0.5 border border-pink-500/30 rounded-md animate-pulse">
          Due in {hoursLeft} hours ({timeFormatted})
        </span>
      );
    }

    return (
      <span className="text-xs text-white/60 font-medium">
        Due {dateFormatted} at {timeFormatted} ({Math.ceil(diffDays)}d left)
      </span>
    );
  };

  const renderTaskCard = (task: any, tIndex: number) => {
    const isCompleted = task.status === 'completed';
    
    // Calculate points multiplier based on completion speed
    let pointsText = `+${task.pointsReward}`;
    if (isCompleted) {
      pointsText = `+${task.earnedPoints || task.pointsReward}`;
    } else if (task.diffDays >= 4) {
      // Early Bird Potential
      pointsText = `+${task.pointsReward} +50 Bonus`;
    }

    return (
      <div
        id={`task-card-${task.id}`}
        key={`${task.id}-${tIndex}`}
        className={`p-4 border rounded-2xl transition-all duration-300 ${
          isCompleted
            ? 'bg-black/30 border-white/5 opacity-60'
            : task.isOverdue
            ? 'bg-rose-500/10 border-rose-500/20 hover:border-rose-500/40'
            : 'bg-white/10 border-white/15 hover:border-white/25 hover:shadow-lg shadow-md'
        }`}
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-start gap-3">
            {/* Checkbox Button */}
            <button
              id={`btn-complete-${task.id}`}
              onClick={() => !isCompleted && onCompleteTask(task.id)}
              disabled={isCompleted}
              className="mt-0.5 p-1 hover:bg-white/10 rounded-lg text-white/50 hover:text-pink-300 transition cursor-pointer shrink-0 disabled:pointer-events-none"
            >
              {isCompleted ? (
                <CheckSquare className="w-6 h-6 text-emerald-400" />
              ) : (
                <Square className="w-6 h-6 hover:border-pink-300 rounded transition" />
              )}
            </button>

            <div>
              {/* Category Tag & Title */}
              <div className="flex items-center flex-wrap gap-2 mb-1">
                <span className="text-xs bg-white/10 border border-white/10 px-2 py-0.5 rounded-md text-white/90">
                  {getCategoryIcon(task.category)} {task.category.toUpperCase()}
                </span>
                {getPriorityBadge(task.priority)}
                {task.diffDays >= 4 && !isCompleted && (
                  <span className="text-[10px] bg-pink-500/20 text-pink-300 font-bold border border-pink-500/30 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                    <Flame className="w-3 h-3 text-pink-400 animate-pulse shrink-0" />
                    Early Bonus Pot.
                  </span>
                )}
              </div>

              <h3 className={`text-base font-bold ${isCompleted ? 'line-through text-white/40' : 'text-white'}`}>
                {task.title}
              </h3>

              {task.description && (
                <p className={`text-xs mt-1 leading-relaxed ${isCompleted ? 'text-white/40' : 'text-white/70'}`}>
                  {task.description}
                </p>
              )}
            </div>
          </div>

          {/* Points rewards visual */}
          <div className="text-right shrink-0">
            <div className={`text-base font-black font-mono flex items-center gap-0.5 justify-end ${isCompleted ? 'text-emerald-400' : 'text-pink-300 font-bold'}`}>
              {pointsText}
            </div>
            <span className="text-[10px] text-white/40 font-bold">XP REWARD</span>
          </div>
        </div>

        {/* Due Date Countdown Indicator */}
        <div className="flex items-center gap-2 border-t border-white/10 pt-3 mt-3 flex-wrap justify-between gap-y-2">
          <div className="flex items-center gap-1.5 text-white/50 text-xs font-medium">
            <Clock className="w-4 h-4 text-pink-300" />
            {getDueDateLabel(task.dueDate, task.diffDays)}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              id={`btn-delete-${task.id}`}
              onClick={() => onDeleteTask(task.id)}
              className="text-[10px] font-bold text-white/50 hover:text-rose-300 transition px-2 py-1 bg-white/10 hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/30 rounded-lg cursor-pointer"
            >
              Delete Task
            </button>
          </div>
        </div>

        {/* Progressive Warning/Alert System Timeline Widget */}
        <div className="mt-3.5 border-t border-white/10 pt-3">
          {renderReminderTimeline(task.diffDays, task.isOverdue, isCompleted)}
        </div>
      </div>
    );
  };

  return (
    <div id="quest-board" className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-5 shadow-2xl text-white">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-5">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-1.5">
            <Calendar className="w-5 h-5 text-pink-300" />
            My Active Tasks
          </h2>
          <p className="text-xs text-white/60">Complete tasks early to earn maximum bonuses</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          {/* State filters */}
          <div className="flex bg-black/35 p-1 rounded-xl border border-white/10">
            <button
              id="filter-all"
              onClick={() => setFilter('all')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                filter === 'all' ? 'bg-gradient-to-r from-pink-500 to-violet-500 text-white shadow-lg font-bold' : 'text-white/60 hover:text-white'
              }`}
            >
              All
            </button>
            <button
              id="filter-pending"
              onClick={() => setFilter('pending')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                filter === 'pending' ? 'bg-gradient-to-r from-pink-500 to-violet-500 text-white shadow-lg font-bold' : 'text-white/60 hover:text-white'
              }`}
            >
              Active
            </button>
            <button
              id="filter-completed"
              onClick={() => {
                setFilter('completed');
                setHideCompleted(false);
              }}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                filter === 'completed' ? 'bg-gradient-to-r from-pink-500 to-violet-500 text-white shadow-lg font-bold' : 'text-white/60 hover:text-white'
              }`}
            >
              Completed
            </button>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative mb-4">
        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
          <Search className="h-4 w-4 text-white/40" />
        </div>
        <input
          id="task-search-input"
          type="text"
          placeholder="Search all tasks by title or description..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="block w-full pl-10 pr-9 py-2 bg-black/35 border border-white/10 hover:border-white/20 focus:border-pink-500/50 rounded-xl text-sm placeholder-white/30 text-white focus:outline-none focus:ring-1 focus:ring-pink-500/30 transition-all font-medium"
        />
        {searchQuery && (
          <button
            id="clear-task-search-btn"
            onClick={() => setSearchQuery('')}
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-white/40 hover:text-white/80 transition cursor-pointer"
            title="Clear Search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Categories Horizontal Scroller */}
      <div className="flex gap-1.5 overflow-x-auto pb-3 mb-4 scrollbar-thin border-b border-white/10">
        <button
          id="cat-filter-all"
          onClick={() => setCategoryFilter('all')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-xl border shrink-0 transition-all cursor-pointer ${
            categoryFilter === 'all'
              ? 'bg-white/15 border-white/25 text-white'
              : 'bg-transparent border-transparent text-white/50 hover:text-white'
          }`}
        >
          🌐 All Tasks
        </button>
        <button
          id="cat-filter-assignment"
          onClick={() => setCategoryFilter('assignment')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-xl border shrink-0 transition-all cursor-pointer ${
            categoryFilter === 'assignment'
              ? 'bg-white/15 border-white/25 text-white'
              : 'bg-transparent border-transparent text-white/50 hover:text-white'
          }`}
        >
          📚 Assignments
        </button>
        <button
          id="cat-filter-meeting"
          onClick={() => setCategoryFilter('meeting')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-xl border shrink-0 transition-all cursor-pointer ${
            categoryFilter === 'meeting'
              ? 'bg-white/15 border-white/25 text-white'
              : 'bg-transparent border-transparent text-white/50 hover:text-white'
          }`}
        >
          🤝 Meetings
        </button>
        <button
          id="cat-filter-deadline"
          onClick={() => setCategoryFilter('deadline')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-xl border shrink-0 transition-all cursor-pointer ${
            categoryFilter === 'deadline'
              ? 'bg-white/15 border-white/25 text-white'
              : 'bg-transparent border-transparent text-white/50 hover:text-white'
          }`}
        >
          ⏰ Hard Deadlines
        </button>
        <button
          id="cat-filter-event"
          onClick={() => setCategoryFilter('event')}
          className={`px-3 py-1.5 text-xs font-semibold rounded-xl border shrink-0 transition-all cursor-pointer ${
            categoryFilter === 'event'
              ? 'bg-white/15 border-white/25 text-white'
              : 'bg-transparent border-transparent text-white/50 hover:text-white'
          }`}
        >
          🌟 Events
        </button>
      </div>

      {/* Task Rows */}
      {activeQuests.length === 0 && completedQuests.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-white/10 rounded-2xl">
          <Award className="w-10 h-10 text-white/20 mx-auto mb-2.5" />
          <h3 className="text-sm font-bold text-white/50">
            {searchQuery.trim() !== '' ? 'No matching tasks found' : 'No active tasks found'}
          </h3>
          <p className="text-xs text-white/30 mt-0.5">
            {searchQuery.trim() !== '' 
              ? `Try adjusting your search for "${searchQuery}" or clear the query.` 
              : 'Create an event using the form above to start!'}
          </p>
          {searchQuery.trim() !== '' && (
            <button
              id="clear-search-empty-state-btn"
              onClick={() => setSearchQuery('')}
              className="mt-3 px-3 py-1.5 text-xs font-bold bg-pink-500/20 text-pink-300 border border-pink-500/30 hover:bg-pink-500/30 rounded-xl transition cursor-pointer"
            >
              Clear Search
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Active Quests List */}
          {activeQuests.length > 0 && (
            <div className="space-y-3 font-semibold">
              {activeQuests.map((task, tIndex) => renderTaskCard(task, tIndex))}
            </div>
          )}

          {/* Completed Tasks section exactly where completed tasks start */}
          {completedQuests.length > 0 && (
            <div className="space-y-3">
              <div className="pt-5 border-t border-white/10 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                  <h3 className="text-xs font-bold text-white/50 uppercase tracking-wider">
                    Completed Tasks ({completedQuests.length})
                  </h3>
                </div>

                <button
                  id="btn-hide-completed-starting"
                  onClick={() => setHideCompleted(!hideCompleted)}
                  className={`flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold rounded-xl border transition-all cursor-pointer ${
                    hideCompleted 
                      ? 'bg-rose-500/20 border-rose-500/30 text-rose-300 hover:bg-rose-500/30 shadow-md' 
                      : 'bg-white/5 border-white/10 text-white/70 hover:text-white hover:border-white/20'
                  }`}
                  title={hideCompleted ? "Show Completed Quests" : "Hide Completed Quests"}
                >
                  {hideCompleted ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                      <span>Show Completed</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5 text-pink-300 shrink-0" />
                      <span>Hide Completed</span>
                    </>
                  )}
                </button>
              </div>

              {!hideCompleted && (
                <div className="space-y-3 font-semibold">
                  {completedQuests.map((task, tIndex) => renderTaskCard(task, tIndex + activeQuests.length))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
