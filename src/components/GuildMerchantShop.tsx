import React, { useState, useEffect, useRef } from 'react';
import GooglePayButton from '@google-pay/button-react';
import { 
  CheckCircle, CreditCard, Receipt, Plus, Zap, 
  Home, Music, FileText, Clock, Calendar, Trash2, ArrowRight
} from 'lucide-react';
import { Task, TaskCategory, TaskPriority } from '../types';

interface Bill {
  id: string;
  name: string;
  category: 'utilities' | 'rent' | 'subscription' | 'other';
  amount: string;
  currency: string;
  dueDate: string; // YYYY-MM-DDTHH:mm
  isPaid: boolean;
  isRecurring: boolean;
  recurrenceIntervalDays: number;
  autoScheduleNextCycle?: boolean; // If true or omitted, schedules the next billing cycle. If false, payment is one-time.
  lastProcessedTaskId?: string; // Track completed task ID to avoid duplicate processing
}

interface GuildMerchantShopProps {
  onAddPoints: (points: number) => void;
  onNotify: (message: string) => void;
  isPremium?: boolean;
  setIsPremium?: (val: boolean) => void;
  hasCustomFrame?: boolean;
  setHasCustomFrame?: (val: boolean) => void;
  tasks: Task[];
  onAddTask: (taskData: {
    title: string;
    description: string;
    category: TaskCategory;
    dueDate: string;
    priority: TaskPriority;
  }) => void;
  onCompleteTask: (id: string) => void;
  onUpdateTask?: (id: string, updates: Partial<Task>) => void;
  simulatedTime: Date;
}

export interface CountryConfig {
  code: string;
  name: string;
  currency: string;
  symbol: string;
  exchangeRate: number; // relative to USD baseline
  flag: string;
}

export const COUNTRIES: CountryConfig[] = [
  { code: 'US', name: 'United States', currency: 'USD', symbol: '$', exchangeRate: 1.0, flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP', symbol: '£', exchangeRate: 0.79, flag: '🇬🇧' },
  { code: 'EU', name: 'Eurozone', currency: 'EUR', symbol: '€', exchangeRate: 0.92, flag: '🇪🇺' },
  { code: 'IN', name: 'India', currency: 'INR', symbol: '₹', exchangeRate: 83.5, flag: '🇮🇳' },
  { code: 'CA', name: 'Canada', currency: 'CAD', symbol: 'CA$', exchangeRate: 1.37, flag: '🇨🇦' },
  { code: 'AU', name: 'Australia', currency: 'AUD', symbol: 'A$', exchangeRate: 1.51, flag: '🇦🇺' },
  { code: 'JP', name: 'Japan', currency: 'JPY', symbol: '¥', exchangeRate: 157.0, flag: '🇯🇵' },
  { code: 'CH', name: 'Switzerland', currency: 'CHF', symbol: 'CHF', exchangeRate: 0.89, flag: '🇨🇭' },
  { code: 'CN', name: 'China', currency: 'CNY', symbol: '¥', exchangeRate: 7.25, flag: '🇨🇳' },
];

export const detectCountry = (): CountryConfig => {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const lang = (navigator.language || '').toUpperCase();
    
    if (tz.includes('Kolkata') || tz.includes('India') || lang.endsWith('IN') || lang.startsWith('HI')) {
      return COUNTRIES.find(c => c.code === 'IN') || COUNTRIES[0];
    }
    if (tz.includes('London') || tz.includes('Europe/London') || lang.endsWith('GB')) {
      return COUNTRIES.find(c => c.code === 'GB') || COUNTRIES[0];
    }
    if (tz.includes('Europe') || lang.includes('FR') || lang.includes('DE') || lang.includes('IT') || lang.includes('ES') || lang.includes('NL')) {
      return COUNTRIES.find(c => c.code === 'EU') || COUNTRIES[0];
    }
    if (tz.includes('Toronto') || tz.includes('Vancouver') || tz.includes('Canada') || lang.endsWith('CA')) {
      return COUNTRIES.find(c => c.code === 'CA') || COUNTRIES[0];
    }
    if (tz.includes('Sydney') || tz.includes('Melbourne') || tz.includes('Australia') || lang.endsWith('AU')) {
      return COUNTRIES.find(c => c.code === 'AU') || COUNTRIES[0];
    }
    if (tz.includes('Tokyo') || tz.includes('Japan') || lang.endsWith('JP') || lang.startsWith('JA')) {
      return COUNTRIES.find(c => c.code === 'JP') || COUNTRIES[0];
    }
    if (tz.includes('Zurich') || tz.includes('Switzerland') || lang.endsWith('CH')) {
      return COUNTRIES.find(c => c.code === 'CH') || COUNTRIES[0];
    }
    if (tz.includes('Shanghai') || tz.includes('China') || lang.endsWith('CN') || lang.startsWith('ZH')) {
      return COUNTRIES.find(c => c.code === 'CN') || COUNTRIES[0];
    }
  } catch (e) {
    console.error('Error detecting country:', e);
  }
  return COUNTRIES[0]; // Default US
};

