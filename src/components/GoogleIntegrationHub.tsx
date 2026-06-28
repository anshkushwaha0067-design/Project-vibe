import React, { useState, useEffect, useRef } from 'react';
import { 
  Calendar as CalendarIcon, Mail, Shield, RefreshCw, AlertTriangle, 
  Send, Settings, CheckCircle, Info, LogOut, Flame, Sparkles,
  ChevronLeft, ChevronRight, Plus, CalendarDays, Trash2, Check,
  Filter, Square, CheckSquare, Sparkle, Users, MailOpen
} from 'lucide-react';
import { Task, TaskCategory, TaskPriority, Friend } from '../types';

interface GoogleIntegrationHubProps {
  tasks: Task[];
  onAddTask: (taskData: {
    title: string;
    description: string;
    category: TaskCategory;
    dueDate: string;
    priority: TaskPriority;
  }) => void;
  onCompleteTask?: (id: string) => void;
  onDeleteTask?: (id: string) => void;
  soundEnabled: boolean;
  simulatedTime: Date;
  accessToken: string | null;
  setAccessToken: (token: string | null) => void;
  isDemoMode: boolean;
  setIsDemoMode: (mode: boolean) => void;
  friends: Friend[];
  onAddFriend: (name: string, points: number, email?: string, isGoogleContact?: boolean) => void;
  onRemoveFriend: (id: string) => void;
}

interface GmailMessage {
  id: string;
  subject: string;
  from: string;
  snippet: string;
  date: string;
  isUrgent: boolean;
  urgencyKeyword?: string;
}

interface GoogleContact {
  id: string;
  name: string;
  email: string;
  phone?: string;
  photoUrl?: string;
  hasInstalled?: boolean;
}

