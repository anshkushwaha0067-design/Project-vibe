/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type TaskCategory = 'meeting' | 'assignment' | 'deadline' | 'event';
export type TaskPriority = 'high' | 'medium' | 'low';
export type TaskStatus = 'pending' | 'completed' | 'overdue';

export interface Task {
  id: string;
  title: string;
  description: string;
  category: TaskCategory;
  dueDate: string; // ISO date string YYYY-MM-DDTHH:mm
  priority: TaskPriority;
  status: TaskStatus;
  pointsReward: number;
  completedAt?: string;
  earnedPoints?: number;
  bonusPoints?: {
    earlyBird?: number;
    onTime?: number;
  };
}

export interface Friend {
  id: string;
  name: string;
  points: number;
  level: number;
  isUser: boolean;
  avatarColor: string;
  contactEmail?: string;
  isGoogleContact?: boolean;
}

export interface ReminderAlert {
  id: string;
  taskId: string;
  taskTitle: string;
  type: 'text' | 'call';
  message: string;
  timestamp: string; // Simulated current time when triggered
  status: 'active' | 'dismissed' | 'answered';
  daysRemaining: number;
}