// Helper to determine if a bill is a necessary core bill (electric, house rent, internet/mobile, etc.)
const isNecessaryBill = (bill: { name: string; category: string }): boolean => {
  const nameLower = bill.name.toLowerCase();
  const cat = bill.category;
  return (
    cat === 'rent' ||
    cat === 'utilities' ||
    nameLower.includes('electric') ||
    nameLower.includes('house') ||
    nameLower.includes('rent') ||
    nameLower.includes('lease') ||
    nameLower.includes('phone') ||
    nameLower.includes('mobile') ||
    nameLower.includes('internet') ||
    nameLower.includes('leyline') ||
    nameLower.includes('conduit') ||
    nameLower.includes('cellular')
  );
};

export default function GuildMerchantShop({
  onAddPoints,
  onNotify,
  tasks,
  onAddTask,
  onCompleteTask,
  onUpdateTask,
  simulatedTime
}: GuildMerchantShopProps) {
  // Dynamic country detection
  const [selectedCountry, setSelectedCountry] = useState<CountryConfig>(() => {
    return detectCountry();
  });

  // Automatically align existing bills to current dynamically detected region on mount
  useEffect(() => {
    const currentDetected = detectCountry();
    setSelectedCountry(currentDetected);
    
    setBills(prev => {
      if (!prev || prev.length === 0) return prev;
      // If the currency doesn't match the newly detected timezone/country, convert them!
      if (prev[0].currency !== currentDetected.currency) {
        const prevCountry = COUNTRIES.find(c => c.currency === prev[0].currency) || COUNTRIES[0];
        const ratio = currentDetected.exchangeRate / prevCountry.exchangeRate;
        return prev.map(b => ({
          ...b,
          amount: (parseFloat(b.amount) * ratio).toFixed(2),
          currency: currentDetected.currency
        }));
      }
      return prev;
    });
  }, []);

  // Custom bill state
  const [bills, setBills] = useState<Bill[]>(() => {
    const saved = localStorage.getItem('reminder_quest_bills');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Clean up old cached bills if any of the old IDs are found
        const hasOldBills = parsed.some((b: any) => b.id === 'bill-rent' || b.id === 'bill-electric' || b.id === 'bill-internet' || b.id === 'bill-music');
        if (!hasOldBills) {
          return parsed;
        }
      } catch (e) {
        console.error(e);
      }
    }
    
    // Default initial bills dynamically synchronized to simulatedTime offsets
    const defaultRelativeDateStr = (daysOffset: number) => {
      const d = new Date(simulatedTime || new Date());
      d.setDate(d.getDate() + daysOffset);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}T12:00`;
    };

    // Use detected country to scale initial billing amounts
    const country = detectCountry();
    const rate = country.exchangeRate;

    return [
      {
        id: 'bill-mobile',
        name: 'Mobile Phone Plan',
        category: 'utilities',
        amount: (45.00 * rate).toFixed(2),
        currency: country.currency,
        dueDate: defaultRelativeDateStr(2),
        isPaid: false,
        isRecurring: true,
        recurrenceIntervalDays: 30,
        autoScheduleNextCycle: true
      },
      {
        id: 'bill-netflix',
        name: 'Netflix Subscription',
        category: 'subscription',
        amount: (15.49 * rate).toFixed(2),
        currency: country.currency,
        dueDate: defaultRelativeDateStr(4),
        isPaid: false,
        isRecurring: true,
        recurrenceIntervalDays: 30,
        autoScheduleNextCycle: true
      },
      {
        id: 'bill-water',
        name: 'Water Bill',
        category: 'utilities',
        amount: (35.00 * rate).toFixed(2),
        currency: country.currency,
        dueDate: defaultRelativeDateStr(8),
        isPaid: false,
        isRecurring: true,
        recurrenceIntervalDays: 30,
        autoScheduleNextCycle: true
      },
      {
        id: 'bill-gym',
        name: 'Gym Membership',
        category: 'subscription',
        amount: (29.99 * rate).toFixed(2),
        currency: country.currency,
        dueDate: defaultRelativeDateStr(12),
        isPaid: false,
        isRecurring: true,
        recurrenceIntervalDays: 30,
        autoScheduleNextCycle: false
      }
    ];
  });

  // Selected item tracking
  const [selectedBillId, setSelectedBillId] = useState<string>('bill-mobile');
  const [purchaseStatus, setPurchaseStatus] = useState<string | null>(null);

  // Bill input form state
  const [showAddBillForm, setShowAddBillForm] = useState(false);
  const [newBillName, setNewBillName] = useState('');
  const [newBillAmount, setNewBillAmount] = useState('');
  const [newBillCategory, setNewBillCategory] = useState<'utilities' | 'rent' | 'subscription' | 'other'>('utilities');
  const [newBillDueDate, setNewBillDueDate] = useState('');
  const [newBillAutoSchedule, setNewBillAutoSchedule] = useState(false);
  
  // Dynamic Recurrence selection: '7' | '14' | '30' | '90' | '365' | 'custom'
  const [recurrencePreset, setRecurrencePreset] = useState<string>('30');
  const [customRecurrenceDays, setCustomRecurrenceDays] = useState<string>('30');

  // Tracks already synchronized bill-date pairs to avoid multiple additions in a single render lifecycle
  const syncedBillsRef = useRef<Set<string>>(new Set());

  // Save bills to localStorage
  useEffect(() => {
    localStorage.setItem('reminder_quest_bills', JSON.stringify(bills));
  }, [bills]);

  // Synchronize bill due dates to simulatedTime changes (delta shifting)
  const prevTimeRef = useRef<Date>(simulatedTime);

  useEffect(() => {
    const prevTime = prevTimeRef.current;
    const currentTime = simulatedTime;
    
    // Always update the ref
    prevTimeRef.current = currentTime;

    if (!prevTime) return;

    const deltaMs = currentTime.getTime() - prevTime.getTime();
    if (deltaMs === 0) return;

    setBills(prevBills => {
      if (!prevBills || prevBills.length === 0) return prevBills;
      return prevBills.map(bill => {
        try {
          const originalDate = new Date(bill.dueDate);
          if (isNaN(originalDate.getTime())) return bill;
          
          const newDate = new Date(originalDate.getTime() + deltaMs);
          
          // Format back to YYYY-MM-DDTHH:mm
          const pad = (n: number) => n.toString().padStart(2, '0');
          const yyyy = newDate.getFullYear();
          const mm = pad(newDate.getMonth() + 1);
          const dd = pad(newDate.getDate());
          const hh = pad(newDate.getHours());
          const min = pad(newDate.getMinutes());
          const formattedDueDate = `${yyyy}-${mm}-${dd}T${hh}:${min}`;

          return {
            ...bill,
            dueDate: formattedDueDate
          };
        } catch (e) {
          console.error('Error shifting bill due date:', e);
          return bill;
        }
      });
    });
  }, [simulatedTime]);

  // Dynamically align bills on mount if they are outdated from a previous session
  useEffect(() => {
    if (bills.length === 0) return;
    
    const nowTime = simulatedTime.getTime();
    const hasOverdueUnpaid = bills.some(b => !b.isPaid && new Date(b.dueDate).getTime() < nowTime);
    
    if (hasOverdueUnpaid) {
      // Find the minimum due date among unpaid bills to see how far in the past they are
      const unpaidBills = bills.filter(b => !b.isPaid);
      if (unpaidBills.length === 0) return;
      
      const minDueDate = Math.min(...unpaidBills.map(b => new Date(b.dueDate).getTime()));
      
      // Calculate a shift to align the earliest bill to be due 2 days from now (matching the default 'bill-mobile' offset)
      const targetMinDueDate = nowTime + 2 * 24 * 60 * 60 * 1000; // +2 days
      const deltaMs = targetMinDueDate - minDueDate;
      
      if (deltaMs > 0) {
        setBills(prev => prev.map(bill => {
          try {
            const originalDate = new Date(bill.dueDate);
            if (isNaN(originalDate.getTime())) return bill;
            
            const newDate = new Date(originalDate.getTime() + deltaMs);
            const pad = (n: number) => n.toString().padStart(2, '0');
            const yyyy = newDate.getFullYear();
            const mm = pad(newDate.getMonth() + 1);
            const dd = pad(newDate.getDate());
            const hh = pad(newDate.getHours());
            const min = pad(newDate.getMinutes());
            const formattedDueDate = `${yyyy}-${mm}-${dd}T${hh}:${min}`;

            return {
              ...bill,
              dueDate: formattedDueDate
            };
          } catch (e) {
            return bill;
          }
        }));
        onNotify("⏰ Realigned old bill due dates to be current with your simulated session!");
      }
    }
  }, []);

  // AUTOMATIC TASK DUE DATE SYNC: Synchronize pending task due dates with their matching bills' due dates
  useEffect(() => {
    if (!onUpdateTask) return;
    bills.forEach(bill => {
      const billTitle = `[BILL] Pay ${bill.name} - ${selectedCountry.symbol}${bill.amount}`;
      const matchingTask = tasks.find(t => t.title === billTitle && t.status === 'pending');
      if (matchingTask && matchingTask.dueDate !== bill.dueDate) {
        onUpdateTask(matchingTask.id, { dueDate: bill.dueDate });
      }
    });
  }, [bills, tasks, onUpdateTask, selectedCountry.symbol]);

  // AUTOMATIC BILL COMPLETION SYNC: Automatically advance the bill's due date when its corresponding task is completed
  useEffect(() => {
    let changed = false;
    const notifications: string[] = [];

    const nextBills = bills.map(bill => {
      const billTitle = `[BILL] Pay ${bill.name} - ${selectedCountry.symbol}${bill.amount}`;
      const completedTask = tasks.find(t => t.title === billTitle && t.status === 'completed');
      
      if (completedTask && completedTask.id !== bill.lastProcessedTaskId) {
        changed = true;
        if (bill.autoScheduleNextCycle !== false) {
          const currentDueDateObj = new Date(bill.dueDate);
          const nextDueDateObj = isNaN(currentDueDateObj.getTime()) ? new Date() : new Date(currentDueDateObj);
          nextDueDateObj.setDate(nextDueDateObj.getDate() + bill.recurrenceIntervalDays);

          const pad = (n: number) => n.toString().padStart(2, '0');
          const yyyy = nextDueDateObj.getFullYear();
          const mm = pad(nextDueDateObj.getMonth() + 1);
          const dd = pad(nextDueDateObj.getDate());
          const hh = pad(nextDueDateObj.getHours());
          const min = pad(nextDueDateObj.getMinutes());
          const nextDueDateStr = `${yyyy}-${mm}-${dd}T${hh}:${min}`;

          notifications.push(`🔄 Bill "${bill.name}" completed! Automatically advanced due date to next cycle: ${nextDueDateObj.toLocaleDateString()}`);
          
          return {
            ...bill,
            dueDate: nextDueDateStr,
            isPaid: false, // Reset unpaid for the next cycle
            lastProcessedTaskId: completedTask.id
          };
        } else {
          if (!bill.isPaid) {
            notifications.push(`✅ One-time Bill "${bill.name}" marked as completed!`);
          }
          return {
            ...bill,
            isPaid: true,
            lastProcessedTaskId: completedTask.id
          };
        }
      }
      return bill;
    });

    if (changed) {
      setBills(nextBills);
      notifications.forEach(msg => onNotify(msg));
    }
  }, [tasks, bills, selectedCountry.symbol, onNotify]);

  // Handle category changes to default auto-schedule logically
  const handleCategoryChange = (cat: 'utilities' | 'rent' | 'subscription' | 'other') => {
    setNewBillCategory(cat);
    // If utilities or rent, it is core, so autoSchedule should default to true. Others default to false.
    if (cat === 'utilities' || cat === 'rent') {
      setNewBillAutoSchedule(true);
    } else {
      setNewBillAutoSchedule(false);
    }
  };



  // AUTOMATIC SYNC LOOP: Synchronize unpaid bills to active Tasks/Quests
  useEffect(() => {
    let tasksAddedCount = 0;

    bills.forEach(bill => {
      if (bill.isPaid) return;

      const syncKey = `${bill.id}-${bill.dueDate}`;
      if (syncedBillsRef.current.has(syncKey)) return;

      const billTitle = `[BILL] Pay ${bill.name} - ${selectedCountry.symbol}${bill.amount}`;
      // Check if there is an active pending task matching this description/title
      const taskExists = tasks.some(t => t.title === billTitle && t.status === 'pending');

      // Add to safety ref to block future triggers of the exact same bill version
      syncedBillsRef.current.add(syncKey);

      if (!taskExists) {
        // Automatically create the reminder task!
        onAddTask({
          title: billTitle,
          description: `💸 Google Pay Bill Remainder:\n• Bill: ${bill.name}\n• Cost: ${selectedCountry.symbol}${bill.amount}\n• Cycle Interval: ${bill.recurrenceIntervalDays} Days\n• Due Date: ${new Date(bill.dueDate).toLocaleDateString()} at ${new Date(bill.dueDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}\n\nPay this bill securely via the Bill & Expense Center using Google Pay to earn points!`,
          category: 'deadline',
          dueDate: bill.dueDate,
          priority: Number(bill.amount) >= (100 * selectedCountry.exchangeRate) ? 'high' : 'medium'
        });
        tasksAddedCount++;
      }
    });

    if (tasksAddedCount > 0) {
      onNotify(`🔔 Billing Reminders: Automatically converted ${tasksAddedCount} unpaid billing details into Active Quests!`);
    }
  }, [bills, tasks, onAddTask, onNotify, selectedCountry]);

  // Selected item selector
  const selectedItem: { name: string; price: string; currency: string; icon: React.ReactNode; description: string } = 
    (() => {
      const b = bills.find(bill => bill.id === selectedBillId);
      if (b) {
        const isNecessary = isNecessaryBill(b);
        const autoRenew = b.autoScheduleNextCycle !== false;
        return {
          name: b.name,
          price: b.amount,
          currency: b.currency,
          icon: getCategoryIcon(b.category),
          description: `Auto-schedule next cycle (${b.recurrenceIntervalDays} Days): ${autoRenew ? 'ENABLED 🔄' : 'DISABLED ⏹️'}${isNecessary ? ' (Core Bill)' : ''}`
        };
      }
      return {
        name: 'No Bill Selected',
        price: '0.00',
        currency: selectedCountry.currency,
        icon: <FileText className="w-6 h-6 text-white/50" />,
        description: 'Select an active bill above to check out with Google Pay.'
      };
    })();

  function getCategoryIcon(category: string) {
    switch (category) {
      case 'utilities': return <Zap className="w-6 h-6 text-yellow-400" />;
      case 'rent': return <Home className="w-6 h-6 text-pink-400" />;
      case 'subscription': return <Music className="w-6 h-6 text-violet-400" />;
      default: return <FileText className="w-6 h-6 text-blue-400" />;
    }
  }

  // Handle addition of custom recurring bill
  const handleCreateBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBillName.trim() || !newBillAmount || !newBillDueDate) {
      onNotify('⚠️ Fill out all bill details to register a reminder.');
      return;
    }

    const billId = `bill-custom-${Date.now()}`;
    const isNecessary = isNecessaryBill({ name: newBillName, category: newBillCategory });
    
    // Resolve interval days
    let resolvedInterval = 30;
    if (recurrencePreset === 'custom') {
      resolvedInterval = parseInt(customRecurrenceDays) || 30;
    } else {
      resolvedInterval = parseInt(recurrencePreset) || 30;
    }

    const newBill: Bill = {
      id: billId,
      name: newBillName,
      category: newBillCategory,
      amount: parseFloat(newBillAmount).toFixed(2),
      currency: selectedCountry.currency,
      dueDate: newBillDueDate,
      isPaid: false,
      isRecurring: true,
      recurrenceIntervalDays: resolvedInterval,
      autoScheduleNextCycle: newBillAutoSchedule
    };

    setBills(prev => [...prev, newBill]);
    setSelectedBillId(billId);
    
    // Clear form
    setNewBillName('');
    setNewBillAmount('');
    setNewBillDueDate('');
    setShowAddBillForm(false);

    onNotify(`✨ Bill "${newBill.name}" registered with a ${resolvedInterval}-day frequency! Automated quest created.`);
  };

  // Delete manual bills
  const handleDeleteBill = (id: string, name: string) => {
    setBills(prev => {
      const next = prev.filter(b => b.id !== id);
      if (selectedBillId === id) {
        if (next.length > 0) {
          setSelectedBillId(next[0].id);
        } else {
          setSelectedBillId('');
        }
      }
      return next;
    });
    onNotify(`🗑️ Removed bill tracker: "${name}"`);
  };

  // Google Pay tokenized checkout completion handler
  const handlePaymentSuccess = (paymentData: any) => {
    console.log('Google Pay Checkout Successful:', paymentData);
    setPurchaseStatus('processing');

    setTimeout(() => {
      // Bill payments!
      const paidBill = bills.find(b => b.id === selectedBillId);
      if (paidBill) {
        // Locate active matching Task
        const expectedTitle = `[BILL] Pay ${paidBill.name} - ${selectedCountry.symbol}${paidBill.amount}`;
        const activeTask = tasks.find(t => t.title === expectedTitle && t.status === 'pending');

        // 1. Mark the bill as Paid temporarily (UI visual cue)
        setBills(prev => prev.map(b => {
          if (b.id === paidBill.id) {
            return { ...b, isPaid: true };
          }
          return b;
        }));

        const shouldRenew = paidBill.autoScheduleNextCycle !== false;

        if (shouldRenew) {
          // Postponed auto-renew update after 3.5 seconds to preserve processing/success feedback
          setTimeout(() => {
            if (activeTask) {
              // Simply complete the task! The AUTOMATIC BILL COMPLETION SYNC useEffect
              // will handle advancing the bill's due date, resetting isPaid to false, and updating lastProcessedTaskId!
              onCompleteTask(activeTask.id);
            } else {
              // If there is no active task, manually advance the due date of the bill here
              const currentDueDateObj = new Date(paidBill.dueDate);
              const nextDueDateObj = isNaN(currentDueDateObj.getTime()) ? new Date() : new Date(currentDueDateObj);
              nextDueDateObj.setDate(nextDueDateObj.getDate() + paidBill.recurrenceIntervalDays);

              const pad = (n: number) => n.toString().padStart(2, '0');
              const yyyy = nextDueDateObj.getFullYear();
              const mm = pad(nextDueDateObj.getMonth() + 1);
              const dd = pad(nextDueDateObj.getDate());
              const hh = pad(nextDueDateObj.getHours());
              const min = pad(nextDueDateObj.getMinutes());
              const nextDueDateStr = `${yyyy}-${mm}-${dd}T${hh}:${min}`;

              setBills(prev => prev.map(b => {
                if (b.id === paidBill.id) {
                  return {
                    ...b,
                    dueDate: nextDueDateStr,
                    isPaid: false
                  };
                }
                return b;
              }));
              
              onNotify(`🔄 Google Pay Sync: "${paidBill.name}" next cycle scheduled for ${nextDueDateObj.toLocaleDateString()}.`);
              onAddPoints(120); // Award baseline points since there was no active task
            }
          }, 3500);

          onNotify(`✅ Google Pay Bill Paid: Successfully processed ${selectedCountry.symbol}${paidBill.amount} payment for "${paidBill.name}". Next cycle auto-scheduled in ${paidBill.recurrenceIntervalDays} days!`);
        } else {
          // One-time payment only - delete the bill after a short delay so it doesn't linger indefinitely
          onNotify(`✅ Google Pay Bill Paid: Paid ${selectedCountry.symbol}${paidBill.amount} for "${paidBill.name}". One-time payment completed!`);
          
          setTimeout(() => {
            if (activeTask) {
              onCompleteTask(activeTask.id);
            } else {
              onAddPoints(120);
            }
            setBills(prev => prev.filter(b => b.id !== paidBill.id));
            // Select first remaining if any
            const remaining = bills.filter(b => b.id !== paidBill.id);
            if (remaining.length > 0) {
              setSelectedBillId(remaining[0].id);
            }
            onNotify(`ℹ️ "${paidBill.name}" tracker cleared.`);
          }, 3500);
        }
      }

      setPurchaseStatus('success');
      setTimeout(() => setPurchaseStatus(null), 4000);
    }, 1500);
  };

  return (
    <div id="guild-merchant-shop" className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-5 shadow-2xl text-white">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4 pb-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-tr from-indigo-500 via-pink-500 to-yellow-500 rounded-xl shadow-md border border-white/10 text-white shrink-0">
            <Receipt className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-1.5">
              Bill & Expense Hub
              <span className="text-[8px] uppercase tracking-widest bg-yellow-400/20 text-yellow-300 px-1.5 py-0.5 rounded border border-yellow-400/30">
                Google Pay Secure
              </span>
            </h2>
            <p className="text-xs text-white/60">
              Pay real simulated bills via Google Pay. Paid transactions convert back into future reminder tasks!
            </p>
          </div>
        </div>

        {/* Automatically Detected Country / Region badge */}
        <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl shrink-0 text-xs font-bold text-white/90">
          <span className="text-[10px] text-white/40 uppercase font-black tracking-wider">Region:</span>
          <span>{selectedCountry.flag} {selectedCountry.name} ({selectedCountry.currency})</span>
        </div>
      </div>

      {/* Bill & Expense Portal Content */}
      <div className="space-y-4">
        {/* Bills Overview Mini-board */}
        <div className="grid grid-cols-2 gap-2 p-3 bg-black/25 rounded-xl border border-white/5 text-center">
          <div>
            <div className="text-[10px] text-white/50 uppercase tracking-wider font-bold">Unpaid Bills</div>
            <div className="text-sm font-black text-pink-400 font-mono mt-0.5">
              {bills.filter(b => !b.isPaid).length} Active
            </div>
          </div>
          <div>
            <div className="text-[10px] text-white/50 uppercase tracking-wider font-bold">Auto-Renewing</div>
            <div className="text-sm font-black text-green-400 font-mono mt-0.5">
              {bills.filter(b => !b.isPaid && b.autoScheduleNextCycle !== false).length} Active
            </div>
          </div>
        </div>

        {/* Collapsible New Bill Form */}
        <div>
          <button
            id="toggle-add-bill-btn"
            onClick={() => setShowAddBillForm(!showAddBillForm)}
            className="w-full py-2 px-3 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 text-xs font-bold transition-all flex items-center justify-between cursor-pointer"
          >
            <span className="flex items-center gap-1.5 text-pink-300">
              <Plus className="w-4 h-4" />
              Register New Bill Reminder
            </span>
            <span className="text-[10px] text-white/40">
              {showAddBillForm ? 'Hide Form' : 'Show Form'}
            </span>
          </button>

          {showAddBillForm && (
            <form onSubmit={handleCreateBill} className="mt-2.5 p-3.5 bg-black/45 border border-pink-500/20 rounded-xl space-y-3 animate-fade-in">
              <div className="text-xs font-extrabold text-pink-300 flex items-center gap-1.5 pb-1 border-b border-white/5">
                <FileText className="w-3.5 h-3.5" />
                Bill Configuration
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] text-white/60 uppercase font-black mb-1">Bill / Expense Name</label>
                  <input
                    id="new-bill-name"
                    type="text"
                    placeholder="e.g. Electric Bill or Netflix"
                    value={newBillName}
                    onChange={(e) => setNewBillName(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-pink-500 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-white/60 uppercase font-black mb-1">Amount ({selectedCountry.symbol} {selectedCountry.currency})</label>
                  <input
                    id="new-bill-amount"
                    type="number"
                    step="0.01"
                    placeholder="15.49"
                    value={newBillAmount}
                    onChange={(e) => setNewBillAmount(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-pink-500 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] text-white/60 uppercase font-black mb-1">Category</label>
                  <select
                    id="new-bill-category"
                    value={newBillCategory}
                    onChange={(e) => handleCategoryChange(e.target.value as any)}
                    className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-pink-500 font-bold"
                  >
                    <option value="utilities" className="bg-slate-900 text-white">⚡ Utilities</option>
                    <option value="rent" className="bg-slate-900 text-white">🏠 Housing Rent</option>
                    <option value="subscription" className="bg-slate-900 text-white">🎵 Subscription</option>
                    <option value="other" className="bg-slate-900 text-white">📜 Other Expenses / Taxes</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-white/60 uppercase font-black mb-1">First Payment Due Date</label>
                  <input
                    id="new-bill-duedate"
                    type="datetime-local"
                    value={newBillDueDate}
                    onChange={(e) => setNewBillDueDate(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-pink-500 font-bold"
                  />
                </div>
              </div>

              {/* Recurrence Interval Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] text-white/60 uppercase font-black mb-1">Billing Recurrence Cycle</label>
                  <select
                    id="recurrence-preset"
                    value={recurrencePreset}
                    onChange={(e) => setRecurrencePreset(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-pink-500 font-bold"
                  >
                    <option value="7" className="bg-slate-900 text-white">Weekly (7 Days)</option>
                    <option value="14" className="bg-slate-900 text-white">Bi-Weekly (14 Days)</option>
                    <option value="30" className="bg-slate-900 text-white">Monthly (30 Days)</option>
                    <option value="90" className="bg-slate-900 text-white">Quarterly (90 Days)</option>
                    <option value="365" className="bg-slate-900 text-white">Yearly (365 Days)</option>
                    <option value="custom" className="bg-slate-900 text-white">Custom Days Count...</option>
                  </select>
                </div>

                {recurrencePreset === 'custom' && (
                  <div>
                    <label className="block text-[10px] text-white/60 uppercase font-black mb-1">Custom Recurrence (Days)</label>
                    <input
                      id="custom-recurrence-days"
                      type="number"
                      min="1"
                      placeholder="e.g. 45"
                      value={customRecurrenceDays}
                      onChange={(e) => setCustomRecurrenceDays(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-pink-500 font-bold font-mono"
                    />
                  </div>
                )}
              </div>

              {/* Dynamic Auto-Schedule Toggle Switch depending on necessary criteria */}
              {(() => {
                const isCore = isNecessaryBill({ name: newBillName, category: newBillCategory });
                return (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      id="new-bill-autoschedule"
                      type="checkbox"
                      checked={newBillAutoSchedule}
                      onChange={(e) => setNewBillAutoSchedule(e.target.checked)}
                      className="w-4 h-4 rounded text-pink-500 focus:ring-pink-500 bg-white/5 border-white/20 cursor-pointer"
                    />
                    <label htmlFor="new-bill-autoschedule" className="text-xs text-white/80 select-none cursor-pointer">
                      <span>Auto-schedule this bill for next cycle loop? {isCore && <span className="text-yellow-300 font-semibold">(Core Bill)</span>}</span>
                    </label>
                  </div>
                );
              })()}

              <div className="flex justify-end pt-1">
                <button
                  id="submit-bill-btn"
                  type="submit"
                  className="py-1.5 px-4 bg-gradient-to-r from-pink-500 to-violet-600 hover:opacity-90 rounded-lg text-xs font-black text-white shadow-md cursor-pointer flex items-center gap-1"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  Forge Automated Bill Reminder
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Active Bill Cards Grid */}
        <div className="grid grid-cols-1 gap-2 max-h-72 overflow-y-auto pr-1">
          {bills.map((bill) => {
            const isSelected = selectedBillId === bill.id;
            const isOverdue = new Date(bill.dueDate).getTime() < simulatedTime.getTime();
            const isCore = isNecessaryBill(bill);

            return (
              <div
                id={`bill-card-${bill.id}`}
                key={bill.id}
                onClick={() => setSelectedBillId(bill.id)}
                className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                  isSelected 
                    ? 'bg-white/15 border-yellow-400 shadow-[0_0_12px_rgba(250,204,21,0.2)]' 
                    : 'bg-black/25 border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 bg-white/5 rounded-lg border border-white/10 shrink-0">
                    {getCategoryIcon(bill.category)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white truncate flex items-center gap-1.5">
                      {bill.name}
                      {isOverdue && (
                        <span className="text-[8px] bg-red-500/20 text-red-300 font-bold px-1.5 py-0.2 rounded-full border border-red-500/30 animate-pulse">
                          Overdue
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[10px] text-white/50 mt-1 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-pink-400" />
                        Due: {new Date(bill.dueDate).toLocaleDateString()}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-violet-400" />
                        {new Date(bill.dueDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div className="text-xs font-black text-yellow-400 font-mono">{selectedCountry.symbol}{bill.amount}</div>
                    <div className="text-[8px] font-bold tracking-wider mt-0.5">
                      {bill.autoScheduleNextCycle === false ? (
                        <span className="text-white/40">⏹️ ONE-TIME</span>
                      ) : isCore ? (
                        <span className="text-yellow-300 font-black">🔄 {bill.recurrenceIntervalDays}D CORE</span>
                      ) : (
                        <span className="text-pink-300/80">🔄 {bill.recurrenceIntervalDays}D RENEW</span>
                      )}
                    </div>
                  </div>
                  
                  {/* Delete button for all bills */}
                  <button
                    id={`delete-bill-${bill.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteBill(bill.id, bill.name);
                    }}
                    className="p-1.5 hover:bg-red-500/20 text-white/40 hover:text-red-300 rounded-md transition-colors cursor-pointer shrink-0"
                    title="Remove bill tracker"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Google Pay Checkout Box */}
      <div className="bg-black/30 border border-white/10 rounded-xl p-4 flex flex-col items-center justify-center text-center mt-4">
        <div className="mb-3 w-full">
          <p className="text-[10px] uppercase tracking-wider text-white/40 font-bold">Checkout Destination</p>
          <div className="text-sm font-black text-white mt-0.5 flex items-center gap-1.5 justify-center">
            <span className="shrink-0">{selectedItem.icon}</span>
            <span>{selectedItem.name} • <span className="text-yellow-400 font-mono">{selectedCountry.symbol}{selectedItem.price}</span></span>
          </div>
          <p className="text-[11px] text-white/60 mt-1 max-w-md mx-auto leading-relaxed">
            {selectedItem.description}
          </p>

          {/* Active Bill Schedule Toggle inside checkout box (only if a bill is selected) */}
          {(() => {
            const b = bills.find(bill => bill.id === selectedBillId);
            if (b) {
              const isCore = isNecessaryBill(b);
              return (
                <div className="flex flex-col gap-2 mt-3 items-center">
                  <div className="py-1.5 px-3 bg-white/5 rounded-lg border border-white/5 inline-flex items-center gap-2 max-w-xs mx-auto">
                    <input
                      id="checkout-auto-schedule-toggle"
                      type="checkbox"
                      checked={b.autoScheduleNextCycle !== false}
                      onChange={() => {
                        const currentVal = b.autoScheduleNextCycle !== false;
                        setBills(prev => prev.map(item => {
                          if (item.id === b.id) {
                            return { ...item, autoScheduleNextCycle: !currentVal };
                          }
                          return item;
                        }));
                        onNotify(`🔄 "${b.name}" next cycle scheduling ${!currentVal ? 'ENABLED' : 'DISABLED'}.`);
                      }}
                      className="w-3.5 h-3.5 rounded text-pink-500 focus:ring-pink-500 bg-black/40 border-white/20 cursor-pointer"
                    />
                    <label htmlFor="checkout-auto-schedule-toggle" className="text-[11px] text-white/80 select-none cursor-pointer">
                      <span>Auto-Schedule Next Cycle after Payment? {isCore && <span className="text-yellow-300 font-semibold">(Core Bill)</span>}</span>
                    </label>
                  </div>
                  
                  {/* Custom manual due date editor for selected bill */}
                  <div className="py-1.5 px-3 bg-white/5 rounded-lg border border-white/5 flex items-center gap-2 max-w-xs mx-auto">
                    <label htmlFor="checkout-due-date-picker" className="text-[11px] text-white/60 font-bold uppercase shrink-0">
                      Change Due Date:
                    </label>
                    <input
                      id="checkout-due-date-picker"
                      type="datetime-local"
                      value={b.dueDate}
                      onChange={(e) => {
                        const newVal = e.target.value;
                        if (newVal) {
                          setBills(prev => prev.map(item => {
                            if (item.id === b.id) {
                              return { ...item, dueDate: newVal };
                            }
                            return item;
                          }));
                          
                          // If onUpdateTask is passed, also update the matching task's due date!
                          if (onUpdateTask) {
                            const billTitle = `[BILL] Pay ${b.name} - ${selectedCountry.symbol}${b.amount}`;
                            const matchingTask = tasks.find(t => t.title === billTitle && t.status === 'pending');
                            if (matchingTask) {
                              onUpdateTask(matchingTask.id, { dueDate: newVal });
                            }
                          }
                          
                          onNotify(`📅 Manually adjusted "${b.name}" due date to ${new Date(newVal).toLocaleString()}`);
                        }
                      }}
                      className="bg-black/40 border border-white/10 rounded px-1.5 py-0.5 text-[11px] text-white focus:outline-none focus:border-pink-500 font-bold font-mono"
                    />
                  </div>
                </div>
              );
            }
            return null;
          })()}
        </div>

        {purchaseStatus === 'processing' ? (
          <div className="flex flex-col items-center py-2.5">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-yellow-400 border-t-transparent mb-1.5" />
            <p className="text-xs text-yellow-300 font-bold animate-pulse">Invoking Google Pay Secure Gateway...</p>
          </div>
        ) : purchaseStatus === 'success' ? (
          <div className="bg-green-500/20 border border-green-500/30 text-green-200 text-xs py-2 px-4 rounded-xl flex items-center gap-2 animate-bounce">
            <CheckCircle className="w-4 h-4 text-green-400" />
            <span>Transaction completed successfully via Google Pay!</span>
          </div>
        ) : selectedItem.name === 'No Bill Selected' ? (
          <div className="text-xs text-white/40 py-2">
            Select a billing item above to instantiate a checkout session.
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 w-full max-w-[280px]">
            {/* Real Google Pay Button Integration */}
            <div className="w-full flex justify-center">
              <GooglePayButton
                environment="TEST"
                buttonColor="black"
                buttonType="pay"
                buttonSizeMode="fill"
                style={{ width: '100%', height: '40px' }}
                paymentRequest={{
                  apiVersion: 2,
                  apiVersionMinor: 0,
                  allowedPaymentMethods: [
                    {
                      type: 'CARD',
                      parameters: {
                        allowedAuthMethods: ['PAN_ONLY', 'CRYPTOGRAM_3DS'],
                        allowedCardNetworks: ['AMEX', 'DISCOVER', 'INTERAC', 'JCB', 'MASTERCARD', 'VISA'],
                      },
                      tokenizationSpecification: {
                        type: 'PAYMENT_GATEWAY',
                        parameters: {
                          gateway: 'example',
                          gatewayMerchantId: 'exampleGatewayMerchantId',
                        },
                      },
                    },
                  ],
                  merchantInfo: {
                    merchantId: '12345678901234567890',
                    merchantName: 'Questor Guild Billing Merchant',
                  },
                  transactionInfo: {
                    totalPriceStatus: 'FINAL',
                    totalPriceLabel: 'Total',
                    totalPrice: selectedItem.price,
                    currencyCode: selectedItem.currency,
                    countryCode: selectedCountry.code === 'EU' ? 'DE' : selectedCountry.code,
                  },
                }}
                onLoadPaymentData={handlePaymentSuccess}
                onError={(err) => {
                  console.error('Google Pay Error:', err);
                  onNotify(`❌ Google Pay Error: Checkout interrupted or failed.`);
                }}
              />
            </div>
            <div className="flex items-center gap-1 text-[10px] text-white/40 justify-center">
              <CreditCard className="w-3 h-3" />
              <span>Simulated payment test cards accepted safely</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