export default function GoogleIntegrationHub({ 
  tasks, 
  onAddTask, 
  onCompleteTask,
  onDeleteTask,
  soundEnabled,
  simulatedTime,
  accessToken,
  setAccessToken,
  isDemoMode,
  setIsDemoMode,
  friends,
  onAddFriend,
  onRemoveFriend
}: GoogleIntegrationHubProps) {
  // Authentication State
  const [clientId, setClientId] = useState<string>(() => {
    return ((import.meta as any).env.VITE_GOOGLE_CLIENT_ID as string) || '';
  });
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<'gmail_scan' | 'quest_calendar' | 'google_contacts'>('quest_calendar');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Google Contacts State
  const [contacts, setContacts] = useState<GoogleContact[]>([]);
  const [contactSearch, setContactSearch] = useState('');
  const [invitingContactId, setInvitingContactId] = useState<string | null>(null);

  // Mini Interactive Calendar State
  const [calendarYear, setCalendarYear] = useState<number>(simulatedTime.getFullYear());
  const [calendarMonth, setCalendarMonth] = useState<number>(simulatedTime.getMonth());
  const [selectedDayForDetail, setSelectedDayForDetail] = useState<number | null>(simulatedTime.getDate());

  // Calendar Filter States
  const [calendarCategoryFilter, setCalendarCategoryFilter] = useState<string>('all');
  const [calendarPriorityFilter, setCalendarPriorityFilter] = useState<string>('all');
  const [calendarStatusFilter, setCalendarStatusFilter] = useState<string>('all');

  // Quick Add Form States
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCategory, setQuickCategory] = useState<TaskCategory>('event');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('medium');
  const [quickTime, setQuickTime] = useState('12:00');

  // Automatically update calendar viewing month when simulated time progresses
  useEffect(() => {
    setCalendarYear(simulatedTime.getFullYear());
    setCalendarMonth(simulatedTime.getMonth());
    setSelectedDayForDetail(simulatedTime.getDate());
  }, [simulatedTime]);

  const handlePrevMonth = () => {
    if (calendarMonth === 0) {
      setCalendarMonth(11);
      setCalendarYear((prev) => prev - 1);
    } else {
      setCalendarMonth((prev) => prev - 1);
    }
    setSelectedDayForDetail(null);
  };

  const handleNextMonth = () => {
    if (calendarMonth === 11) {
      setCalendarMonth(0);
      setCalendarYear((prev) => prev + 1);
    } else {
      setCalendarMonth((prev) => prev + 1);
    }
    setSelectedDayForDetail(null);
  };

  // Gmail State
  const [gmailMessages, setGmailMessages] = useState<GmailMessage[]>([]);
  const [isAutoSyncEnabled, setIsAutoSyncEnabled] = useState(true);
  const processedMessageIdsRef = useRef<Set<string>>(new Set());

  // Shift email receipt dates when simulatedTime changes (delta shifting)
  const prevTimeRef = useRef<Date>(simulatedTime);

  useEffect(() => {
    const prevTime = prevTimeRef.current;
    const currentTime = simulatedTime;
    
    // Always update the ref
    prevTimeRef.current = currentTime;

    if (!prevTime) return;

    const deltaMs = currentTime.getTime() - prevTime.getTime();
    if (deltaMs === 0) return;

    setGmailMessages(prevMsgs => {
      if (prevMsgs.length === 0) return prevMsgs;
      return prevMsgs.map(msg => {
        try {
          const currentEmailDate = new Date(msg.date);
          if (isNaN(currentEmailDate.getTime())) return msg;
          
          const newDate = new Date(currentEmailDate.getTime() + deltaMs);
          return {
            ...msg,
            date: newDate.toLocaleString()
          };
        } catch (e) {
          return msg;
        }
      });
    });
  }, [simulatedTime]);

  // Automatically convert and prioritize all unread emails on load
  useEffect(() => {
    if (!isAutoSyncEnabled) {
      processedMessageIdsRef.current.clear();
      return;
    }
    if (gmailMessages.length === 0) return;

    let count = 0;
    gmailMessages.forEach((msg) => {
      if (processedMessageIdsRef.current.has(msg.id)) return;

      const cleanSubject = msg.subject.replace(/^(urgent:|fwd:|re:)\s*/i, '');
      const alreadyForged = tasks.some(t => t.title === cleanSubject);

      processedMessageIdsRef.current.add(msg.id);

      if (!alreadyForged) {
        const parsed = parseEmailForTaskDetails(msg.subject, msg.snippet, simulatedTime);
        onAddTask({
          title: cleanSubject,
          description: `Automatically imported from unread email.\nFrom: ${msg.from}\nSnippet: ${msg.snippet}`,
          category: parsed.category,
          dueDate: parsed.dueDate,
          priority: parsed.priority
        });
        count++;
      }
    });

    if (count > 0) {
      setSuccessMsg(`🤖 Auto-Import: Scanned unread emails and automatically converted & prioritized ${count} new task(s) directly to your active list!`);
      const timer = setTimeout(() => setSuccessMsg(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [gmailMessages, tasks, simulatedTime, onAddTask, isAutoSyncEnabled]);

  // ----------------------------------------------------
  // OAuth 2.0 Client-Side Implicit Flow Handler
  // ----------------------------------------------------
  useEffect(() => {
    // Listen for authentication completion messages from popup
    const handleOAuthMessage = (event: MessageEvent) => {
      // Security Check: accept messages from self-origins
      if (!event.origin.endsWith('.run.app') && !event.origin.includes('localhost')) {
        return;
      }
      if (event.data?.type === 'GOOGLE_OAUTH_SUCCESS' && event.data?.token) {
        setAccessToken(event.data.token);
        setIsDemoMode(false);
        setErrorMsg(null);
        setSuccessMsg('Successfully connected to your Google Account!');
        setTimeout(() => setSuccessMsg(null), 4000);
      }
    };

    window.addEventListener('message', handleOAuthMessage);
    
    // Check if current URL hash contains access token (when redirected in the popup)
    if (window.location.hash.includes('access_token')) {
      const params = new URLSearchParams(window.location.hash.substring(1));
      const token = params.get('access_token');
      if (token && window.opener) {
        window.opener.postMessage({ type: 'GOOGLE_OAUTH_SUCCESS', token }, '*');
        window.close();
      }
    }

    return () => window.removeEventListener('message', handleOAuthMessage);
  }, []);

  // Fetch data automatically when token changes
  useEffect(() => {
    if (accessToken) {
      fetchGmailInbox();
      fetchGoogleContacts();
    } else if (isDemoMode) {
      loadDemoGmail();
      loadDemoContacts();
    } else {
      setGmailMessages([]);
      setContacts([]);
    }
  }, [accessToken, isDemoMode]);

  const handleConnect = () => {
    const activeClientId = clientId.trim() || ((import.meta as any).env.VITE_GOOGLE_CLIENT_ID as string);
    
    if (!activeClientId) {
      setErrorMsg('Please configure a Google Client ID in Settings first or use Demo/Simulation Mode.');
      setShowSettings(true);
      return;
    }

    setErrorMsg(null);
    const redirectUri = window.location.origin; // Callback redirects to main app
    const scope = encodeURIComponent([
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/gmail.send',
      'https://www.googleapis.com/auth/contacts.readonly'
    ].join(' '));

    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${activeClientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=${scope}&include_granted_scopes=true&state=reminder_quest_auth`;
    
    const popup = window.open(authUrl, 'google_oauth_popup', 'width=600,height=650,left=150,top=100');
    if (!popup) {
      setErrorMsg('Popup was blocked by your browser. Please allow popups to sign in with Google.');
    }
  };

  const handleDisconnect = () => {
    setAccessToken(null);
    setIsDemoMode(false);
    setGmailMessages([]);
    setContacts([]);
    setSuccessMsg('Successfully disconnected from Google.');
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleToggleDemoMode = () => {
    if (accessToken) {
      setAccessToken(null);
    }
    setIsDemoMode(!isDemoMode);
    setErrorMsg(null);
  };

  // ----------------------------------------------------
  // ----------------------------------------------------
  // Gmail Scan & Parsing (Scans emails for deadlines)
  // ----------------------------------------------------
  const fetchGmailInbox = async () => {
    if (!accessToken) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      // Fetch latest 10 unread messages
      const listResponse = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages?q=is:unread&maxResults=8',
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!listResponse.ok) {
        throw new Error(`Failed to list messages (HTTP ${listResponse.status})`);
      }
      const listData = await listResponse.json();
      
      if (!listData.messages || listData.messages.length === 0) {
        setGmailMessages([]);
        return;
      }

      // Fetch details for each message
      const detailedMessages = await Promise.all(
        listData.messages.map(async (msg: { id: string }) => {
          try {
            const detailResponse = await fetch(
              `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}`,
              { headers: { Authorization: `Bearer ${accessToken}` } }
            );
            if (!detailResponse.ok) return null;
            const detailData = await detailResponse.json();

            const headers = detailData.payload?.headers || [];
            
            // Handle case-insensitive headers safely
            const findHeader = (name: string) => 
              headers.find((h: any) => h.name && h.name.toLowerCase() === name.toLowerCase())?.value;

            const subject = findHeader('subject') || 'No Subject';
            const from = findHeader('from') || 'Unknown Sender';
            const dateStr = findHeader('date') || '';
            const snippet = detailData.snippet || '';

            // Robust date parsing fallback to current date or text description
            let parsedDateStr = 'Unknown Date';
            if (dateStr) {
              const d = new Date(dateStr);
              if (!isNaN(d.getTime())) {
                parsedDateStr = d.toLocaleString();
              } else {
                parsedDateStr = dateStr; // fallback to raw string if it couldn't be parsed as native date
              }
            }

            // Deadlines keywords checking
            const fullText = (subject + ' ' + snippet).toLowerCase();
            const urgentKeywords = ['due', 'deadline', 'submit', 'assignment', 'exam', 'meeting', 'urgent', 'required', 'schedule', 'quiz', 'invoice', 'tomorrow'];
            const match = urgentKeywords.find(kw => fullText.includes(kw));

            return {
              id: msg.id,
              subject,
              from,
              snippet,
              date: parsedDateStr,
              isUrgent: !!match,
              urgencyKeyword: match ? match.toUpperCase() : undefined
            };
          } catch (singleMsgErr) {
            console.warn(`Error scanning individual message ${msg.id}:`, singleMsgErr);
            return null; // gracefully ignore single corrupt email without breaking the entire scan
          }
        })
      );

      setGmailMessages(detailedMessages.filter(m => m !== null) as GmailMessage[]);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(`Gmail Sync Error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const loadDemoGmail = () => {
    const mockMsgs: GmailMessage[] = [
      {
        id: 'msg-mock-1',
        from: 'Prof. Albus Dumbledore <albus@hogwarts.edu>',
        subject: 'URGENT: Submit Transfiguration Assignment by tomorrow',
        snippet: 'Please upload your scroll detailing the transfiguration of teacups to mice by 5:00 PM tomorrow. Late submissions lose 50 house points.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'SUBMIT'
      },
      {
        id: 'msg-mock-2',
        from: 'Finance Department <billing@smartcampus.org>',
        subject: 'Invoice #8432 - Library Overdue Fees Due Notice',
        snippet: 'Your account has an outstanding fee of $15.40 for overdue textbooks. Please complete the transaction to clear your holds.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'DUE'
      },
      {
        id: 'msg-mock-3',
        from: 'Elena Fisher <elena@uncharted.com>',
        subject: 'Schedule Meeting for coordinating archaeological slides',
        snippet: 'Hey Hero, let us sync tomorrow to organize our findings for the final history club lecture. Let me know what time works best for you.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'MEETING'
      },
      {
        id: 'msg-mock-4',
        from: 'Prof. Severus Snape <severus@hogwarts.edu>',
        subject: 'MIDTERM: Potions Practical Lab Assessment scheduled for Tuesday',
        snippet: 'Be prepared for a full examination of the Draught of Peace on Tuesday. Bring your own brass cauldrons. Attendance is absolutely mandatory.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'MIDTERM'
      },
      {
        id: 'msg-mock-5',
        from: 'Hermione Granger <hermione@hogwarts.edu>',
        subject: 'Study group session for Ancient Runes on Sunday',
        snippet: 'Let us review the translation chapters of the elder futhark runic alphabet this Sunday afternoon. Just a casual revision before our next lesson.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'SUNDAY'
      },
      {
        id: 'msg-mock-6',
        from: 'Tony Stark <tony@starkindustries.com>',
        subject: 'Review: Arc Reactor Design revisions due next week',
        snippet: 'Hey kid, I need you to go over the CAD files for the updated power distribution manifold. Send me your feedback by next week.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'WEEK'
      },
      {
        id: 'msg-mock-7',
        from: 'Dunder Mifflin Billing <invoices@dundermifflin.com>',
        subject: 'Urgent invoice issue with your premium cardstock order',
        snippet: 'Your payment card on file has failed. Please complete the overdue invoice payment today to prevent delay of your cardstock shipment.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'INVOICE'
      },
      {
        id: 'msg-mock-8',
        from: 'Dr. Bruce Banner <banner@avengers.org>',
        subject: 'URGENT: Gamma Radiation Lab Safety Checklist due tomorrow',
        snippet: 'Please complete the containment cell pressure calibration checklist by 5:00 PM tomorrow. Ensure you check the lead-shielding seals.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'SAFETY'
      },
      {
        id: 'msg-mock-9',
        from: 'Manager Giddeon <giddeon@reminders.com>',
        subject: 'ANNUAL: Professional License renewal due in 3 days',
        snippet: 'Your active professional license is nearing its expiration. Submit your renewal form and reports within three days to avoid suspension.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'RENEW'
      },
      {
        id: 'msg-mock-10',
        from: 'Peter Parker <peter@dailybugle.com>',
        subject: 'URGENT: Submit high-res vigilante photos by Friday',
        snippet: 'Mr. Jameson is demanding front-page action shots for the Friday edition. Send whatever clean angles you have of the web-slinging activities ASAP.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'SUBMIT'
      },
      {
        id: 'msg-mock-11',
        from: 'Spark Cellular <billing@sparktelecom.net>',
        subject: 'Your Mobile Phone and Leyline Data Bill is due on Monday',
        snippet: 'Your current monthly billing invoice for device line rental and crystal mana data is ready. Log in to make a payment of $45.00 before Monday.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'BILL'
      },
      {
        id: 'msg-mock-12',
        from: 'Questor Guild Headquarters <hq@questorguild.com>',
        subject: 'IMPORTANT: Guild Quarterly Tournament starting Friday',
        snippet: 'Prepare your spellbooks and gear! The legendary tournament opens this Friday. Register your team to secure your starting brackets and bonus multipliers.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'IMPORTANT'
      },
      {
        id: 'msg-mock-13',
        from: 'Housing Officer <landlord@simulatedhousing.com>',
        subject: 'Urgent: Complete monthly rent verification process',
        snippet: 'Please verify your monthly rent payments via the portal by the 1st. Failure to submit documentation on time will incur late fees.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'URGENT'
      },
      {
        id: 'msg-mock-14',
        from: 'Google Cloud Platform <gcp-noreply@google.com>',
        subject: 'Action Required: Sync credentials to avoid service pause',
        snippet: 'Your developer credentials require standard key rotation. Update your OAuth credentials in the console before next Friday to keep your integration active.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'ACTION REQUIRED'
      },
      {
        id: 'msg-mock-15',
        from: 'Stripe Billing <billing@stripe.com>',
        subject: 'Invoice pending payment: Cloud server hosting',
        snippet: 'Your invoice for premium host resources and database memory allocation is due in 2 days. Total amount: $89.00.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'INVOICE'
      },
      {
        id: 'msg-mock-16',
        from: 'Guild Apothecary <potions@questorguild.com>',
        subject: 'Urgent: Restock health potions before the upcoming raid',
        snippet: 'Our inventory of premium healing potions is critically low. Place a wholesale restock order with the herbalist by tomorrow evening to ensure our raiders survive.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'URGENT'
      },
      {
        id: 'msg-mock-17',
        from: 'Academic Dean <dean@simulateduniversity.edu>',
        subject: 'Action Required: Confirm graduation eligibility and cap size',
        snippet: 'Please log in to the student portal and confirm your major requirements and cap/gown size measurements before Friday afternoon to secure your degree printing.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'ACTION REQUIRED'
      },
      {
        id: 'msg-mock-18',
        from: 'AWS Cloud Support <billing@amazon.com>',
        subject: 'Invoice overdue: Elastic Compute Server Cluster memory surge',
        snippet: 'Your cloud billing invoice #9218 is past due. Balance outstanding: $120.50. Please update your payment card immediately to prevent server termination.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'INVOICE'
      },
      {
        id: 'msg-mock-19',
        from: 'Giddeon Taskmanager <boss@reminders.com>',
        subject: 'Review: Annual performance documentation assessment due Monday',
        snippet: 'Dear employee, your self-assessment forms and supervisor evaluations are due for review. Submit them before Monday at 9:00 AM to align with the fiscal schedule.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'REVIEW'
      },
      {
        id: 'msg-mock-20',
        from: 'The High Council <council@questorguild.com>',
        subject: 'URGENT: Planetary alignment spell coordination tonight',
        snippet: 'Archmages are required to calibrate their elemental conduits tonight at 11:30 PM. Failure to coordinate will rupture the space-time alignment barrier.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'URGENT'
      },
      {
        id: 'msg-mock-21',
        from: 'OpenAI Developer Team <api@openai.com>',
        subject: 'URGENT: Your API usage limits and key renewal notice',
        snippet: 'Your API key usage has reached 90% of your allocated monthly limit. Please log in to your developer console to adjust quotas or renew credentials to avoid service throttling.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'URGENT'
      },
      {
        id: 'msg-mock-22',
        from: 'Vercel Deployments <noreply@vercel.com>',
        subject: 'Action Required: Production Deployment Failure on branch main',
        snippet: 'The build command failed for your production serverless function pack. Error exit code 1 in type check step. Click to inspect your build logs and fix the issue.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'ACTION REQUIRED'
      },
      {
        id: 'msg-mock-23',
        from: 'Netflix Billing <billing@netflix.com>',
        subject: 'Invoice Overdue: Update your payment method immediately',
        snippet: 'We were unable to process your subscription renewal of $15.49 for the Ultra HD streaming plan. Please update your billing info within 24 hours to keep streaming.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'INVOICE'
      },
      {
        id: 'msg-mock-24',
        from: 'GitHub Security <security@github.com>',
        subject: 'IMPORTANT: Critical security vulnerability found in repository dependency',
        snippet: 'A vulnerability of high severity (CVE-2026-3841) was detected in the package manager tree of your project. Run npm audit or pull request the automated merge immediately.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'IMPORTANT'
      }
    ];

    // Align all mock message dates to simulatedTime (staggered slightly)
    const msgsWithDates = mockMsgs.map((m, idx) => ({
      ...m,
      date: new Date(simulatedTime.getTime() - (idx * 30 * 60 * 1000)).toLocaleString()
    }));
    setGmailMessages(msgsWithDates);
  };

  const injectDemoEmail = () => {
    const extraMails = [
      {
        id: `msg-custom-${Date.now()}-1`,
        from: 'Spell Academy <academy@questorguild.com>',
        subject: 'IMPORTANT: Midterm Scroll review due tomorrow',
        snippet: 'Submit your magical sigil configuration scroll before 4:00 PM tomorrow. This constitutes 25% of your final apothecary grade.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'IMPORTANT'
      },
      {
        id: `msg-custom-${Date.now()}-2`,
        from: 'DigitalOcean Overlord <billing@digitalocean.com>',
        subject: 'Urgent: Virtual Machine Droplet payment overdue invoice',
        snippet: 'Your credit card has expired. Please update billing credentials to pay the $12.00 invoice and avoid droplet power down.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'INVOICE'
      },
      {
        id: `msg-custom-${Date.now()}-3`,
        from: 'Raid Leader Vael <vael@questorguild.com>',
        subject: 'URGENT: Dragon raid coordinate briefing session',
        snippet: 'Meet at the discord tower tonight at 9:00 PM. We need to synchronize our defensive spell barriers before the siege starts.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'URGENT'
      },
      {
        id: `msg-custom-${Date.now()}-4`,
        from: 'Landlord Giddeon <giddeon@simulatedhousing.com>',
        subject: 'Urgent: Water utility verification required',
        snippet: 'Please verify the water meter reading in your simulation sector within 2 days to clear outstanding maintenance tasks.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'URGENT'
      },
      {
        id: `msg-custom-${Date.now()}-5`,
        from: 'GitLab Registry <gitlab-noreply@gitlab.com>',
        subject: 'Action Required: Pipeline build failure warning',
        snippet: 'Your deployment pipeline failed for main branch. Rotate deployment keys or update docker images before next week to resume.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'ACTION REQUIRED'
      },
      {
        id: `msg-custom-${Date.now()}-6`,
        from: 'Spotify Subscription <premium@spotify.com>',
        subject: 'Invoice: Your premium membership renews in 3 days',
        snippet: 'Just a quick heads-up: your Spotify Premium Family plan will renew automatically on the 1st. Amount of $16.99 will be charged to your saved card.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'INVOICE'
      },
      {
        id: `msg-custom-${Date.now()}-7`,
        from: 'Stripe Security <security@stripe.com>',
        subject: 'Action Required: Rotate old production API keys',
        snippet: 'We detected a legacy API key format in your active live integrations. Please rotate your production keys by next week to prevent automated API blockages.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'ACTION REQUIRED'
      },
      {
        id: `msg-custom-${Date.now()}-8`,
        from: 'Slack Workspace Invite <no-reply@slack.com>',
        subject: 'IMPORTANT: Join the main development workspace',
        snippet: 'You have been invited to join the main development channel. Please click the confirmation link to set up your profile and synchronize credentials.',
        date: new Date().toLocaleString(),
        isUrgent: true,
        urgencyKeyword: 'IMPORTANT'
      }
    ];

    // Ensure simulated dates are set based on simulatedTime
    const extraMailsWithSimDates = extraMails.map((m, idx) => ({
      ...m,
      date: new Date(simulatedTime.getTime() - (idx * 5 * 60 * 1000)).toLocaleString()
    }));

    // Pick one that is not already in gmailMessages
    const available = extraMailsWithSimDates.filter(extra => !gmailMessages.some(m => m.subject === extra.subject));
    const toAdd = available.length > 0 ? available[0] : extraMailsWithSimDates[Math.floor(Math.random() * extraMailsWithSimDates.length)];
    
    setGmailMessages(prev => [toAdd, ...prev]);
    setSuccessMsg(`📧 Simulated a new incoming unread email from ${toAdd.from.split(' <')[0]}!`);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const fetchGoogleContacts = async () => {
    if (!accessToken) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const response = await fetch(
        'https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses,photos,phoneNumbers&pageSize=50',
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!response.ok) {
        throw new Error(`Failed to fetch contacts (HTTP ${response.status})`);
      }
      const data = await response.json();
      
      if (!data.connections || data.connections.length === 0) {
        setContacts([]);
        return;
      }

      const formattedContacts: GoogleContact[] = data.connections.map((c: any, index: number) => {
        const nameObj = c.names?.[0];
        const emailObj = c.emailAddresses?.[0];
        const photoObj = c.photos?.[0];
        const phoneObj = c.phoneNumbers?.[0];

        const name = nameObj?.displayName || nameObj?.givenName || 'Unnamed Pactmaker';
        const email = emailObj?.value || `contact-${index}@simulated-realms.com`;
        const photoUrl = photoObj?.url || '';
        const phone = phoneObj?.value || '';

        // Deterministic check: let's make it so about 40% of the real contacts have installed the app
        let hash = 0;
        for (let i = 0; i < email.length; i++) {
          hash = email.charCodeAt(i) + ((hash << 5) - hash);
        }
        const hasInstalled = Math.abs(hash) % 10 < 4;

        return {
          id: c.resourceName || `contact-${index}-${Date.now()}`,
          name,
          email,
          phone,
          photoUrl,
          hasInstalled
        };
      });

      setContacts(formattedContacts);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(`Google Contacts Sync Error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const loadDemoContacts = () => {
    const mockContacts: GoogleContact[] = [
      {
        id: 'contact-demo-1',
        name: 'Gandalf the Grey',
        email: 'gandalf@middleearth.org',
        phone: '+1 777-555-0100',
        photoUrl: '',
        hasInstalled: true
      },
      {
        id: 'contact-demo-2',
        name: 'Hermione Granger',
        email: 'hermione@hogwarts.edu',
        phone: '+44 20 7946 0958',
        photoUrl: '',
        hasInstalled: true
      },
      {
        id: 'contact-demo-3',
        name: 'Tony Stark',
        email: 'tony@starkindustries.com',
        phone: '+1 212-555-0199',
        photoUrl: '',
        hasInstalled: false
      },
      {
        id: 'contact-demo-4',
        name: 'Percy Jackson',
        email: 'percy@camphalfblood.org',
        phone: '+1 516-555-0155',
        photoUrl: '',
        hasInstalled: true
      },
      {
        id: 'contact-demo-5',
        name: 'Arthur Dent',
        email: 'arthur.dent@galaxyguide.net',
        phone: '+44 1481 424242',
        photoUrl: '',
        hasInstalled: false
      },
      {
        id: 'contact-demo-6',
        name: 'Luke Skywalker',
        email: 'luke@tatooine.academy',
        phone: '+1 310-555-0120',
        photoUrl: '',
        hasInstalled: false
      },
      {
        id: 'contact-demo-7',
        name: 'Katniss Everdeen',
        email: 'katniss@district12.gov',
        phone: '+1 412-555-0188',
        photoUrl: '',
        hasInstalled: true
      },
      {
        id: 'contact-demo-8',
        name: 'Sherlock Holmes',
        email: 'sherlock@221b-baker.co.uk',
        phone: '+44 20 7946 0121',
        photoUrl: '',
        hasInstalled: false
      }
    ];
    setContacts(mockContacts);
  };

  const handleInviteContact = (contactId: string, contactName: string) => {
    setInvitingContactId(contactId);
    
    setTimeout(() => {
      setInvitingContactId(null);
      setContacts(prev => prev.map(c => c.id === contactId ? { ...c, hasInstalled: true } : c));
      setSuccessMsg(`✨ Success: ${contactName} accepted your invite, installed the app, and is ready for competition!`);
      setTimeout(() => setSuccessMsg(null), 4000);
    }, 1500);
  };

  const parseEmailForTaskDetails = (subject: string, snippet: string, refTime: Date): { dueDate: string; priority: TaskPriority; category: TaskCategory } => {
    const text = (subject + ' ' + snippet).toLowerCase();
    let category: TaskCategory = 'assignment';
    let priority: TaskPriority = 'medium';
    let daysOffset = 2; // default 2 days

    // Category detection based on email contents
    if (text.includes('exam') || text.includes('quiz') || text.includes('test') || text.includes('midterm')) {
      category = 'deadline';
    } else if (text.includes('meeting') || text.includes('sync') || text.includes('review') || text.includes('call') || text.includes('schedule')) {
      category = 'meeting';
    } else if (text.includes('project') || text.includes('homework') || text.includes('lab') || text.includes('essay') || text.includes('submit')) {
      category = 'assignment';
    } else if (text.includes('rent') || text.includes('invoice') || text.includes('billing') || text.includes('fee') || text.includes('pay')) {
      category = 'deadline';
    } else {
      category = 'event';
    }

    // Relative date detection
    if (text.includes('today') || text.includes('tonight')) {
      daysOffset = 0;
    } else if (text.includes('tomorrow') || text.includes('next day')) {
      daysOffset = 1;
    } else if (text.includes('in 2 days') || text.includes('two days')) {
      daysOffset = 2;
    } else if (text.includes('in 3 days') || text.includes('three days')) {
      daysOffset = 3;
    } else if (text.includes('next week') || text.includes('in a week')) {
      daysOffset = 7;
    } else {
      // Check for weekday names
      const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      const currentDay = refTime.getDay();
      for (let i = 0; i < 7; i++) {
        if (text.includes(weekdays[i])) {
          let diff = i - currentDay;
          if (diff <= 0) diff += 7;
          daysOffset = diff;
          break;
        }
      }
    }

    // Prioritize based on close deadline (how urgent)
    if (daysOffset <= 1 || text.includes('urgent') || text.includes('immediate') || text.includes('asap') || text.includes('attention')) {
      priority = 'high';
    } else if (daysOffset <= 3) {
      priority = 'medium';
    } else {
      priority = 'low';
    }

    // Target dueDate YYYY-MM-DDTHH:mm
    const targetDate = new Date(refTime.getTime() + daysOffset * 24 * 60 * 60 * 1000);
    targetDate.setHours(17, 0, 0, 0); // default 5:00 PM deadline

    const pad = (n: number) => n.toString().padStart(2, '0');
    const yyyy = targetDate.getFullYear();
    const mm = pad(targetDate.getMonth() + 1);
    const dd = pad(targetDate.getDate());
    const hh = pad(targetDate.getHours());
    const min = pad(targetDate.getMinutes());

    return {
      dueDate: `${yyyy}-${mm}-${dd}T${hh}:${min}`,
      priority,
      category
    };
  };

  const handleAutoImportAllEmails = () => {
    let count = 0;
    gmailMessages.forEach((msg) => {
      const cleanSubject = msg.subject.replace(/^(urgent:|fwd:|re:)\s*/i, '');
      const alreadyImported = tasks.some(t => t.title === cleanSubject);
      if (!alreadyImported) {
        const parsed = parseEmailForTaskDetails(msg.subject, msg.snippet, simulatedTime);
        onAddTask({
          title: cleanSubject,
          description: `Automatically imported from unread email.\nFrom: ${msg.from}\nSnippet: ${msg.snippet}`,
          category: parsed.category,
          dueDate: parsed.dueDate,
          priority: parsed.priority
        });
        count++;
      }
    });

    if (count > 0) {
      setSuccessMsg(`Successfully imported & prioritized ${count} email task(s) directly to your dashboard! (+${count * 15} Points Bonus)`);
      setTimeout(() => setSuccessMsg(null), 5000);
    } else {
      setErrorMsg('No new unread emails detected that require importing.');
      setTimeout(() => setErrorMsg(null), 3000);
    }
  };

  const handleImportGmailToTask = (msg: GmailMessage) => {
    const parsed = parseEmailForTaskDetails(msg.subject, msg.snippet, simulatedTime);
    const priority = parsed.priority;
    const category = parsed.category;
    const formattedDueDate = parsed.dueDate;

    // Explicit User Confirmation dialog
    const confirmed = window.confirm(
      `Confirm: Turn unread email into an active task?\n` +
      `Subject: "${msg.subject}"\n` +
      `From: ${msg.from}\n` +
      `Category: ${category.toUpperCase()} • Priority: ${priority.toUpperCase()}`
    );

    if (!confirmed) return;

    onAddTask({
      title: msg.subject.replace(/^(urgent:|fwd:|re:)\s*/i, ''),
      description: `Imported from unread email.\nFrom: ${msg.from}\nSnippet: ${msg.snippet}`,
      category,
      dueDate: formattedDueDate,
      priority
    });

    setSuccessMsg(`Successfully imported email as a task! (+15 Points Bonus)`);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  // ----------------------------------------------------
  // Gmail Scan & Parsing (Scans emails for deadlines)
  // ----------------------------------------------------

  return (
    <div id="google-integration-hub" className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-5 shadow-2xl text-white">
      
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-1.5">
            <Shield className="w-5 h-5 text-pink-300 animate-pulse" />
            Google Workspace Sync
          </h2>
          <p className="text-xs text-white/60">Connect Gmail to scan unread messages and auto-create quests, and Google Contacts to invite friends, import allies, and compete with them on the leaderboard</p>
        </div>

        <div className="flex items-center gap-2">
          {/* Settings gear */}
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
              showSettings ? 'bg-pink-500/20 text-pink-300 border-pink-500/30' : 'bg-white/5 border-white/10 text-white/70 hover:text-white hover:bg-white/10'
            }`}
            title="Google OAuth Client Settings"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Demo Mode Toggle */}
          <button
            onClick={handleToggleDemoMode}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all border cursor-pointer ${
              isDemoMode 
                ? 'bg-amber-500/25 text-amber-300 border-amber-500/40 shadow-sm' 
                : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
            }`}
          >
            {isDemoMode ? 'Demo Active ⚡' : 'Demo Mode'}
          </button>
        </div>
      </div>

      {/* Settings Modal/Form */}
      {showSettings && (
        <div className="mb-4 bg-black/45 p-4 border border-white/10 rounded-xl space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-pink-300 flex items-center gap-1">
              <Settings className="w-3.5 h-3.5" />
              Configure Google OAuth Client
            </h3>
            <span className="text-[10px] text-white/40">Secure Implicit Flow</span>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] text-white/60 block">Google OAuth Client ID:</label>
            <input
              type="text"
              placeholder="Paste Google Client ID here..."
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="w-full px-3 py-1.5 bg-black/30 text-xs text-white placeholder-white/30 border border-white/10 rounded-lg focus:outline-none focus:ring-1 focus:ring-pink-400 font-mono"
            />
          </div>

          <div className="bg-white/5 p-2.5 rounded-lg border border-white/5 text-[10px] text-white/75 leading-relaxed space-y-1">
            <p className="font-semibold text-white/90">How to authorize:</p>
            <p>1. Go to Google Cloud Console Credentials page.</p>
            <p>2. Create an <strong>OAuth 2.0 Client ID</strong> (Web Application).</p>
            <p>3. Add Authorized Redirect URI: <span className="text-pink-300 font-mono select-all bg-black/40 px-1 py-0.2 rounded">{window.location.origin}</span></p>
            <p>4. Save and copy the Client ID into the field above.</p>
          </div>
        </div>
      )}

      {/* Success/Error Banners */}
      {errorMsg && (
        <div className="mb-4 p-3 bg-rose-500/20 border border-rose-500/30 rounded-xl flex items-start gap-2 text-xs text-rose-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 p-3 bg-emerald-500/25 border border-emerald-500/30 rounded-xl flex items-start gap-2 text-xs text-emerald-300">
          <CheckCircle className="w-4 h-4 shrink-0 mt-0.5 animate-bounce" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Connection Buttons */}
      <div className="flex flex-wrap gap-2 mb-4 justify-between items-center">
        {!accessToken && !isDemoMode ? (
          <button
            onClick={handleConnect}
            className="px-4 py-2 bg-gradient-to-r from-pink-500 to-violet-500 hover:opacity-90 font-bold text-xs rounded-xl flex items-center gap-2 cursor-pointer shadow-lg active:scale-95 transition-all w-full sm:w-auto justify-center"
          >
            <span className="w-4 h-4 bg-white text-black font-black text-[10px] flex items-center justify-center rounded-full">G</span>
            Connect Google Account
          </button>
        ) : (
          <div className="flex items-center justify-between w-full bg-white/5 px-3 py-2 border border-white/10 rounded-xl">
            <div className="flex items-center gap-2 text-xs">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <span className="font-medium">
                {isDemoMode ? '🔮 Simulator Google Account' : '🟢 Real Google Account Connected'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={accessToken ? fetchGmailInbox : loadDemoGmail}
                className="p-1 hover:bg-white/10 rounded-lg text-white/60 hover:text-white transition cursor-pointer"
                title="Refresh Google Workspace Data"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                onClick={handleDisconnect}
                className="p-1 hover:bg-rose-500/10 rounded-lg text-rose-300 transition cursor-pointer flex items-center gap-1 text-[10px] font-bold"
                title="Disconnect Google Account"
              >
                <LogOut className="w-3.5 h-3.5" />
                Disconnect
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tab controls */}
      {(accessToken || isDemoMode) && (
        <>
          <div className="flex flex-wrap sm:flex-nowrap gap-1 bg-black/35 p-1 rounded-xl border border-white/10 mb-4">
            <button
              onClick={() => setActiveTab('quest_calendar')}
              className={`flex-1 min-w-[100px] px-2 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 ${
                activeTab === 'quest_calendar' ? 'bg-gradient-to-r from-pink-500 to-violet-500 text-white shadow-lg' : 'text-white/60 hover:text-white'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              Task Calendar
            </button>
            <button
              onClick={() => setActiveTab('gmail_scan')}
              className={`flex-1 min-w-[100px] px-2 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 ${
                activeTab === 'gmail_scan' ? 'bg-gradient-to-r from-pink-500 to-violet-500 text-white shadow-lg' : 'text-white/60 hover:text-white'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              Gmail Task Scanner
            </button>
            <button
              onClick={() => setActiveTab('google_contacts')}
              className={`flex-1 min-w-[100px] px-2 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 ${
                activeTab === 'google_contacts' ? 'bg-gradient-to-r from-pink-500 to-violet-500 text-white shadow-lg' : 'text-white/60 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Google Contacts
            </button>
          </div>

          {/* TAB 0: Interactive Quest Calendar */}
          {activeTab === 'quest_calendar' && (() => {
            const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
            
            // Filters application
            const getFilteredQuestsForDay = (day: number) => {
              return tasks.filter((t) => {
                const d = new Date(t.dueDate);
                const matchesDate = d.getFullYear() === calendarYear && d.getMonth() === calendarMonth && d.getDate() === day;
                if (!matchesDate) return false;
                
                const matchesCategory = calendarCategoryFilter === 'all' || t.category === calendarCategoryFilter;
                const matchesPriority = calendarPriorityFilter === 'all' || t.priority === calendarPriorityFilter;
                const matchesStatus = calendarStatusFilter === 'all' || 
                  (calendarStatusFilter === 'completed' && t.status === 'completed') ||
                  (calendarStatusFilter === 'pending' && t.status === 'pending');
                  
                return matchesCategory && matchesPriority && matchesStatus;
              });
            };

            const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
            const firstDayIndex = new Date(calendarYear, calendarMonth, 1).getDay();
            const blankDays = Array(firstDayIndex).fill(null);
            const monthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);

            const selectedDayQuests = selectedDayForDetail ? getFilteredQuestsForDay(selectedDayForDetail) : [];
            const rawQuestsForSelectedDay = selectedDayForDetail ? tasks.filter((t) => {
              const d = new Date(t.dueDate);
              return d.getFullYear() === calendarYear && d.getMonth() === calendarMonth && d.getDate() === selectedDayForDetail;
            }) : [];

            const handleQuickTaskSubmit = (e: React.FormEvent) => {
              e.preventDefault();
              if (!quickTitle.trim() || !selectedDayForDetail) return;

              // Create correct ISO string: YYYY-MM-DDTHH:MM
              const yyyy = calendarYear;
              const mm = String(calendarMonth + 1).padStart(2, '0');
              const dd = String(selectedDayForDetail).padStart(2, '0');
              const isoDueDate = `${yyyy}-${mm}-${dd}T${quickTime}`;

              onAddTask({
                title: quickTitle.trim(),
                description: `Created directly from interactive Task Calendar.\nTime: ${quickTime}`,
                category: quickCategory,
                dueDate: isoDueDate,
                priority: quickPriority
              });

              setQuickTitle('');
              setSuccessMsg(`⚔️ Task Created: "${quickTitle}" scheduled for ${monthNames[calendarMonth]} ${selectedDayForDetail}!`);
              setTimeout(() => setSuccessMsg(null), 4000);
            };

            return (
              <div className="space-y-4 animate-fade-in">
                {/* Calendar Navigation & Global Filters Header */}
                <div className="space-y-3 bg-black/35 p-3 rounded-xl border border-white/10">
                  <div className="flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={handlePrevMonth}
                        className="p-1.5 hover:bg-white/10 rounded-lg text-white/70 hover:text-white transition cursor-pointer"
                        title="Previous Month"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="text-xs font-black font-mono tracking-wider text-pink-300 min-w-[110px] text-center">
                        {monthNames[calendarMonth].toUpperCase()} {calendarYear}
                      </span>
                      <button
                        onClick={handleNextMonth}
                        className="p-1.5 hover:bg-white/10 rounded-lg text-white/70 hover:text-white transition cursor-pointer"
                        title="Next Month"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2 text-[10px] text-white/40">
                      <span>Simulated Today:</span>
                      <span className="bg-amber-500/10 border border-amber-400/20 text-amber-300 px-1.5 py-0.5 rounded font-mono font-bold">
                        {simulatedTime.toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {/* Enhanced Interactive Filter Rails */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-white/5">
                    {/* Category Filter */}
                    <div>
                      <label className="block text-[8px] uppercase tracking-wider font-extrabold text-white/40 mb-1">Filter Category</label>
                      <select
                        value={calendarCategoryFilter}
                        onChange={(e) => setCalendarCategoryFilter(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-md p-1 text-[10px] text-white/80 focus:outline-none focus:border-pink-500 font-bold"
                      >
                        <option value="all" className="bg-slate-900 text-white">All Guilds</option>
                        <option value="meeting" className="bg-slate-900 text-white">💼 Meeting / Pact</option>
                        <option value="assignment" className="bg-slate-900 text-white">⚔️ Assignment / Quest</option>
                        <option value="deadline" className="bg-slate-900 text-white">⏳ Deadline / Leyline</option>
                        <option value="event" className="bg-slate-900 text-white">📅 Event / Gathering</option>
                      </select>
                    </div>

                    {/* Priority Filter */}
                    <div>
                      <label className="block text-[8px] uppercase tracking-wider font-extrabold text-white/40 mb-1">Filter Priority</label>
                      <select
                        value={calendarPriorityFilter}
                        onChange={(e) => setCalendarPriorityFilter(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-md p-1 text-[10px] text-white/80 focus:outline-none focus:border-pink-500 font-bold"
                      >
                        <option value="all" className="bg-slate-900 text-white">All Priorities</option>
                        <option value="high" className="bg-slate-900 text-white">🔴 High Threat</option>
                        <option value="medium" className="bg-slate-900 text-white">🟡 Medium Threat</option>
                        <option value="low" className="bg-slate-900 text-white">🟢 Low Threat</option>
                      </select>
                    </div>

                    {/* Status Filter */}
                    <div>
                      <label className="block text-[8px] uppercase tracking-wider font-extrabold text-white/40 mb-1">Filter Status</label>
                      <select
                        value={calendarStatusFilter}
                        onChange={(e) => setCalendarStatusFilter(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-md p-1 text-[10px] text-white/80 focus:outline-none focus:border-pink-500 font-bold"
                      >
                        <option value="all" className="bg-slate-900 text-white">All Statuses</option>
                        <option value="pending" className="bg-slate-900 text-white">⏳ Pending Quests</option>
                        <option value="completed" className="bg-slate-900 text-white">✨ Completed Quests</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Day of week labels */}
                <div className="grid grid-cols-7 gap-1 text-center font-mono text-[9px] font-black uppercase tracking-wider text-white/40 mb-1">
                  <span className="text-red-300/60">Su</span>
                  <span>Mo</span>
                  <span>Tu</span>
                  <span>We</span>
                  <span>Th</span>
                  <span>Fr</span>
                  <span className="text-red-300/60">Sa</span>
                </div>

                {/* Monthly Grid Board */}
                <div className="grid grid-cols-7 gap-1.5">
                  {blankDays.map((_, index) => (
                    <div 
                      key={`blank-${index}`} 
                      className="aspect-square bg-white/[0.01] border border-white/[0.02] rounded-lg opacity-20" 
                    />
                  ))}

                  {monthDays.map((day) => {
                    const dayQuests = getFilteredQuestsForDay(day);
                    const isSelected = selectedDayForDetail === day;
                    const isTodaySimulated = 
                      day === simulatedTime.getDate() && 
                      calendarMonth === simulatedTime.getMonth() && 
                      calendarYear === simulatedTime.getFullYear();
                    
                    const isWeekend = new Date(calendarYear, calendarMonth, day).getDay() % 6 === 0;

                    // Compute completion criteria for gold check indicators
                    const hasQuests = dayQuests.length > 0;
                    const allQuestsCompleted = hasQuests && dayQuests.every(q => q.status === 'completed');
                    const hasPendingHigh = dayQuests.some(q => q.status === 'pending' && q.priority === 'high');

                    return (
                      <button
                        key={`day-${day}`}
                        onClick={() => setSelectedDayForDetail(day)}
                        className={`aspect-square p-1 rounded-xl flex flex-col justify-between relative cursor-pointer transition-all border text-left ${
                          isSelected 
                            ? 'ring-2 ring-pink-500 border-transparent bg-pink-500/15 shadow-inner' 
                            : isTodaySimulated
                            ? 'border-amber-400 bg-amber-500/10 shadow-[0_0_8px_rgba(251,191,36,0.15)] animate-pulse'
                            : isWeekend
                            ? 'bg-white/[0.02] border-white/5 hover:bg-white/10'
                            : 'bg-white/5 border-white/5 hover:bg-white/10'
                        }`}
                      >
                        {/* Day indicator & Micro Badges */}
                        <div className="flex justify-between items-center w-full">
                          <span className={`text-[10px] font-black font-mono ${
                            isTodaySimulated ? 'text-amber-300' : isWeekend ? 'text-white/50' : 'text-white/80'
                          }`}>
                            {day}
                          </span>
                          
                          {/* Mini Reward Badge for fully completed day */}
                          {allQuestsCompleted ? (
                            <span className="text-[9px]" title="Day Cleared! ✨">
                              👑
                            </span>
                          ) : hasPendingHigh ? (
                            <span className="text-[9px] text-rose-400 animate-ping" title="Critical Duty Active!">
                              ⚠️
                            </span>
                          ) : hasQuests ? (
                            <span className="text-[8px] text-pink-300 font-extrabold">
                              ⚔️
                            </span>
                          ) : null}
                        </div>

                        {/* Visual Dots / Stripe indicators for Priority distribution */}
                        {hasQuests && (
                          <div className="flex gap-0.5 mt-auto pt-1 overflow-hidden w-full max-w-full">
                            {dayQuests.slice(0, 4).map((q, qIndex) => {
                              const color = 
                                q.status === 'completed' ? 'bg-white/20 line-through' :
                                q.priority === 'high' ? 'bg-rose-500' :
                                q.priority === 'medium' ? 'bg-amber-400' : 'bg-emerald-400';
                              return (
                                <div 
                                  key={`${q.id}-${qIndex}`} 
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${color}`} 
                                  title={`[${q.priority.toUpperCase()}] ${q.title}`}
                                />
                              );
                            })}
                            {dayQuests.length > 4 && (
                              <span className="text-[6px] text-white/40 font-black font-mono leading-none">
                                +{dayQuests.length - 4}
                              </span>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Map Legend Panel */}
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[10px] text-white/50 bg-black/15 p-2 rounded-lg border border-white/5">
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> High Priority
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" /> Medium Priority
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Low Priority
                  </span>
                  <span className="flex items-center gap-1">
                    <span>👑</span> Day Cleared
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 border border-amber-400 bg-amber-400/20 rounded-md" /> Today
                  </span>
                </div>

                {/* Day Detail & Interactive Actions Panel */}
                {selectedDayForDetail && (
                  <div className="bg-black/35 border border-white/10 rounded-xl p-4 space-y-4 animate-fade-in">
                    <div className="flex justify-between items-center border-b border-white/10 pb-2.5">
                      <div className="flex items-center gap-2">
                        <CalendarIcon className="w-4 h-4 text-pink-400 shrink-0" />
                        <h4 className="text-xs font-black text-pink-300">
                          {monthNames[calendarMonth]} {selectedDayForDetail}, {calendarYear}
                        </h4>
                      </div>
                      <span className="text-[10px] text-white/40 font-mono font-bold uppercase tracking-wider bg-white/5 px-2 py-0.5 rounded border border-white/5">
                        {rawQuestsForSelectedDay.length} Registered Quests
                      </span>
                    </div>

                    {/* Filter Matches vs Total Indicator */}
                    {rawQuestsForSelectedDay.length > 0 && selectedDayQuests.length !== rawQuestsForSelectedDay.length && (
                      <div className="text-[10px] text-pink-300/80 bg-pink-500/5 px-3 py-1.5 rounded-lg border border-pink-500/10">
                        ⚡ Showing {selectedDayQuests.length} of {rawQuestsForSelectedDay.length} quests matching the current active filter criteria.
                      </div>
                    )}

                    {/* Quests Due list with Checkbox toggles & Delete capabilities */}
                    <div className="space-y-2">
                      <span className="text-[9px] text-white/40 block uppercase tracking-wider font-extrabold">
                        🛡️ Active Duty Log
                      </span>
                      {selectedDayQuests.length === 0 ? (
                        <p className="text-[11px] text-white/40 italic py-1">
                          No quests found due on this date matching selected filters.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {selectedDayQuests.map((quest, qIndex) => {
                            const isCompleted = quest.status === 'completed';
                            return (
                              <div 
                                key={`${quest.id}-${qIndex}`} 
                                className={`bg-white/5 border rounded-xl p-3 flex items-start justify-between gap-3 transition-colors ${
                                  isCompleted ? 'border-green-500/20 bg-green-950/5' : 'border-white/5 hover:bg-white/[0.07]'
                                }`}
                              >
                                <div className="flex items-start gap-2.5 min-w-0">
                                  {/* Interactive Checkbox */}
                                  {onCompleteTask && (
                                    <button
                                      onClick={() => onCompleteTask(quest.id)}
                                      className={`mt-0.5 p-0.5 rounded transition-colors shrink-0 cursor-pointer ${
                                        isCompleted ? 'text-green-400 hover:text-green-300' : 'text-white/40 hover:text-white/60'
                                      }`}
                                      title={isCompleted ? "Reopen Quest" : "Complete Quest"}
                                    >
                                      {isCompleted ? (
                                        <CheckSquare className="w-4 h-4" />
                                      ) : (
                                        <Square className="w-4 h-4" />
                                      )}
                                    </button>
                                  )}
                                  
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className={`text-[8px] px-1 py-0.2 rounded font-black uppercase ${
                                        quest.priority === 'high' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/20' :
                                        quest.priority === 'medium' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/20' :
                                        'bg-emerald-500/20 text-emerald-300 border border-emerald-500/20'
                                      }`}>
                                        {quest.priority}
                                      </span>
                                      <span className="text-white/40 text-[8px] font-bold uppercase bg-white/5 px-1 rounded">
                                        {quest.category}
                                      </span>
                                      {quest.dueDate && (
                                        <span className="text-pink-300/70 text-[9px] font-mono bg-pink-500/5 px-1.5 rounded">
                                          ⏱️ {new Date(quest.dueDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                      )}
                                    </div>
                                    <h5 className={`text-xs font-bold mt-1.5 ${isCompleted ? 'line-through text-white/40' : 'text-white'}`}>
                                      {quest.title}
                                    </h5>
                                    {quest.description && (
                                      <p className="text-[10px] text-white/50 mt-1 leading-relaxed line-clamp-2 select-text">
                                        {quest.description}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {/* Trash Delete capability directly from calendar details! */}
                                {onDeleteTask && (
                                  <button
                                    onClick={() => onDeleteTask(quest.id)}
                                    className="p-1 hover:bg-red-500/20 text-white/40 hover:text-red-300 rounded transition-colors cursor-pointer shrink-0 mt-0.5"
                                    title="Delete Quest permanently"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Integrated Quick-Task Form for Selected Date */}
                    <div className="pt-3 border-t border-white/10">
                      <form onSubmit={handleQuickTaskSubmit} className="space-y-3 bg-white/5 p-3 rounded-xl border border-white/5">
                        <div className="text-[10px] font-black text-pink-300 flex items-center gap-1 uppercase tracking-widest pb-1 border-b border-white/5">
                          <Plus className="w-3.5 h-3.5" />
                          Add New Task for {monthNames[calendarMonth]} {selectedDayForDetail}
                        </div>

                        <div>
                          <input
                            type="text"
                            placeholder="Brief description or task title..."
                            value={quickTitle}
                            onChange={(e) => setQuickTitle(e.target.value)}
                            className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-xs text-white placeholder-white/20 focus:outline-none focus:border-pink-500 font-bold"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[8px] uppercase text-white/40 font-bold mb-1">Category</label>
                            <select
                              value={quickCategory}
                              onChange={(e) => setQuickCategory(e.target.value as any)}
                              className="w-full bg-black/40 border border-white/10 rounded-lg p-1.5 text-[10px] text-white/80 focus:outline-none focus:border-pink-500 font-bold"
                            >
                              <option value="assignment">⚔️ Assignment</option>
                              <option value="meeting">💼 Meeting</option>
                              <option value="deadline">⏳ Deadline</option>
                              <option value="event">📅 Event</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[8px] uppercase text-white/40 font-bold mb-1">Priority</label>
                            <select
                              value={quickPriority}
                              onChange={(e) => setQuickPriority(e.target.value as any)}
                              className="w-full bg-black/40 border border-white/10 rounded-lg p-1.5 text-[10px] text-white/80 focus:outline-none focus:border-pink-500 font-bold"
                            >
                              <option value="low">🟢 Low</option>
                              <option value="medium">🟡 Medium</option>
                              <option value="high">🔴 High</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[8px] uppercase text-white/40 font-bold mb-1">Due Time (24h)</label>
                            <input
                              type="time"
                              value={quickTime}
                              onChange={(e) => setQuickTime(e.target.value)}
                              className="w-full bg-black/40 border border-white/10 rounded-lg p-1.5 text-[10px] text-white/80 focus:outline-none focus:border-pink-500 font-bold font-mono"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end pt-1">
                          <button
                            type="submit"
                            disabled={!quickTitle.trim()}
                            className="py-1.5 px-3 bg-gradient-to-r from-pink-500 to-violet-600 disabled:opacity-40 hover:opacity-95 rounded-lg text-xs font-black text-white cursor-pointer shadow-md transition-all flex items-center gap-1"
                          >
                            <Sparkle className="w-3 h-3 animate-spin" />
                            Add Task
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* TAB 2: Gmail Scan & Import */}
          {activeTab === 'gmail_scan' && (
            <div className="space-y-3">
              {/* Background Sync Option Toggle */}
              <div className="p-3 bg-black/45 border border-white/10 rounded-xl flex items-center justify-between gap-3 shadow-inner">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-black uppercase text-white/95 tracking-wide">Automatic Sync Mode</span>
                    <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider ${isAutoSyncEnabled ? 'bg-green-500/10 border border-green-500/20 text-green-300' : 'bg-white/5 border border-white/10 text-white/40'}`}>
                      {isAutoSyncEnabled ? 'AUTOMATED ⚡' : 'MANUAL ✋'}
                    </span>
                  </div>
                  <p className="text-[10px] text-white/50">Automatically import unread emails into active tasks on launch/refresh</p>
                </div>
                <button
                  id="toggle-background-sync-btn"
                  onClick={() => {
                    const nextVal = !isAutoSyncEnabled;
                    setIsAutoSyncEnabled(nextVal);
                    if (nextVal) {
                      setSuccessMsg("⚡ Automated Gmail Scan & Quest Sync is now ENABLED! New emails will auto-integrate.");
                    } else {
                      setSuccessMsg("✋ Manual Sync mode enabled. Scan and select which emails to import as quests.");
                    }
                    setTimeout(() => setSuccessMsg(null), 4000);
                  }}
                  className={`px-3 py-1.5 text-[10px] font-black rounded-lg transition-all border shrink-0 ${isAutoSyncEnabled ? 'bg-pink-500/20 hover:bg-pink-500/30 border-pink-500/30 text-pink-300' : 'bg-white/5 hover:bg-white/10 border-white/10 text-white/60'}`}
                >
                  {isAutoSyncEnabled ? 'Disable' : 'Enable'}
                </button>
              </div>

              <div className="flex justify-between items-center text-xs text-white/60 mb-2 flex-wrap gap-2">
                <span>Unread emails keyword scanning (urgency analysis):</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={injectDemoEmail}
                    className="px-2.5 py-1 bg-pink-500/15 border border-pink-500/25 hover:bg-pink-500/30 text-pink-300 rounded-lg text-[9px] font-black uppercase tracking-wider transition cursor-pointer flex items-center gap-1"
                    title="Simulate receiving a new real-time unread email to test automatic phone alarm calling queues"
                  >
                    <MailOpen className="w-3 h-3 animate-pulse text-pink-400" />
                    + Simulate Mail
                  </button>
                  <span className="font-mono text-[10px] bg-white/5 border border-white/5 px-2 py-0.5 rounded">
                    {gmailMessages.length} Scanned
                  </span>
                </div>
              </div>

              {gmailMessages.length > 0 && (
                <button
                  onClick={handleAutoImportAllEmails}
                  className="w-full py-2.5 bg-gradient-to-r from-pink-500 to-violet-600 hover:opacity-95 text-white text-xs font-extrabold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-95 transition-all border border-pink-400/30"
                  title="Automatically parse all unread emails, extract dates/deadlines, prioritize, and import them directly into tasks"
                >
                  <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
                  🤖 Auto-Import All Emails as Tasks
                </button>
              )}

              {isLoading ? (
                <div className="text-center py-10 space-y-2">
                  <RefreshCw className="w-6 h-6 text-pink-300 animate-spin mx-auto" />
                  <p className="text-xs text-white/50">Scanning Inbox Archives...</p>
                </div>
              ) : gmailMessages.length === 0 ? (
                <div className="text-center py-8 border border-dashed border-white/10 rounded-xl text-white/50">
                  <Mail className="w-8 h-8 mx-auto mb-2 opacity-30 text-white" />
                  <p className="text-xs font-bold">No unread emails found</p>
                  <p className="text-[10px] text-white/40 mt-0.5">Your inbox is fully scanned and clean!</p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto scrollbar-thin pr-1">
                  {gmailMessages.map((msg) => {
                    const alreadyImported = tasks.some(t => t.title === msg.subject.replace(/^(urgent:|fwd:|re:)\s*/i, ''));

                    return (
                      <div 
                        key={msg.id}
                        className={`p-3 border rounded-xl hover:shadow-md transition flex flex-col gap-2 ${
                          msg.isUrgent 
                            ? 'bg-rose-500/5 border-rose-500/20 hover:border-rose-500/40' 
                            : 'bg-white/5 border-white/10 hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-0.5">
                            <span className="text-[10px] text-white/50 font-medium block">From: {msg.from}</span>
                            <h4 className="text-xs font-bold text-white line-clamp-1">{msg.subject}</h4>
                          </div>
                          
                          {msg.isUrgent && (
                            <span className="text-[9px] font-black bg-pink-500/20 border border-pink-500/30 text-pink-300 px-1.5 py-0.5 rounded-full flex items-center gap-0.5 animate-pulse shrink-0">
                              <Flame className="w-2.5 h-2.5 text-pink-400" />
                              {msg.urgencyKeyword}
                            </span>
                          )}
                        </div>

                        <p className="text-[10px] text-white/60 line-clamp-2 bg-black/15 p-2 rounded-lg italic border border-white/5">
                          "{msg.snippet}"
                        </p>

                        <div className="flex items-center justify-between text-[10px] text-white/40 pt-1">
                          <span>📧 Received: {msg.date}</span>
                          <button
                            onClick={() => handleImportGmailToTask(msg)}
                            disabled={alreadyImported}
                            className={`px-2.5 py-1 rounded-lg text-[9px] font-bold transition flex items-center gap-1 cursor-pointer shrink-0 ${
                              alreadyImported 
                                ? 'bg-white/5 text-white/30 border border-transparent pointer-events-none' 
                                : 'bg-pink-500/20 hover:bg-pink-500/35 border border-pink-500/30 text-pink-200'
                            }`}
                          >
                            <Sparkles className="w-2.5 h-2.5" />
                            {alreadyImported ? 'Imported' : 'Import as Task'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Google Contacts Competitors */}
          {activeTab === 'google_contacts' && (() => {
            const filteredContacts = contacts.filter(c => 
              c.name.toLowerCase().includes(contactSearch.toLowerCase()) || 
              c.email.toLowerCase().includes(contactSearch.toLowerCase())
            );

            return (
              <div className="space-y-3">
                <div className="flex flex-col gap-1 text-xs text-white/60 mb-2">
                  <span className="font-medium text-white/80">Google Contacts Standings:</span>
                  <span>Connect contacts to recruit them as rivals in your standings. You have full granular control over which connections are integrated.</span>
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search contacts by name or email..."
                    value={contactSearch}
                    onChange={(e) => setContactSearch(e.target.value)}
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-pink-500 font-medium pl-8"
                  />
                  <div className="absolute left-2.5 top-2.5 text-white/40">
                    <Filter className="w-3.5 h-3.5" />
                  </div>
                  {contactSearch && (
                    <button 
                      onClick={() => setContactSearch('')}
                      className="absolute right-2.5 top-2.5 text-xs text-white/40 hover:text-white"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {isLoading ? (
                  <div className="text-center py-10 space-y-2">
                    <RefreshCw className="w-6 h-6 text-pink-300 animate-spin mx-auto" />
                    <p className="text-xs text-white/50">Retrieving Google Connections...</p>
                  </div>
                ) : filteredContacts.length === 0 ? (
                  <div className="text-center py-8 border border-dashed border-white/10 rounded-xl text-white/50">
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-30 text-white" />
                    <p className="text-xs font-bold">No contacts found</p>
                    <p className="text-[10px] text-white/40 mt-0.5">
                      {contactSearch ? 'Try a different search term' : 'Invite allies or add connections to your Google Account!'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto scrollbar-thin pr-1">
                    {filteredContacts.map((contact) => {
                      // Check if already in friends list by email
                      const connectedFriend = friends.find(f => f.contactEmail === contact.email);
                      const isConnected = !!connectedFriend;
                      const hasInstalled = !!contact.hasInstalled;

                      const handleToggleConnection = () => {
                        if (!hasInstalled) return;
                        if (isConnected) {
                          onRemoveFriend(connectedFriend.id);
                        } else {
                          // Generate a random competitive score (e.g. between 600 and 1900 XP)
                          const initialPoints = Math.floor(Math.random() * 1300) + 600;
                          onAddFriend(contact.name, initialPoints, contact.email, true);
                        }
                      };

                      return (
                        <div 
                          key={contact.id}
                          className={`p-3 border rounded-xl hover:shadow-md transition flex items-center justify-between gap-3 ${
                            isConnected 
                              ? 'bg-gradient-to-r from-blue-950/20 to-indigo-950/20 border-blue-500/30' 
                              : hasInstalled
                              ? 'bg-white/5 border-white/10 hover:border-white/20'
                              : 'bg-black/20 border-white/5 opacity-75'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {/* Contact Avatar / Image */}
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 relative ${
                              isConnected 
                                ? 'bg-gradient-to-br from-blue-500 to-indigo-600 shadow-md shadow-blue-500/25' 
                                : hasInstalled
                                ? 'bg-gradient-to-br from-pink-500/40 to-violet-500/40 border border-white/15'
                                : 'bg-white/5 border border-white/5'
                            }`}>
                              {contact.photoUrl ? (
                                <img 
                                  src={contact.photoUrl} 
                                  alt={contact.name} 
                                  className="w-full h-full rounded-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                contact.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
                              )}
                              
                              {/* Indicator dot */}
                              <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-black ${
                                hasInstalled ? 'bg-emerald-400' : 'bg-white/20'
                              }`} />
                            </div>

                            <div className="min-w-0">
                              <h4 className="text-xs font-bold text-white truncate flex items-center gap-1.5 flex-wrap">
                                <span>{contact.name}</span>
                                {isConnected ? (
                                  <span className="text-[8px] bg-emerald-500/20 text-emerald-300 font-bold px-1.5 py-0.2 rounded border border-emerald-500/30 font-mono animate-pulse">
                                    COMPETING
                                  </span>
                                ) : hasInstalled ? (
                                  <span className="text-[8px] bg-emerald-500/10 text-emerald-400 font-bold px-1.5 py-0.2 rounded border border-emerald-500/20 font-mono">
                                    Installed App
                                  </span>
                                ) : (
                                  <span className="text-[8px] bg-white/5 text-white/40 font-bold px-1.5 py-0.2 rounded border border-white/5 font-mono">
                                    Not Installed
                                  </span>
                                )}
                              </h4>
                              <p className="text-[9px] text-white/50 truncate font-mono">{contact.email}</p>
                              {contact.phone && <p className="text-[9px] text-white/40 truncate">📞 {contact.phone}</p>}
                            </div>
                          </div>

                          {/* Connection Actions */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            {hasInstalled ? (
                              <button
                                onClick={handleToggleConnection}
                                className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition cursor-pointer flex items-center gap-1 ${
                                  isConnected 
                                    ? 'bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300' 
                                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:opacity-95 border border-blue-400/20 text-white shadow-md'
                                }`}
                              >
                                {isConnected ? (
                                  <>
                                    <Trash2 className="w-3 h-3" />
                                    Disconnect
                                  </>
                                ) : (
                                  <>
                                    <Check className="w-3 h-3" />
                                    Connect Rival
                                  </>
                                )}
                              </button>
                            ) : (
                              <button
                                onClick={() => handleInviteContact(contact.id, contact.name)}
                                disabled={invitingContactId === contact.id}
                                className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition cursor-pointer flex items-center gap-1 ${
                                  invitingContactId === contact.id
                                    ? 'bg-white/5 text-white/30 border border-transparent pointer-events-none'
                                    : 'bg-pink-500/10 hover:bg-pink-500/20 border border-pink-500/25 text-pink-300'
                                }`}
                                title="Send invite portal scroll to this contact"
                              >
                                {invitingContactId === contact.id ? (
                                  <>
                                    <RefreshCw className="w-3 h-3 animate-spin" />
                                    Inviting...
                                  </>
                                ) : (
                                  <>
                                    <Send className="w-3 h-3" />
                                    Invite
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </>
      )}

      {/* Guide/Info Footer block */}
      <div className="mt-4 border-t border-white/10 pt-3 flex items-start gap-1.5 text-[10px] text-white/50 leading-relaxed">
        <Info className="w-3.5 h-3.5 text-pink-300 shrink-0 mt-0.5" />
        <p>
          Google Authentication uses secure browser Popups. No credentials are saved on servers. XP Rewards: Forging Calendar events rewards <strong>+10 XP</strong>. Scanning/forging urgent emails rewards <strong>+15 XP</strong>.
        </p>
      </div>

    </div>
  );
}
