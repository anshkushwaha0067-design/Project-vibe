/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Task, Friend } from '../types';

export function getInitialTasks(baseDate: Date = new Date()): Task[] {
  // Helper to get ISO date string offset by days and hours
  const getOffsetDateString = (daysOffset: number, hoursOffset: number = 10) => {
    const d = new Date(baseDate);
    d.setDate(d.getDate() + daysOffset);
    d.setHours(hoursOffset, 0, 0, 0);
    
    // Format to YYYY-MM-DDTHH:mm for datetime-local input compatibility
    const pad = (n: number) => n.toString().padStart(2, '0');
    const yyyy = d.getFullYear();
    const mm = pad(d.getMonth() + 1);
    const dd = pad(d.getDate());
    const hh = pad(d.getHours());
    const min = pad(d.getMinutes());
    return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
  };

  return [
    {
      id: 'task-1',
      title: 'Physics Lab Report',
      description: 'Complete the thermodynamics lab calculations and write the discussion section.',
      category: 'assignment',
      dueDate: getOffsetDateString(3, 14), // In 3 days (Triggers SMS warning zone!)
      priority: 'high',
      status: 'pending',
      pointsReward: 120,
    },
    {
      id: 'task-2',
      title: 'Chemistry Group Project',
      description: 'Coordinate slides with Elena and Marcus. Final rehearsal on Google Meet.',
      category: 'meeting',
      dueDate: getOffsetDateString(1, 9), // In 1 day (Triggers Call warning zone!)
      priority: 'medium',
      status: 'pending',
      pointsReward: 80,
    },
    {
      id: 'task-3',
      title: 'Algorithms Midterm Exam',
      description: 'Study Dynamic Programming, Graph traversals, and Greedy heuristics.',
      category: 'deadline',
      dueDate: getOffsetDateString(5, 9), // In 5 days (Reminders start tomorrow!)
      priority: 'high',
      status: 'pending',
      pointsReward: 150,
    },
    {
      id: 'task-4',
      title: 'Weekly Standup Meeting',
      description: 'Sync with the student research club on project milestone updates.',
      category: 'meeting',
      dueDate: getOffsetDateString(-1, 15), // Yesterday (Overdue, can complete for reduced points)
      priority: 'low',
      status: 'pending',
      pointsReward: 40,
    },
    {
      id: 'task-5',
      title: 'Submit College Scholarship Form',
      description: 'Upload transcript and two reference letters to the online portal.',
      category: 'deadline',
      dueDate: getOffsetDateString(10, 23), // In 10 days
      priority: 'high',
      status: 'pending',
      pointsReward: 180,
    }
  ];
}

export function getInitialFriends(): Friend[] {
  return [
    {
      id: 'friend-1',
      name: 'Sarah Connor',
      points: 2450,
      level: 5,
      isUser: false,
      avatarColor: 'bg-indigo-500',
    },
    {
      id: 'friend-2',
      name: 'Elena Fisher',
      points: 1800,
      level: 4,
      isUser: false,
      avatarColor: 'bg-rose-500',
    },
    {
      id: 'friend-3',
      name: 'Marcus Aurelius',
      points: 1200,
      level: 3,
      isUser: false,
      avatarColor: 'bg-amber-500',
    },
    {
      id: 'friend-4',
      name: 'Alex Mercer',
      points: 850,
      level: 2,
      isUser: false,
      avatarColor: 'bg-emerald-500',
    },
    {
      id: 'user-id',
      name: 'You',
      points: 420,
      level: 1,
      isUser: true,
      avatarColor: 'bg-violet-600 border-2 border-white shadow-md ring-2 ring-violet-400',
    },
  ];
}

export interface Badge {
  id: string;
  title: string;
  description: string;
  iconName: string;
  requiredPoints: number;
  unlocked: boolean;
  colorClass: string;
}

export const INITIAL_BADGES: Omit<Badge, 'unlocked'>[] = [
  {
    id: 'badge-novice',
    title: 'Getting Started',
    description: 'Create and complete your very first task to begin.',
    iconName: 'Compass',
    requiredPoints: 50,
    colorClass: 'from-amber-400 to-yellow-600',
  },
  {
    id: 'badge-early',
    title: 'Early Finisher',
    description: 'Complete a task 4 or more days before it is due.',
    iconName: 'Zap',
    requiredPoints: 300,
    colorClass: 'from-blue-400 to-indigo-600',
  },
  {
    id: 'badge-high-priority',
    title: 'High Priority Star',
    description: 'Complete 3 high-priority tasks.',
    iconName: 'ShieldAlert',
    requiredPoints: 600,
    colorClass: 'from-red-400 to-rose-600',
  },
  {
    id: 'badge-leaderboard-climb',
    title: 'Leaderboard Climber',
    description: 'Climb up to the top spots on the leaderboard.',
    iconName: 'Award',
    requiredPoints: 1000,
    colorClass: 'from-emerald-400 to-teal-600',
  },
  {
    id: 'badge-legend',
    title: 'Master Planner',
    description: 'Reach a total of 2000 points.',
    iconName: 'Crown',
    requiredPoints: 2000,
    colorClass: 'from-purple-500 to-fuchsia-700',
  }
];
