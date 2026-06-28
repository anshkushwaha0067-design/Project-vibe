/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Trophy, Sparkles, Smartphone, Volume2, VolumeX, ListTodo, 
  HelpCircle, Info, Zap, Calendar, Heart, Shield, Crown, Hourglass 
} from 'lucide-react';

import { Task, Friend, ReminderAlert, TaskCategory, TaskPriority } from './types';
import { getInitialTasks, getInitialFriends, INITIAL_BADGES, Badge } from './data/initialData';
import { playXpGainSound, playLevelUpSound, playSmsNotificationSound, playTaskCompletedSound } from './utils/audio';

// Sub-components
import TimeMachine from './components/TimeMachine';
import Leaderboard from './components/Leaderboard';
import TaskForm from './components/TaskForm';
import TaskList from './components/TaskList';
import AlertSimulator from './components/AlertSimulator';
import TrophyRoom from './components/TrophyRoom';
import GoogleIntegrationHub from './components/GoogleIntegrationHub';
import GuildMerchantShop from './components/GuildMerchantShop';

export default function App() {
  // ----------------------------------------------------
  // 1. STATE INITIALIZATION & LOCAL STORAGE
  // ----------------------------------------------------
  const [tasks, setTasks] = useState<Task[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [alerts, setAlerts] = useState<ReminderAlert[]>([]);
  const [simulatedTime, setSimulatedTime] = useState<Date>(new Date());
  const [competitionActive, setCompetitionActive] = useState(true);
  const [activeCall, setActiveCall] = useState<ReminderAlert | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [unlockedBadges, setUnlockedBadges] = useState<string[]>([]);
  const [showWelcomeMsg, setShowWelcomeMsg] = useState(true);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [googleDemoMode, setGoogleDemoMode] = useState(false);
  const [isPremium, setIsPremium] = useState<boolean>(() => {
    return localStorage.getItem('reminder_quest_premium') === 'true';
  });
  const [hasCustomFrame, setHasCustomFrame] = useState<boolean>(() => {
    return localStorage.getItem('reminder_quest_custom_frame') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('reminder_quest_premium', String(isPremium));
  }, [isPremium]);

  useEffect(() => {
    localStorage.setItem('reminder_quest_custom_frame', String(hasCustomFrame));
  }, [hasCustomFrame]);

  // Keep ref to previous simulated time to track competition ticks
  const prevTimeRef = useRef<Date>(new Date());

  // First time loading from LocalStorage
  useEffect(() => {
    // We synchronize the base simulated time with current system time
    const baseNow = new Date();
    setSimulatedTime(baseNow);
    prevTimeRef.current = baseNow;

    const storedTasks = localStorage.getItem('reminder_quest_tasks');
    const storedFriends = localStorage.getItem('reminder_quest_friends');
    const storedAlerts = localStorage.getItem('reminder_quest_alerts');
    const storedBadges = localStorage.getItem('reminder_quest_badges');

    if (storedTasks) {
      try {
        const parsed: Task[] = JSON.parse(storedTasks);
        const seenIds = new Set<string>();
        const sanitized: Task[] = [];
        parsed.forEach((task, idx) => {
          let uniqueId = task.id;
          if (!uniqueId || seenIds.has(uniqueId)) {
            uniqueId = `task-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 9)}`;
          }
          seenIds.add(uniqueId);
          sanitized.push({
            ...task,
            id: uniqueId
          });
        });
        setTasks(sanitized);
      } catch (e) {
        setTasks(getInitialTasks(baseNow));
      }
    } else {
      setTasks(getInitialTasks(baseNow));
    }

    if (storedFriends) {
      try {
        const parsed: Friend[] = JSON.parse(storedFriends);
        const seenIds = new Set<string>();
        const sanitized: Friend[] = [];
        parsed.forEach((friend, idx) => {
          let uniqueId = friend.id;
          if (!uniqueId || seenIds.has(uniqueId)) {
            uniqueId = `friend-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 9)}`;
          }
          seenIds.add(uniqueId);
          sanitized.push({
            ...friend,
            id: uniqueId
          });
        });

        // Safety guarantee: Ensure there is always exactly one User record
        if (!sanitized.some(f => f.isUser)) {
          sanitized.push({
            id: 'user-id',
            name: 'You',
            points: 420,
            level: 1,
            isUser: true,
            avatarColor: 'bg-violet-600 border-2 border-white shadow-md ring-2 ring-violet-400',
          });
        }

        setFriends(sanitized);
      } catch (e) {
        setFriends(getInitialFriends());
      }
    } else {
      setFriends(getInitialFriends());
    }

    if (storedAlerts) {
      try {
        const parsed: ReminderAlert[] = JSON.parse(storedAlerts);
        const seenIds = new Set<string>();
        const sanitized: ReminderAlert[] = [];
        parsed.forEach((alert, idx) => {
          let uniqueId = alert.id;
          if (!uniqueId || seenIds.has(uniqueId)) {
            uniqueId = `alert-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 9)}`;
          }
          seenIds.add(uniqueId);
          sanitized.push({
            ...alert,
            id: uniqueId
          });
        });
        setAlerts(sanitized);
      } catch (e) {
        setAlerts([]);
      }
    } else {
      setAlerts([]);
    }

    if (storedBadges) {
      setUnlockedBadges(JSON.parse(storedBadges));
    } else {
      setUnlockedBadges(['badge-novice']); // Starter badge
    }
  }, []);

  // Save states to LocalStorage on modifications
  useEffect(() => {
    if (tasks.length > 0) {
      localStorage.setItem('reminder_quest_tasks', JSON.stringify(tasks));
    }
  }, [tasks]);

  useEffect(() => {
    if (friends.length > 0) {
      localStorage.setItem('reminder_quest_friends', JSON.stringify(friends));
    }
  }, [friends]);

  useEffect(() => {
    localStorage.setItem('reminder_quest_alerts', JSON.stringify(alerts));
  }, [alerts]);

  useEffect(() => {
    if (unlockedBadges.length > 0) {
      localStorage.setItem('reminder_quest_badges', JSON.stringify(unlockedBadges));
    }
  }, [unlockedBadges]);


  // ----------------------------------------------------
  // 2. XP & LEVEL MANAGEMENT HELPERS
  // ----------------------------------------------------
  const getUserScore = () => {
    const user = friends.find(f => f.isUser);
    return user ? user.points : 420; // Default if not found
  };

  const addPointsToUser = (points: number) => {
    setFriends(prevFriends => {
      const user = prevFriends.find(f => f.isUser);
      if (!user) return prevFriends;

      const currentPoints = user.points;
      const currentLevel = user.level;
      const newPoints = currentPoints + points;
      const newLevel = Math.floor(newPoints / 500) + 1;

      if (newLevel > currentLevel) {
        // Level UP! Trigger sound
        if (soundEnabled) {
          setTimeout(() => playLevelUpSound(), 500);
        }

        // Log a text notification of Level up
        const levelAlert: ReminderAlert = {
          id: `lvlup-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          taskId: 'system',
          taskTitle: 'System Level Up',
          type: 'text',
          message: `🌟 LEVEL UP! You have reached Level ${newLevel}! Keep completing tasks!`,
          timestamp: simulatedTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          status: 'dismissed',
          daysRemaining: 0
        };
        setTimeout(() => {
          setAlerts(prev => [...prev, levelAlert]);
        }, 0);
      }

      return prevFriends.map(friend => {
        if (friend.isUser) {
          return {
            ...friend,
            points: newPoints,
            level: newLevel
          };
        }
        return friend;
      });
    });

    if (soundEnabled) {
      playXpGainSound();
    }
  };


  // ----------------------------------------------------
  // 3. REMINDER NOTIFICATION CHECKER ENGINE
  // ----------------------------------------------------
  const checkAndTriggerReminders = (currentTime: Date, previousTime: Date) => {
    const timeTickIntervalMs = currentTime.getTime() - previousTime.getTime();
    if (timeTickIntervalMs <= 0) return;

    // Check if competition mode is active - friends complete quests
    if (competitionActive) {
      const hoursAdvanced = timeTickIntervalMs / (1000 * 60 * 60);
      if (hoursAdvanced >= 1) {
        // Randomly award friends points relative to advanced time
        setFriends(prev => {
          return prev.map(f => {
            if (!f.isUser) {
              const chance = Math.random();
              // Friend completes a quest
              if (chance < 0.25 * (hoursAdvanced / 24)) {
                const addedXp = Math.floor(Math.random() * 40 + 40);
                const newPoints = f.points + addedXp;
                const newLvl = Math.floor(newPoints / 500) + 1;
                return { ...f, points: newPoints, level: newLvl };
              }
            }
            return f;
          });
        });
      }
    }

    const nextAlerts: ReminderAlert[] = [];
    let ringingCall: ReminderAlert | null = null;

    tasks.forEach(task => {
      if (task.status !== 'pending') return;

      const dueTime = new Date(task.dueDate).getTime();
      const diffMs = dueTime - currentTime.getTime();
      const diffDays = diffMs / (1000 * 60 * 60 * 24);

      // We only care about events within 4 days or overdue
      if (diffDays > 4.0) return;

      // SMS Alerts (Day -4 and Day -3 relative to event)
      // SMS 4 Days left
      if (diffDays <= 4.0 && diffDays > 3.0) {
        const hasAlert = alerts.some(a => a.taskId === task.id && a.type === 'text' && a.daysRemaining === 4);
        if (!hasAlert) {
          const alertObj: ReminderAlert = {
            id: `sms4-${task.id}`,
            taskId: task.id,
            taskTitle: task.title,
            type: 'text',
            message: `💬 [777-TASK-ALERT] Hey! Your high-priority ${task.category} "${task.title}" is due in 4 days. Complete it early to claim +50 points Early Bird bonus!`,
            timestamp: currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            status: 'active',
            daysRemaining: 4
          };
          nextAlerts.push(alertObj);
          if (soundEnabled) playSmsNotificationSound();
        }
      }

      // SMS 3 Days left
      if (diffDays <= 3.0 && diffDays > 2.0) {
        const hasAlert = alerts.some(a => a.taskId === task.id && a.type === 'text' && a.daysRemaining === 3);
        if (!hasAlert) {
          const alertObj: ReminderAlert = {
            id: `sms3-${task.id}`,
            taskId: task.id,
            taskTitle: task.title,
            type: 'text',
            message: `💬 [777-TASK-ALERT] Urgent Reminder: "${task.title}" is due in 3 days. Level up by checking this off on your dashboard!`,
            timestamp: currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            status: 'active',
            daysRemaining: 3
          };
          nextAlerts.push(alertObj);
          if (soundEnabled) playSmsNotificationSound();
        }
      }

      // Phone Call Alerts (Day -2, Day -1, and Day of event)
      // Call 2 Days left
      if (diffDays <= 2.0 && diffDays > 1.0) {
        const hasAlert = alerts.some(a => a.taskId === task.id && a.type === 'call' && a.daysRemaining === 2);
        if (!hasAlert) {
          const alertObj: ReminderAlert = {
            id: `call2-${task.id}`,
            taskId: task.id,
            taskTitle: task.title,
            type: 'call',
            message: `📞 Incoming Phone Call: Automated reminder for ${task.category} "${task.title}" (Due in 2 days).`,
            timestamp: currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            status: 'active',
            daysRemaining: 2
          };
          nextAlerts.push(alertObj);
          ringingCall = alertObj;
        }
      }

      // Call 1 Day left (Critical reminder call)
      if (diffDays <= 1.0 && diffDays > 0.0) {
        const hasAlert = alerts.some(a => a.taskId === task.id && a.type === 'call' && a.daysRemaining === 1);
        if (!hasAlert) {
          const alertObj: ReminderAlert = {
            id: `call1-${task.id}`,
            taskId: task.id,
            taskTitle: task.title,
            type: 'call',
            message: `🚨 Critical Phone Call: "${task.title}" is due tomorrow! Complete this task immediately.`,
            timestamp: currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            status: 'active',
            daysRemaining: 1
          };
          nextAlerts.push(alertObj);
          ringingCall = alertObj;
        }
      }

      // Overdue Call (Due today / Overdue trigger)
      if (diffDays <= 0.0) {
        const hasAlert = alerts.some(a => a.taskId === task.id && a.type === 'call' && a.daysRemaining === 0);
        if (!hasAlert) {
          const alertObj: ReminderAlert = {
            id: `call0-${task.id}`,
            taskId: task.id,
            taskTitle: task.title,
            type: 'call',
            message: `💀 Final Warning Call: Task "${task.title}" is overdue! Perform emergency recovery now for partial points.`,
            timestamp: currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            status: 'active',
            daysRemaining: 0
          };
          nextAlerts.push(alertObj);
          ringingCall = alertObj;
        }
      }
    });

    if (nextAlerts.length > 0) {
      setAlerts(prev => [...prev, ...nextAlerts]);
    }
  };

  // ----------------------------------------------------
  // 3.5 CALL QUEUE MANAGER (SYSTEMATIC CALLING SEQUENCE)
  // ----------------------------------------------------
  // Handles placing incoming reminder phone calls in a strict, systematic sequence.
  // The pending call for the task with the least remaining time (most urgent deadline) 
  // is placed first, followed by the next most urgent task, and so forth.
  useEffect(() => {
    // If there is currently an active call on the screen, let it finish.
    if (activeCall) {
      // If the current active call has been dismissed/deleted in the background, clean it up.
      const currentAlert = alerts.find(a => a.id === activeCall.id);
      if (!currentAlert || currentAlert.status === 'dismissed') {
        setActiveCall(null);
      }
      return;
    }

    // Filter alerts to find all calls that are 'active' (not yet answered or dismissed)
    const activeCalls = alerts.filter(a => a.type === 'call' && a.status === 'active');
    
    if (activeCalls.length > 0) {
      // Sort them systematically: task with LESS remaining time gets called FIRST
      const sortedCalls = [...activeCalls].sort((a, b) => {
        const taskA = tasks.find(t => t.id === a.taskId);
        const taskB = tasks.find(t => t.id === b.taskId);

        const dueTimeA = taskA ? new Date(taskA.dueDate).getTime() : 0;
        const dueTimeB = taskB ? new Date(taskB.dueDate).getTime() : 0;

        // If we can find the tasks, compare the absolute deadline millisecond timestamps
        if (dueTimeA && dueTimeB) {
          return dueTimeA - dueTimeB; // earliest due date (closest to now or most overdue) first
        }
        
        // Fallback to daysRemaining category if task lookup is missing
        return a.daysRemaining - b.daysRemaining;
      });

      // Automatically place the first (most urgent) systematic call in the active queue
      setActiveCall(sortedCalls[0]);
    }
  }, [alerts, tasks, activeCall]);

  // Hook checking whenever simulatedTime changes
  useEffect(() => {
    checkAndTriggerReminders(simulatedTime, prevTimeRef.current);
    prevTimeRef.current = simulatedTime;

    // Dynamically unlock badges based on score
    const userPoints = getUserScore();
    const badgesToUnlock: string[] = [];

    INITIAL_BADGES.forEach(badge => {
      if (userPoints >= badge.requiredPoints && !unlockedBadges.includes(badge.id)) {
        badgesToUnlock.push(badge.id);
      }
    });

    if (badgesToUnlock.length > 0) {
      setUnlockedBadges(prev => [...prev, ...badgesToUnlock]);
    }
  }, [simulatedTime]);


  // ----------------------------------------------------
  // 4. ACTION HANDLERS
  // ----------------------------------------------------
  const handleTimeChange = (newTime: Date) => {
    setSimulatedTime(newTime);
  };

  const handleAddTask = (taskData: {
    title: string;
    description: string;
    category: TaskCategory;
    dueDate: string;
    priority: TaskPriority;
  }) => {
    // Determine priority rewards
    let baseXp = 80;
    if (taskData.priority === 'high') baseXp = 120;
    if (taskData.priority === 'medium') baseXp = 80;
    if (taskData.priority === 'low') baseXp = 40;

    // Add category multipliers
    let modifier = 0;
    if (taskData.category === 'deadline') modifier = 30;
    if (taskData.category === 'assignment') modifier = 20;
    if (taskData.category === 'meeting') modifier = 10;

    const finalPointsReward = baseXp + modifier;

    const newTask: Task = {
      id: `task-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      title: taskData.title,
      description: taskData.description,
      category: taskData.category,
      dueDate: taskData.dueDate,
      priority: taskData.priority,
      status: 'pending',
      pointsReward: finalPointsReward,
    };

    setTasks(prev => [newTask, ...prev]);

    // Play quick notification audio
    if (soundEnabled) {
      playXpGainSound();
    }
  };

  const handleCompleteTask = (id: string) => {
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    // If there's an active call for this completed task, hang it up cleanly
    if (activeCall && activeCall.taskId === id) {
      setActiveCall(null);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }

    const dueTime = new Date(task.dueDate).getTime();
    const simTime = simulatedTime.getTime();
    const diffDays = (dueTime - simTime) / (1000 * 60 * 60 * 24);

    let earned = task.pointsReward;
    const bonusPoints = { earlyBird: 0, onTime: 0 };

    if (diffDays >= 4.0) {
      // Early Bird Bonus!
      bonusPoints.earlyBird = 50;
      earned += 50;
    } else if (diffDays >= 0.0) {
      // On Time Bonus!
      bonusPoints.onTime = 20;
      earned += 20;
    } else {
      // Overdue penalty - salvage only 50% XP
      earned = Math.floor(task.pointsReward * 0.5);
    }

    // Trigger state updates and audio as clean side-effects at the event handler level
    addPointsToUser(earned);
    if (soundEnabled) {
      playTaskCompletedSound();
    }

    // Check if it's High Priority to satisfy "Crisis Defender" badge
    if (task.priority === 'high') {
      // Calculate prior high-priority completed tasks
      const highCompleted = tasks.filter(t => t.priority === 'high' && t.status === 'completed').length + 1;
      if (highCompleted >= 3 && !unlockedBadges.includes('badge-high-priority')) {
        setUnlockedBadges(prev => [...prev, 'badge-high-priority']);
      }
    }

    // Check for "Early Bird" badge completion
    if (diffDays >= 4.0 && !unlockedBadges.includes('badge-early')) {
      setUnlockedBadges(prev => [...prev, 'badge-early']);
    }

    // Now update tasks array cleanly
    setTasks(prevTasks => {
      return prevTasks.map(t => {
        if (t.id === id) {
          return {
            ...t,
            status: 'completed',
            completedAt: simulatedTime.toISOString(),
            earnedPoints: earned,
            bonusPoints,
          };
        }
        return t;
      });
    });
  };

  const handleDeleteTask = (id: string) => {
    setTasks(prev => prev.filter(t => t.id !== id));
  };

  const handleUpdateTask = (id: string, updates: Partial<Task>) => {
    setTasks(prev => prev.map(t => {
      if (t.id === id) {
        return { ...t, ...updates };
      }
      return t;
    }));
  };

  const handleAddFriend = (name: string, points: number, email?: string, isGoogleContact?: boolean) => {
    if (email && isGoogleContact) {
      const exists = friends.some(f => f.contactEmail === email);
      if (exists) return;
    }

    const randomColors = [
      'bg-indigo-500', 'bg-rose-500', 'bg-amber-500', 'bg-emerald-500', 
      'bg-blue-500', 'bg-purple-500', 'bg-pink-500', 'bg-teal-500'
    ];
    const newFriend: Friend = {
      id: `friend-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      name,
      points,
      level: Math.max(1, Math.floor(points / 500) + 1),
      isUser: false,
      avatarColor: randomColors[Math.floor(Math.random() * randomColors.length)],
      contactEmail: email,
      isGoogleContact: isGoogleContact
    };

    setFriends(prev => [...prev, newFriend]);
  };

  const handleRemoveFriend = (id: string) => {
    setFriends(prev => prev.filter(f => f.id !== id));
  };

  const handleToggleCompetition = () => {
    setCompetitionActive(!competitionActive);
  };

  const handleAnswerCall = (alertId: string) => {
    setActiveCall(prev => prev ? { ...prev, status: 'answered' } : null);
    
    // Mark alert as answered in history log
    setAlerts(prev => prev.map(a => a.id === alertId ? { ...a, status: 'answered' } : a));
  };

  const handleDeclineCall = (alertId: string) => {
    setActiveCall(null);
    // Stop speaking
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    // Mark alert as dismissed in log
    setAlerts(prev => prev.map(a => a.id === alertId ? { ...a, status: 'dismissed' } : a));
  };

  const handleDismissAlert = (alertId: string) => {
    setAlerts(prev => prev.filter(a => a.id !== alertId));
  };

  const handleClearAllAlerts = () => {
    setAlerts([]);
  };

  const handleNotify = (message: string) => {
    const shopAlert: ReminderAlert = {
      id: `shop-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      taskId: 'system',
      taskTitle: 'Guild Store Transaction',
      type: 'text',
      message: message,
      timestamp: simulatedTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'active',
      daysRemaining: 0
    };
    setAlerts(prev => [shopAlert, ...prev]);
  };

  const toggleSound = () => {
    setSoundEnabled(!soundEnabled);
  };

  const handleTriggerTestCall = () => {
    // Find first pending task, or make a demo task if none
    let targetTask = tasks.find(t => t.status === 'pending');
    if (!targetTask) {
      const demoTask: Task = {
        id: `demo-call-${Date.now()}`,
        title: '⚔️ Defend the Guild Gates',
        description: 'Simulated high priority task for demonstration purposes.',
        category: 'deadline',
        dueDate: new Date(simulatedTime.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString(),
        priority: 'high',
        status: 'pending',
        pointsReward: 150
      };
      setTasks(prev => [demoTask, ...prev]);
      targetTask = demoTask;
    }

    const testCallAlert: ReminderAlert = {
      id: `testcall-${Date.now()}`,
      taskId: targetTask.id,
      taskTitle: targetTask.title,
      type: 'call',
      message: `📞 Incoming Phone Call: Automated reminder for ${targetTask.category} "${targetTask.title}" (Due soon).`,
      timestamp: simulatedTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'active',
      daysRemaining: 2
    };

    setAlerts(prev => [...prev, testCallAlert]);
  };

  // Compile badges lists
  const fullBadgesList: Badge[] = INITIAL_BADGES.map(b => ({
    ...b,
    unlocked: unlockedBadges.includes(b.id)
  }));


  // ----------------------------------------------------
  // 5. RENDER SYSTEM
  // ----------------------------------------------------
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#1a1c2c] via-[#4a1942] to-[#892b64] text-white flex flex-col font-sans transition-all selection:bg-pink-500/30 selection:text-pink-100">
      
      {/* HEADER BAR */}
      <header className="border-b border-white/10 bg-black/30 backdrop-blur-2xl sticky top-0 z-40 px-4 py-3.5 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          
          {/* Logo & Slogan */}
          <div className="flex items-center gap-4">
            <div className="relative group shrink-0 select-none cursor-pointer" title="Time tracking active">
              {/* Subtle pulsing background aura */}
              <div className="absolute -inset-1 bg-pink-500/20 rounded-xl blur opacity-75 group-hover:opacity-100 transition duration-500"></div>
              {/* Clean, minimalist container for the hourglass */}
              <div className="relative p-2.5 bg-black/40 rounded-xl border border-white/15 text-white flex items-center justify-center shadow-md transition-all duration-300 group-hover:border-pink-400/50 group-hover:shadow-lg">
                <Hourglass className="w-6 h-6 text-pink-400 transition-transform duration-700 group-hover:rotate-180" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                <h1 className="text-xl font-black tracking-tight text-white bg-clip-text text-transparent bg-gradient-to-r from-white via-pink-100 to-indigo-100">
                  Task <span className="font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-pink-400 via-fuchsia-300 to-indigo-400">Reminders</span>
                </h1>
                <span className="text-[9px] font-black tracking-wider uppercase bg-gradient-to-r from-pink-500/20 to-indigo-500/20 text-pink-300 px-2 py-0.5 rounded-md border border-pink-500/30 shrink-0">
                  v1.3 PRO
                </span>
              </div>
              <p className="text-xs text-white/60 font-medium">
                Never forget assignments, meetings, & deadlines with easy text & call alerts!
              </p>
            </div>
          </div>

          {/* Quick Stats & Controls */}
          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            {/* XP Badge */}
            <div className="flex items-center gap-2.5 bg-white/10 backdrop-blur-md px-4 py-2 border border-white/15 rounded-xl shadow-sm">
              <Trophy className="w-4 h-4 text-pink-400 shrink-0" />
              <div className="text-left leading-none">
                <span className="text-xs font-bold block text-white/80">Level {Math.floor(getUserScore() / 500) + 1}</span>
                <span className="text-[10px] font-extrabold text-pink-300 font-mono">{getUserScore()} Points</span>
              </div>
            </div>

            {/* Sound Toggle */}
            <button
              id="btn-toggle-sound"
              onClick={toggleSound}
              className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
                soundEnabled 
                  ? 'bg-white/10 hover:bg-white/15 text-white border-white/25' 
                  : 'bg-black/40 text-white/40 border-white/10'
              }`}
              title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* CORE HERO BANNER INFO */}
      {showWelcomeMsg && (
        <div id="welcome-alert" className="bg-white/10 backdrop-blur-xl border-b border-white/15 text-pink-100 text-xs px-4 py-3.5 sm:px-6">
          <div className="max-w-7xl mx-auto flex items-start gap-2.5 justify-between">
            <div className="flex items-start gap-2.5">
              <Info className="w-5 h-5 text-pink-300 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-pink-200">🔔 Welcome to Task Reminders! 🔔</span>
                <p className="mt-0.5 leading-relaxed text-[11px] text-white/85">
                  Set events and dates. Our system triggers <strong>reminders starting 4 days before</strong>.
                  On <strong>Days -4 and -3</strong> you receive a Text Alert. On <strong>Days -2, -1, and the Due Day</strong>, you get an automatic phone call! Complete tasks to earn points, climb the leaderboard, and unlock cool achievement badges.
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowWelcomeMsg(false)}
              className="text-pink-300 hover:text-pink-100 font-bold transition p-1 cursor-pointer"
            >
              Okay
            </button>
          </div>
        </div>
      )}

      {/* DASHBOARD CONTENT GRID */}
      <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* LEFT COLUMN: Time machine, task form, and trophy cabinet (5/12 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* ⏰ simulated time speed controllers */}
          <TimeMachine simulatedTime={simulatedTime} onTimeChange={handleTimeChange} />
          
          {/* 🌐 Google Workspace Sanctum */}
          <GoogleIntegrationHub 
            tasks={tasks}
            onAddTask={handleAddTask}
            onCompleteTask={handleCompleteTask}
            onDeleteTask={handleDeleteTask}
            soundEnabled={soundEnabled}
            simulatedTime={simulatedTime}
            accessToken={googleToken}
            setAccessToken={setGoogleToken}
            isDemoMode={googleDemoMode}
            setIsDemoMode={setGoogleDemoMode}
            friends={friends}
            onAddFriend={handleAddFriend}
            onRemoveFriend={handleRemoveFriend}
          />

          {/* 🧙 task generator */}
          <TaskForm onAddTask={handleAddTask} />

          {/* 🎖️ badges room */}
          <TrophyRoom userPoints={getUserScore()} unlockedBadges={unlockedBadges} badges={fullBadgesList} />

          {/* 🛍️ Guild Merchant Shop with Google Pay */}
          <GuildMerchantShop
            onAddPoints={addPointsToUser}
            onNotify={handleNotify}
            isPremium={isPremium}
            setIsPremium={setIsPremium}
            hasCustomFrame={hasCustomFrame}
            setHasCustomFrame={setHasCustomFrame}
            tasks={tasks}
            onAddTask={handleAddTask}
            onCompleteTask={handleCompleteTask}
            onUpdateTask={handleUpdateTask}
            simulatedTime={simulatedTime}
          />
        </div>

        {/* RIGHT COLUMN: Active tasks and phone alert simulator (7/12 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* 📱 Phone log and alert notifications */}
          <AlertSimulator
            alerts={alerts}
            activeCall={activeCall}
            onAnswerCall={handleAnswerCall}
            onDeclineCall={handleDeclineCall}
            onDismissAlert={handleDismissAlert}
            onClearAllAlerts={handleClearAllAlerts}
            onTriggerTestCall={handleTriggerTestCall}
          />

          {/* 🛡️ active quests scroll list */}
          <TaskList
            tasks={tasks}
            simulatedTime={simulatedTime}
            onCompleteTask={handleCompleteTask}
            onDeleteTask={handleDeleteTask}
          />

          {/* 🛡️ active standings leaderboard */}
          <Leaderboard
            friends={friends}
            onAddFriend={handleAddFriend}
            onRemoveFriend={handleRemoveFriend}
            competitionActive={competitionActive}
            onToggleCompetition={handleToggleCompetition}
            isPremium={isPremium}
            hasCustomFrame={hasCustomFrame}
          />
        </div>

      </main>

      {/* FOOTER */}
      <footer className="border-t border-white/10 bg-black/40 backdrop-blur-md text-center py-5 text-[10px] text-white/50 font-mono tracking-wider">
        <p className="flex items-center justify-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-pink-400" />
          REMINDER APP • CURRENT SIMULATED DATE: {simulatedTime.toDateString()}
        </p>
        <p className="mt-1 flex items-center justify-center gap-1">
          Crafted with
          <Heart className="w-3 h-3 text-pink-500 fill-pink-500 shrink-0" />
          for an organized daily schedule
        </p>
      </footer>
    </div>
  );
}
