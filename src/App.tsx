import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
  type User
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp
} from 'firebase/firestore';
import {
  Plus,
  Users,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ShoppingCart,
  Utensils,
  Zap,
  Car,
  HeartPulse,
  ShoppingBag,
  Home,
  MoreHorizontal,
  Pencil,
  Trash2,
  Search,
  X,
  Wallet,
  Sparkles,
  LogOut,
  Share2,
  Calendar,
  UserPlus,
  ArrowRight,
  Settings,
  AlertCircle,
  Filter
} from 'lucide-react';

// --- Firebase Initialization ---
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = 'fam-ledger-prod';

// --- Types ---
interface GroupMember {
  uid: string;
  name: string;
  email?: string;
  role: 'admin' | 'member';
  color: string;
}

interface FamilyGroup {
  id: string;
  name: string;
  inviteCode: string;
  currency: string;
  monthlyBudget: number;
  createdBy: string;
  memberIds: string[];
  members: GroupMember[];
}

interface ExpenseItem {
  id: string;
  groupId: string;
  amount: number;
  category: string;
  paidByUid: string;
  paidByName: string;
  note: string;
  date: string;
  createdAt?: { seconds: number };
}

// --- Constants & Categories ---
const CATEGORIES = [
  { id: 'groceries', label: 'Groceries', icon: ShoppingCart, color: 'bg-emerald-500', lightBg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', barColor: '#10b981' },
  { id: 'food', label: 'Food & Dining', icon: Utensils, color: 'bg-orange-500', lightBg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', barColor: '#f97316' },
  { id: 'bills', label: 'Bills & Utilities', icon: Zap, color: 'bg-amber-500', lightBg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', barColor: '#f59e0b' },
  { id: 'transport', label: 'Transport', icon: Car, color: 'bg-blue-500', lightBg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', barColor: '#3b82f6' },
  { id: 'medical', label: 'Medical', icon: HeartPulse, color: 'bg-rose-500', lightBg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', barColor: '#f43f5e' },
  { id: 'shopping', label: 'Shopping', icon: ShoppingBag, color: 'bg-purple-500', lightBg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', barColor: '#a855f7' },
  { id: 'household', label: 'Household', icon: Home, color: 'bg-teal-500', lightBg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200', barColor: '#14b8a6' },
  { id: 'misc', label: 'Misc', icon: MoreHorizontal, color: 'bg-slate-500', lightBg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200', barColor: '#64748b' },
];

const CURRENCIES = [
  { symbol: '₹', code: 'INR', name: 'Indian Rupee (₹)' },
  { symbol: '$', code: 'USD', name: 'US Dollar ($)' },
  { symbol: '€', code: 'EUR', name: 'Euro (€)' },
  { symbol: '£', code: 'GBP', name: 'British Pound (£)' },
];

const MEMBER_COLORS = [
  'bg-emerald-600',
  'bg-blue-600',
  'bg-amber-600',
  'bg-purple-600',
  'bg-rose-600',
  'bg-teal-600',
  'bg-indigo-600',
];

// --- Helper Functions ---
const generateInviteCode = () => {
  const prefixes = ['HOME', 'FAM', 'NEST', 'CLUB', 'SYNC'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
};

const getTodayISO = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60 * 1000);
  return local.toISOString().split('T')[0];
};

const getYesterdayISO = () => {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60 * 1000);
  return local.toISOString().split('T')[0];
};

const formatCurrency = (amount: number, symbol = '₹') => {
  const num = Number(amount) || 0;
  if (symbol === '₹') {
    return `${symbol}${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  }
  return `${symbol}${num.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
};

const formatDisplayDate = (dateStr: string) => {
  if (!dateStr) return '';
  const today = getTodayISO();
  const yesterday = getYesterdayISO();
  if (dateStr === today) return 'Today';
  if (dateStr === yesterday) return 'Yesterday';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
};

const getInitials = (name: string) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export default function App() {
  // --- Auth & User Profile State ---
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [toast, setToast] = useState<{ message: string; type: string } | null>(null);

  // --- Shared Firestore Collections State ---
  const [allGroups, setAllGroups] = useState<FamilyGroup[]>([]);
  const [allExpenses, setAllExpenses] = useState<ExpenseItem[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  // --- Active Workspace & Navigation State ---
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(() => getTodayISO().slice(0, 7));
  const [groupMenuOpen, setGroupMenuOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // --- Filters State ---
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');
  const [selectedMemberFilter, setSelectedMemberFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // --- Modals State ---
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [workspaceModalMode, setWorkspaceModalMode] = useState<'create' | 'join' | 'settings' | null>(null);

  // --- Expense Form State ---
  const [expAmount, setExpAmount] = useState('');
  const [expCategory, setExpCategory] = useState('groceries');
  const [expPaidByUid, setExpPaidByUid] = useState('');
  const [expNote, setExpNote] = useState('');
  const [expDate, setExpDate] = useState(getTodayISO());
  const [savingExpense, setSavingExpense] = useState(false);

  // --- Group Create / Join / Edit Form State ---
  const [groupNameInput, setGroupNameInput] = useState('');
  const [groupBudgetInput, setGroupBudgetInput] = useState('40000');
  const [groupCurrencyInput, setGroupCurrencyInput] = useState('₹');
  const [memberNameInput, setMemberNameInput] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [workspaceError, setWorkspaceError] = useState('');
  const [savingWorkspace, setSavingWorkspace] = useState(false);

  const showToast = (message: string, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  };

  // --- 1. Listen to Firebase Auth State ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const defaultName =
          currentUser.displayName ||
          (currentUser.email ? currentUser.email.split('@')[0] : '') ||
          `Member ${currentUser.uid.slice(0, 4).toUpperCase()}`;
        setDisplayName((prev) => prev || defaultName);
        setMemberNameInput((prev) => prev || defaultName);
        setDataLoading(true);
      } else {
        setAllGroups([]);
        setAllExpenses([]);
        setActiveGroupId(null);
        setDataLoading(false);
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  // --- 2. Real-time Firestore Listeners (Groups & Expenses) ---
  useEffect(() => {
    if (!user) return;

    const groupsCol = collection(db, 'artifacts', appId, 'public', 'data', 'family_groups');
    const expensesCol = collection(db, 'artifacts', appId, 'public', 'data', 'family_expenses');

    const unsubGroups = onSnapshot(
      groupsCol,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as FamilyGroup));
        setAllGroups(list);
        setDataLoading(false);
      },
      (error) => {
        console.error('Error listening to groups:', error);
        setDataLoading(false);
      }
    );

    const unsubExpenses = onSnapshot(
      expensesCol,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as ExpenseItem));
        setAllExpenses(list);
      },
      (error) => {
        console.error('Error listening to expenses:', error);
      }
    );

    return () => {
      unsubGroups();
      unsubExpenses();
    };
  }, [user]);

  // --- Derived User Groups & Active Group ---
  const myGroups = useMemo(() => {
    if (!user) return [];
    return allGroups.filter(
      (g) => Array.isArray(g.memberIds) && g.memberIds.includes(user.uid)
    );
  }, [allGroups, user]);

  useEffect(() => {
    if (myGroups.length > 0) {
      if (!activeGroupId || !myGroups.some((g) => g.id === activeGroupId)) {
        setActiveGroupId(myGroups[0].id);
      }
    } else {
      setActiveGroupId(null);
    }
  }, [myGroups, activeGroupId]);

  const activeGroup = useMemo(
    () => myGroups.find((g) => g.id === activeGroupId) || null,
    [myGroups, activeGroupId]
  );

  // Sync user's display name from activeGroup member profile if available
  useEffect(() => {
    if (activeGroup && user && Array.isArray(activeGroup.members)) {
      const me = activeGroup.members.find((m) => m.uid === user.uid);
      if (me && me.name) {
        setDisplayName(me.name);
        setMemberNameInput(me.name);
      }
    }
  }, [activeGroup, user]);

  // --- Google Sign-In & Sign-Out Handlers ---
  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      if (result.user?.displayName) {
        setDisplayName(result.user.displayName);
        setMemberNameInput(result.user.displayName);
      }
    } catch (err: unknown) {
      console.error('Google sign-in error:', err);
      const msg = err instanceof Error ? err.message : 'Sign-in failed. Please try again.';
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setGroupMenuOpen(false);
    await signOut(auth);
  };

  // --- Create Family Group ---
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const trimmedGroup = groupNameInput.trim();
    const trimmedMember = memberNameInput.trim() || displayName || 'Me';
    const budgetNum = Math.max(0, Number(groupBudgetInput) || 0);

    if (!trimmedGroup) {
      setWorkspaceError('Please enter a family or group name.');
      return;
    }

    setSavingWorkspace(true);
    setWorkspaceError('');
    try {
      let inviteCode = generateInviteCode();
      const existingCodes = new Set(allGroups.map((g) => g.inviteCode));
      while (existingCodes.has(inviteCode)) {
        inviteCode = generateInviteCode();
      }

      const newGroupRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'family_groups'));
      const newGroupData = {
        name: trimmedGroup,
        inviteCode,
        currency: groupCurrencyInput || '₹',
        monthlyBudget: budgetNum,
        createdBy: user.uid,
        memberIds: [user.uid],
        members: [
          {
            uid: user.uid,
            name: trimmedMember,
            email: user.email || '',
            role: 'admin' as const,
            color: MEMBER_COLORS[0],
          },
        ],
        createdAt: serverTimestamp(),
      };

      await setDoc(newGroupRef, newGroupData);
      setDisplayName(trimmedMember);
      setActiveGroupId(newGroupRef.id);
      setWorkspaceModalMode(null);
      setGroupNameInput('');
      showToast(`Created "${trimmedGroup}"! Share code ${inviteCode} with your family.`);
    } catch (err) {
      console.error('Create group failed:', err);
      setWorkspaceError('Could not create group. Check your Firestore rules and try again.');
    } finally {
      setSavingWorkspace(false);
    }
  };

  // --- Join Existing Family Group via Invite Code ---
  const handleJoinGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const normalizedCode = joinCodeInput.trim().toUpperCase();
    const trimmedMember = memberNameInput.trim() || displayName || 'Family Member';

    if (!normalizedCode) {
      setWorkspaceError('Please enter the invite code (e.g., HOME-4829).');
      return;
    }

    const matchedGroup = allGroups.find(
      (g) => (g.inviteCode || '').toUpperCase() === normalizedCode
    );

    if (!matchedGroup) {
      setWorkspaceError('No family group found with that invite code. Check for typos!');
      return;
    }

    setSavingWorkspace(true);
    setWorkspaceError('');
    try {
      const existingMembers = Array.isArray(matchedGroup.members) ? matchedGroup.members : [];
      const existingIds = Array.isArray(matchedGroup.memberIds) ? matchedGroup.memberIds : [];

      if (!existingIds.includes(user.uid)) {
        const assignedColor = MEMBER_COLORS[existingMembers.length % MEMBER_COLORS.length];
        const updatedMembers: GroupMember[] = [
          ...existingMembers,
          {
            uid: user.uid,
            name: trimmedMember,
            email: user.email || '',
            role: 'member',
            color: assignedColor,
          },
        ];
        const updatedIds = [...existingIds, user.uid];

        const groupRef = doc(db, 'artifacts', appId, 'public', 'data', 'family_groups', matchedGroup.id);
        await updateDoc(groupRef, {
          members: updatedMembers,
          memberIds: updatedIds,
        });
      }

      setDisplayName(trimmedMember);
      setActiveGroupId(matchedGroup.id);
      setWorkspaceModalMode(null);
      setJoinCodeInput('');
      showToast(`Joined "${matchedGroup.name}"!`);
    } catch (err) {
      console.error('Join group failed:', err);
      setWorkspaceError('Failed to join group. Please try again.');
    } finally {
      setSavingWorkspace(false);
    }
  };

  // --- Update Group Settings & User Display Name ---
  const handleUpdateGroupSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeGroup) return;
    const trimmedGroup = groupNameInput.trim();
    const trimmedMember = memberNameInput.trim() || displayName;
    const budgetNum = Math.max(0, Number(groupBudgetInput) || 0);

    if (!trimmedGroup) {
      setWorkspaceError('Group name cannot be empty.');
      return;
    }

    setSavingWorkspace(true);
    setWorkspaceError('');
    try {
      const updatedMembers = (activeGroup.members || []).map((m) =>
        m.uid === user.uid ? { ...m, name: trimmedMember } : m
      );
      const groupRef = doc(db, 'artifacts', appId, 'public', 'data', 'family_groups', activeGroup.id);
      await updateDoc(groupRef, {
        name: trimmedGroup,
        monthlyBudget: budgetNum,
        currency: groupCurrencyInput,
        members: updatedMembers,
      });

      setDisplayName(trimmedMember);
      setWorkspaceModalMode(null);
      showToast('Family workspace updated!');
    } catch (err) {
      console.error('Update group error:', err);
      setWorkspaceError('Could not save settings.');
    } finally {
      setSavingWorkspace(false);
    }
  };

  // --- Copy Invite Code / Share Message ---
  const handleCopyInvite = () => {
    if (!activeGroup) return;
    const shareText = `Join our "${activeGroup.name}" expense tracker! Open ${window.location.origin} and enter invite code: ${activeGroup.inviteCode}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    setCopiedCode(true);
    showToast(`Copied invite code ${activeGroup.inviteCode} to clipboard!`);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  // --- Open Add / Edit Expense Modal ---
  const openAddExpenseModal = () => {
    setEditingExpense(null);
    setExpAmount('');
    setExpCategory('groceries');
    setExpPaidByUid(user?.uid || activeGroup?.members?.[0]?.uid || '');
    setExpNote('');
    const currentMonth = getTodayISO().slice(0, 7);
    setExpDate(selectedMonth === currentMonth ? getTodayISO() : `${selectedMonth}-01`);
    setExpenseModalOpen(true);
  };

  const openEditExpenseModal = (expense: ExpenseItem) => {
    setEditingExpense(expense);
    setExpAmount(String(expense.amount));
    setExpCategory(expense.category || 'misc');
    setExpPaidByUid(expense.paidByUid || user?.uid || '');
    setExpNote(expense.note || '');
    setExpDate(expense.date || getTodayISO());
    setExpenseModalOpen(true);
  };

  // --- Save (Create or Update) Expense ---
  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeGroup) return;

    const parsedAmount = parseFloat(expAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      showToast('Please enter a valid amount greater than 0.', 'error');
      return;
    }

    const payer =
      (activeGroup.members || []).find((m) => m.uid === expPaidByUid) || {
        uid: user.uid,
        name: displayName || 'Member',
      };

    setSavingExpense(true);
    try {
      const payload = {
        groupId: activeGroup.id,
        amount: Math.round(parsedAmount * 100) / 100,
        category: expCategory,
        paidByUid: payer.uid,
        paidByName: payer.name,
        note: expNote.trim(),
        date: expDate || getTodayISO(),
        updatedAt: serverTimestamp(),
      };

      if (editingExpense) {
        const expRef = doc(db, 'artifacts', appId, 'public', 'data', 'family_expenses', editingExpense.id);
        await updateDoc(expRef, payload);
        showToast('Expense updated!');
      } else {
        const expCol = collection(db, 'artifacts', appId, 'public', 'data', 'family_expenses');
        await addDoc(expCol, {
          ...payload,
          createdByUid: user.uid,
          createdAt: serverTimestamp(),
        });
        showToast(`Added ${formatCurrency(parsedAmount, activeGroup.currency)} expense!`);
      }

      if (expDate && expDate.slice(0, 7) !== selectedMonth) {
        setSelectedMonth(expDate.slice(0, 7));
      }

      setExpenseModalOpen(false);
      setEditingExpense(null);
    } catch (err) {
      console.error('Error saving expense:', err);
      showToast('Failed to save expense. Please try again.', 'error');
    } finally {
      setSavingExpense(false);
    }
  };

  // --- Delete Expense ---
  const handleDeleteExpense = async (expenseId: string) => {
    try {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'family_expenses', expenseId));
      setDeleteConfirmId(null);
      showToast('Expense deleted.');
    } catch (err) {
      console.error('Delete expense error:', err);
      showToast('Could not delete expense.', 'error');
    }
  };

  // --- Month Navigation Helpers ---
  const changeMonth = (delta: number) => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const d = new Date(year, month - 1 + delta, 1);
    const nextY = d.getFullYear();
    const nextM = String(d.getMonth() + 1).padStart(2, '0');
    setSelectedMonth(`${nextY}-${nextM}`);
  };

  const formattedSelectedMonth = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    return new Date(year, month - 1, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [selectedMonth]);

  // --- Analytics & Filtered Transactions ---
  const groupMonthlyExpenses = useMemo(() => {
    if (!activeGroup) return [];
    return allExpenses
      .filter((e) => e.groupId === activeGroup.id && (e.date || '').startsWith(selectedMonth))
      .sort((a, b) => {
        if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '');
        const tA = a.createdAt?.seconds || 0;
        const tB = b.createdAt?.seconds || 0;
        return tB - tA;
      });
  }, [allExpenses, activeGroup, selectedMonth]);

  const totalSpent = useMemo(
    () => groupMonthlyExpenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    [groupMonthlyExpenses]
  );

  const budgetInsights = useMemo(() => {
    const budget = Number(activeGroup?.monthlyBudget) || 0;
    const remaining = budget - totalSpent;
    const pct = budget > 0 ? Math.min(100, Math.round((totalSpent / budget) * 100)) : 0;

    const todayStr = getTodayISO();
    const currentMonthStr = todayStr.slice(0, 7);
    const [year, month] = selectedMonth.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();

    let daysLeft = daysInMonth;
    if (selectedMonth === currentMonthStr) {
      const todayDay = Number(todayStr.slice(8, 10));
      daysLeft = Math.max(1, daysInMonth - todayDay + 1);
    } else if (selectedMonth < currentMonthStr) {
      daysLeft = 0;
    }

    const dailySafe = daysLeft > 0 && remaining > 0 ? remaining / daysLeft : 0;
    return { budget, remaining, pct, daysLeft, dailySafe };
  }, [activeGroup, totalSpent, selectedMonth]);

  const categoryStats = useMemo(() => {
    const map: Record<string, (typeof CATEGORIES)[number] & { total: number; count: number }> = {};
    CATEGORIES.forEach((c) => {
      map[c.id] = { ...c, total: 0, count: 0 };
    });
    groupMonthlyExpenses.forEach((exp) => {
      const key = map[exp.category] ? exp.category : 'misc';
      map[key].total += Number(exp.amount) || 0;
      map[key].count += 1;
    });
    return Object.values(map)
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [groupMonthlyExpenses]);

  const memberStats = useMemo(() => {
    if (!activeGroup) return [];
    const members = Array.isArray(activeGroup.members) ? activeGroup.members : [];
    const totalsByUid: Record<string, { uid: string; name: string; color: string; total: number; count: number }> = {};
    members.forEach((m) => {
      totalsByUid[m.uid] = {
        uid: m.uid,
        name: m.name,
        color: m.color || 'bg-emerald-600',
        total: 0,
        count: 0,
      };
    });

    groupMonthlyExpenses.forEach((exp) => {
      const uid = exp.paidByUid || 'unknown';
      if (!totalsByUid[uid]) {
        totalsByUid[uid] = {
          uid,
          name: exp.paidByName || 'Member',
          color: 'bg-slate-600',
          total: 0,
          count: 0,
        };
      }
      totalsByUid[uid].total += Number(exp.amount) || 0;
      totalsByUid[uid].count += 1;
    });

    return Object.values(totalsByUid).sort((a, b) => b.total - a.total);
  }, [activeGroup, groupMonthlyExpenses]);

  const filteredExpenses = useMemo(() => {
    return groupMonthlyExpenses.filter((exp) => {
      if (selectedCategoryFilter !== 'all' && exp.category !== selectedCategoryFilter) return false;
      if (selectedMemberFilter !== 'all' && exp.paidByUid !== selectedMemberFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const catLabel = CATEGORIES.find((c) => c.id === exp.category)?.label.toLowerCase() || '';
        const noteMatch = (exp.note || '').toLowerCase().includes(q);
        const payerMatch = (exp.paidByName || '').toLowerCase().includes(q);
        const catMatch = catLabel.includes(q);
        if (!noteMatch && !payerMatch && !catMatch) return false;
      }
      return true;
    });
  }, [groupMonthlyExpenses, selectedCategoryFilter, selectedMemberFilter, searchQuery]);

  const groupedByDate = useMemo(() => {
    const groups: { date: string; label: string; items: ExpenseItem[]; dayTotal: number }[] = [];
    const map: Record<string, { date: string; label: string; items: ExpenseItem[]; dayTotal: number }> = {};
    filteredExpenses.forEach((exp) => {
      const d = exp.date || 'Unknown';
      if (!map[d]) {
        map[d] = { date: d, label: formatDisplayDate(d), items: [], dayTotal: 0 };
        groups.push(map[d]);
      }
      map[d].items.push(exp);
      map[d].dayTotal += Number(exp.amount) || 0;
    });
    return groups;
  }, [filteredExpenses]);

  // --- 1. Loading State ---
  if (!authReady || (user && dataLoading)) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="w-12 h-12 rounded-2xl bg-emerald-600 flex items-center justify-center text-white shadow-lg shadow-emerald-200 animate-pulse mb-4">
          <Wallet className="w-6 h-6" />
        </div>
        <p className="text-slate-700 font-semibold text-base">Loading Family Ledger...</p>
        <p className="text-slate-400 text-sm mt-1">Syncing real-time expenses</p>
      </div>
    );
  }

  // --- 2. Sign-In Screen (When not logged in yet) ---
  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-50/80 via-slate-50 to-slate-100 flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-sm w-full bg-white rounded-3xl p-8 border border-slate-200/90 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-200 mx-auto mb-5">
            <Wallet className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">FamLedger</h1>
          <p className="text-slate-500 text-sm mt-2 mb-7 leading-relaxed">
            Simple daily expense tracking for your family. Sign in with Google to create or join a shared ledger.
          </p>

          <button
            onClick={handleGoogleSignIn}
            disabled={authLoading}
            className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 px-5 py-3.5 rounded-2xl text-sm font-bold shadow-xs transition active:scale-[0.99] disabled:opacity-60"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
              <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"/>
              <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"/>
              <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
            </svg>
            <span>{authLoading ? 'Signing in...' : 'Continue with Google'}</span>
          </button>

          {authError && (
            <p className="mt-4 text-xs font-medium text-rose-600 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
              {authError}
            </p>
          )}
        </div>
      </div>
    );
  }

  // --- 3. Onboarding View (When signed-in user has no groups yet) ---
  if (!activeGroup) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-50/70 via-slate-50 to-slate-100 text-slate-900 flex flex-col">
        <header className="max-w-3xl w-full mx-auto px-4 py-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-200">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-slate-900">FamLedger</span>
              <span className="block text-[11px] font-medium text-emerald-700 -mt-0.5">Shared Daily Tracker</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-white border border-slate-200 px-3 py-1.5 rounded-full text-xs font-medium text-slate-700 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="max-w-[140px] truncate">{user.email || displayName}</span>
            </div>
            <button
              onClick={handleSignOut}
              className="p-2 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-rose-600 transition"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-10 flex flex-col justify-center">
          <div className="text-center max-w-xl mx-auto mb-8">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/80 text-emerald-800 text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Real-Time Multi-Family Expense Sync</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Track daily expenses together in seconds.
            </h1>
            <p className="text-slate-600 text-sm sm:text-base mt-2.5 leading-relaxed">
              Create a private workspace for your household or join an existing family group using a 6-character invite code.
            </p>
          </div>

          <div className="max-w-md w-full mx-auto mb-6 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Your Display Name (Shown to Family)
            </label>
            <input
              type="text"
              value={memberNameInput}
              onChange={(e) => {
                setMemberNameInput(e.target.value);
                setDisplayName(e.target.value);
              }}
              placeholder="e.g., Sahithi, Mom, Dad..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Create New Family Group */}
            <form
              onSubmit={handleCreateGroup}
              className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-2xs hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-4">
                  <Home className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">Create a Family Space</h2>
                <p className="text-slate-500 text-xs mt-1 mb-5">
                  Start a fresh shared ledger and get an invite code to share on WhatsApp.
                </p>

                <div className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Family / Group Name
                    </label>
                    <input
                      type="text"
                      required
                      value={groupNameInput}
                      onChange={(e) => setGroupNameInput(e.target.value)}
                      placeholder="e.g., Home Expenses"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Currency
                      </label>
                      <select
                        value={groupCurrencyInput}
                        onChange={(e) => setGroupCurrencyInput(e.target.value)}
                        className="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        {CURRENCIES.map((c) => (
                          <option key={c.code} value={c.symbol}>
                            {c.symbol} ({c.code})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Monthly Budget
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="100"
                        value={groupBudgetInput}
                        onChange={(e) => setGroupBudgetInput(e.target.value)}
                        placeholder="40000"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingWorkspace}
                className="mt-6 w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-xs shadow-emerald-200 flex items-center justify-center gap-2 transition active:scale-[0.99] disabled:opacity-60"
              >
                <span>{savingWorkspace ? 'Creating...' : 'Create & Open Dashboard'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Join Existing Family Group */}
            <form
              onSubmit={handleJoinGroup}
              className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-2xs hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mb-4">
                  <UserPlus className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">Join Existing Family</h2>
                <p className="text-slate-500 text-xs mt-1 mb-5">
                  Already have an invite code from a family member? Enter it below to sync immediately.
                </p>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Family Invite Code
                  </label>
                  <input
                    type="text"
                    required
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="e.g., HOME-4829"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 text-base font-mono font-bold tracking-widest uppercase text-center bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-2 text-center">
                    Ask your family admin to tap &ldquo;Invite&rdquo; in their header.
                  </p>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingWorkspace}
                className="mt-6 w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm shadow-xs flex items-center justify-center gap-2 transition active:scale-[0.99] disabled:opacity-60"
              >
                <span>{savingWorkspace ? 'Joining...' : 'Join Family Group'}</span>
                <Users className="w-4 h-4" />
              </button>
            </form>
          </div>

          {workspaceError && (
            <div className="mt-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium flex items-center justify-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{workspaceError}</span>
            </div>
          )}
        </main>
      </div>
    );
  }

  // --- 4. Main Dashboard View ---
  const currency = activeGroup.currency || '₹';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-28">
      {/* Toast Banner */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50">
          <div
            className={`px-4 py-2.5 rounded-full shadow-lg text-xs sm:text-sm font-semibold flex items-center gap-2 ${
              toast.type === 'error'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-900 text-white'
            }`}
          >
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
          {/* Group Switcher Dropdown */}
          <div className="relative">
            <button
              onClick={() => setGroupMenuOpen((o) => !o)}
              className="flex items-center gap-2.5 py-1.5 px-2.5 -ml-2 rounded-xl hover:bg-slate-100 transition text-left"
            >
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-2xs shrink-0">
                {getInitials(activeGroup.name)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="font-bold text-sm sm:text-base text-slate-900 truncate max-w-[140px] sm:max-w-[220px]">
                    {activeGroup.name}
                  </span>
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                </div>
                <span className="block text-[11px] text-slate-500 font-medium">
                  {(activeGroup.members || []).length} member{(activeGroup.members || []).length === 1 ? '' : 's'} • {activeGroup.inviteCode}
                </span>
              </div>
            </button>

            {groupMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setGroupMenuOpen(false)}
                />
                <div className="absolute left-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-40">
                  <div className="px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Your Family Workspaces
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    {myGroups.map((grp) => (
                      <button
                        key={grp.id}
                        onClick={() => {
                          setActiveGroupId(grp.id);
                          setSelectedCategoryFilter('all');
                          setSelectedMemberFilter('all');
                          setGroupMenuOpen(false);
                        }}
                        className={`w-full px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-slate-50 transition ${
                          grp.id === activeGroup.id ? 'bg-emerald-50/70' : ''
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{grp.name}</p>
                          <p className="text-xs text-slate-500 font-mono">{grp.inviteCode}</p>
                        </div>
                        {grp.id === activeGroup.id && (
                          <Check className="w-4 h-4 text-emerald-600" />
                        )}
                      </button>
                    ))}
                  </div>

                  <div className="border-t border-slate-100 my-1.5" />

                  <button
                    onClick={() => {
                      setGroupMenuOpen(false);
                      setGroupNameInput('');
                      setGroupBudgetInput('40000');
                      setGroupCurrencyInput('₹');
                      setWorkspaceError('');
                      setWorkspaceModalMode('create');
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm font-medium text-emerald-700 hover:bg-emerald-50 flex items-center gap-2.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create New Family Group</span>
                  </button>

                  <button
                    onClick={() => {
                      setGroupMenuOpen(false);
                      setJoinCodeInput('');
                      setWorkspaceError('');
                      setWorkspaceModalMode('join');
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Join Group with Code</span>
                  </button>

                  <button
                    onClick={() => {
                      setGroupMenuOpen(false);
                      setGroupNameInput(activeGroup.name);
                      setGroupBudgetInput(String(activeGroup.monthlyBudget || 0));
                      setGroupCurrencyInput(activeGroup.currency || '₹');
                      setMemberNameInput(displayName);
                      setWorkspaceError('');
                      setWorkspaceModalMode('settings');
                    }}
                    className="w-full px-3.5 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                  >
                    <Settings className="w-4 h-4" />
                    <span>Budget & Workspace Settings</span>
                  </button>

                  <div className="border-t border-slate-100 my-1.5" />

                  <button
                    onClick={handleSignOut}
                    className="w-full px-3.5 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2.5"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out ({user.email})</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Right Header Actions: Share Invite & Settings */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyInvite}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 text-xs font-semibold transition active:scale-95"
              title="Copy Invite Code to share with family"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">Invite:</span>
              <span className="font-mono font-bold">{activeGroup.inviteCode}</span>
            </button>

            <button
              onClick={() => {
                setGroupNameInput(activeGroup.name);
                setGroupBudgetInput(String(activeGroup.monthlyBudget || 0));
                setGroupCurrencyInput(activeGroup.currency || '₹');
                setMemberNameInput(displayName);
                setWorkspaceError('');
                setWorkspaceModalMode('settings');
              }}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
              title="Workspace & Budget Settings"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Dashboard Container */}
      <main className="max-w-4xl mx-auto px-4 pt-5 space-y-5">
        {/* Month Selector Bar */}
        <div className="flex items-center justify-between bg-white px-4 py-2.5 rounded-2xl border border-slate-200/80 shadow-2xs">
          <button
            onClick={() => changeMonth(-1)}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 transition active:scale-95"
            aria-label="Previous Month"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-600" />
            <span className="font-bold text-sm sm:text-base text-slate-900">
              {formattedSelectedMonth}
            </span>
          </div>

          <button
            onClick={() => changeMonth(1)}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 transition active:scale-95"
            aria-label="Next Month"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Monthly Budget & Summary Hero Card */}
        <section className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-2xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Total Spent in {formattedSelectedMonth.split(' ')[0]}
              </p>
              <div className="flex items-baseline gap-2.5 mt-1">
                <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                  {formatCurrency(totalSpent, currency)}
                </h2>
                {budgetInsights.budget > 0 && (
                  <span className="text-xs sm:text-sm font-medium text-slate-500">
                    of {formatCurrency(budgetInsights.budget, currency)} budget
                  </span>
                )}
              </div>
            </div>

            <button
              onClick={openAddExpenseModal}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-xs shadow-emerald-200 transition active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Add Expense</span>
            </button>
          </div>

          {budgetInsights.budget > 0 && (
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                <span
                  className={
                    budgetInsights.remaining < 0
                      ? 'text-rose-600'
                      : budgetInsights.pct >= 85
                      ? 'text-amber-600'
                      : 'text-emerald-700'
                  }
                >
                  {budgetInsights.remaining >= 0
                    ? `${formatCurrency(budgetInsights.remaining, currency)} left to spend`
                    : `${formatCurrency(Math.abs(budgetInsights.remaining), currency)} over budget`}
                </span>
                <span className="text-slate-500">{budgetInsights.pct}% used</span>
              </div>

              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    budgetInsights.remaining < 0
                      ? 'bg-rose-500'
                      : budgetInsights.pct >= 85
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${budgetInsights.pct}%` }}
                />
              </div>

              {budgetInsights.daysLeft > 0 && budgetInsights.remaining > 0 && (
                <p className="text-xs text-slate-500 mt-2.5">
                  Safe daily spend:{' '}
                  <span className="font-bold text-slate-800">
                    {formatCurrency(Math.round(budgetInsights.dailySafe), currency)}/day
                  </span>{' '}
                  for the remaining {budgetInsights.daysLeft} day{budgetInsights.daysLeft === 1 ? '' : 's'}.
                </p>
              )}
            </div>
          )}
        </section>

        {/* Analytics Grid: Category Breakdown & Member Split */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Category Breakdown */}
          <section className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">Spending by Category</h3>
              {selectedCategoryFilter !== 'all' && (
                <button
                  onClick={() => setSelectedCategoryFilter('all')}
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Clear filter
                </button>
              )}
            </div>

            {categoryStats.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                No expenses recorded for {formattedSelectedMonth} yet.
              </div>
            ) : (
              <div className="space-y-3">
                {categoryStats.map((cat) => {
                  const Icon = cat.icon;
                  const sharePct = totalSpent > 0 ? Math.round((cat.total / totalSpent) * 100) : 0;
                  const isSelected = selectedCategoryFilter === cat.id;

                  return (
                    <button
                      key={cat.id}
                      onClick={() =>
                        setSelectedCategoryFilter((prev) => (prev === cat.id ? 'all' : cat.id))
                      }
                      className={`w-full text-left p-2 -mx-2 rounded-xl transition ${
                        isSelected ? 'bg-emerald-50/90 ring-1 ring-emerald-300' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs sm:text-sm mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className={`w-6 h-6 rounded-lg ${cat.lightBg} ${cat.text} flex items-center justify-center`}>
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <span className="font-semibold text-slate-800">{cat.label}</span>
                          <span className="text-[11px] text-slate-400">({cat.count})</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">
                            {formatCurrency(cat.total, currency)}
                          </span>
                          <span className="text-[11px] font-medium text-slate-400 w-8 text-right">
                            {sharePct}%
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${sharePct}%`, backgroundColor: cat.barColor }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Family Member Split */}
          <section className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">Family Member Split</h3>
                {selectedMemberFilter !== 'all' && (
                  <button
                    onClick={() => setSelectedMemberFilter('all')}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Show all
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {memberStats.map((member) => {
                  const sharePct = totalSpent > 0 ? Math.round((member.total / totalSpent) * 100) : 0;
                  const isSelected = selectedMemberFilter === member.uid;

                  return (
                    <button
                      key={member.uid}
                      onClick={() =>
                        setSelectedMemberFilter((prev) => (prev === member.uid ? 'all' : member.uid))
                      }
                      className={`w-full flex items-center justify-between p-2.5 rounded-2xl border transition text-left ${
                        isSelected
                          ? 'bg-emerald-50/80 border-emerald-300'
                          : 'bg-slate-50/70 border-slate-100 hover:border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-full ${member.color} text-white font-bold text-xs flex items-center justify-center shrink-0`}
                        >
                          {getInitials(member.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {member.name} {member.uid === user?.uid ? '(You)' : ''}
                          </p>
                          <p className="text-xs text-slate-500">
                            {member.count} transaction{member.count === 1 ? '' : 's'} • {sharePct}% share
                          </p>
                        </div>
                      </div>
                      <span className="font-extrabold text-sm sm:text-base text-slate-900 pl-2">
                        {formatCurrency(member.total, currency)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {(activeGroup.members || []).length === 1 && (
              <div className="mt-4 p-3 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center justify-between gap-2">
                <p className="text-xs text-amber-900 font-medium">
                  Invite family members using code <span className="font-mono font-bold">{activeGroup.inviteCode}</span>
                </p>
                <button
                  onClick={handleCopyInvite}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold shrink-0 hover:bg-amber-700 transition"
                >
                  Copy Code
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Daily Transactions Feed */}
        <section className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-900 text-base">Daily Transactions</h3>
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-bold">
                {filteredExpenses.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search note, person..."
                  className="w-full pl-9 pr-7 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {(selectedCategoryFilter !== 'all' || selectedMemberFilter !== 'all') && (
                <button
                  onClick={() => {
                    setSelectedCategoryFilter('all');
                    setSelectedMemberFilter('all');
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 shrink-0"
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {groupedByDate.length === 0 ? (
            <div className="py-12 text-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <Wallet className="w-6 h-6" />
              </div>
              <p className="text-slate-700 font-semibold text-sm">No expenses found</p>
              <p className="text-slate-400 text-xs mt-1 max-w-xs mx-auto">
                Tap &ldquo;+ Add Expense&rdquo; below to record your first daily expense for {formattedSelectedMonth}.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {groupedByDate.map((dayGroup) => (
                <div key={dayGroup.date}>
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {dayGroup.label}
                    </span>
                    <span className="text-xs font-bold text-slate-700">
                      {formatCurrency(dayGroup.dayTotal, currency)}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {dayGroup.items.map((exp) => {
                      const cat =
                        CATEGORIES.find((c) => c.id === exp.category) ||
                        CATEGORIES[CATEGORIES.length - 1];
                      const CatIcon = cat.icon;

                      return (
                        <div
                          key={exp.id}
                          className="py-3 flex items-center justify-between gap-3 group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-10 h-10 rounded-2xl ${cat.lightBg} ${cat.text} flex items-center justify-center shrink-0`}
                            >
                              <CatIcon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-900 truncate">
                                {exp.note || cat.label}
                              </p>
                              <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                                <span className="font-medium text-slate-600">{cat.label}</span>
                                <span>•</span>
                                <span>Paid by {exp.paidByName || 'Member'}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-extrabold text-sm sm:text-base text-slate-900 mr-1">
                              {formatCurrency(exp.amount, currency)}
                            </span>

                            {deleteConfirmId === exp.id ? (
                              <div className="flex items-center gap-1 bg-rose-50 px-2 py-1 rounded-xl border border-rose-200">
                                <button
                                  onClick={() => handleDeleteExpense(exp.id)}
                                  className="text-xs font-bold text-rose-700 hover:underline px-1"
                                >
                                  Delete
                                </button>
                                <button
                                  onClick={() => setDeleteConfirmId(null)}
                                  className="text-xs font-medium text-slate-500 hover:text-slate-800 px-1"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-0.5">
                                <button
                                  onClick={() => openEditExpenseModal(exp)}
                                  className="p-2 rounded-xl text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition"
                                  title="Edit Expense"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setDeleteConfirmId(exp.id)}
                                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                  title="Delete Expense"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Floating Bottom Quick-Add CTA Button */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30">
        <button
          onClick={openAddExpenseModal}
          className="flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sm:text-base shadow-xl shadow-emerald-600/30 transition transform active:scale-95"
        >
          <Plus className="w-5 h-5 stroke-[2.5]" />
          <span>Add Expense</span>
        </button>
      </div>

      {/* --- MODAL 1: Sub-10-Second Add / Edit Expense Modal --- */}
      {expenseModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-base sm:text-lg text-slate-900">
                {editingExpense ? 'Edit Expense' : 'Quick Add Expense'}
              </h3>
              <button
                onClick={() => setExpenseModalOpen(false)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="p-5 space-y-4 max-h-[85vh] overflow-y-auto">
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 focus-within:border-emerald-500 focus-within:bg-white transition">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Amount
                </label>
                <div className="flex items-center">
                  <span className="text-2xl sm:text-3xl font-extrabold text-slate-400 mr-2">
                    {currency}
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0.01"
                    required
                    autoFocus
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="0"
                    className="w-full text-3xl sm:text-4xl font-extrabold text-slate-900 bg-transparent focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Category
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    const active = expCategory === cat.id;
                    return (
                      <button
                        type="button"
                        key={cat.id}
                        onClick={() => setExpCategory(cat.id)}
                        className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border text-center transition ${
                          active
                            ? `${cat.lightBg} ${cat.border} ${cat.text} ring-2 ring-emerald-500/40 font-bold`
                            : 'bg-white border-slate-200/80 text-slate-600 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        <Icon className="w-4 h-4 mb-1" />
                        <span className="text-[11px] leading-tight truncate w-full">
                          {cat.label.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  placeholder="e.g., Milk & vegetables, Electricity bill..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Paid By
                  </label>
                  <select
                    value={expPaidByUid}
                    onChange={(e) => setExpPaidByUid(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {(activeGroup.members || []).map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.name} {m.uid === user?.uid ? '(You)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingExpense}
                className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sm:text-base shadow-md shadow-emerald-200 transition active:scale-[0.99] disabled:opacity-60"
              >
                {savingExpense
                  ? 'Saving...'
                  : editingExpense
                  ? 'Save Changes'
                  : 'Save Expense'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL 2: Create / Join / Settings Workspace Modal --- */}
      {workspaceModalMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-base sm:text-lg text-slate-900">
                {workspaceModalMode === 'create' && 'Create New Family Group'}
                {workspaceModalMode === 'join' && 'Join Family Group'}
                {workspaceModalMode === 'settings' && 'Workspace & Budget Settings'}
              </h3>
              <button
                onClick={() => setWorkspaceModalMode(null)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {workspaceModalMode === 'join' ? (
              <form onSubmit={handleJoinGroup} className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Your Display Name in this Group
                  </label>
                  <input
                    type="text"
                    required
                    value={memberNameInput}
                    onChange={(e) => setMemberNameInput(e.target.value)}
                    placeholder="e.g., Sahithi"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    6-Character Invite Code
                  </label>
                  <input
                    type="text"
                    required
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="HOME-4829"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 text-base font-mono font-bold tracking-widest uppercase text-center bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {workspaceError && (
                  <p className="text-xs font-semibold text-rose-600">{workspaceError}</p>
                )}

                <button
                  type="submit"
                  disabled={savingWorkspace}
                  className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition"
                >
                  {savingWorkspace ? 'Joining...' : 'Join Workspace'}
                </button>
              </form>
            ) : (
              <form
                onSubmit={
                  workspaceModalMode === 'create'
                    ? handleCreateGroup
                    : handleUpdateGroupSettings
                }
                className="p-5 space-y-4"
              >
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Your Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={memberNameInput}
                    onChange={(e) => setMemberNameInput(e.target.value)}
                    placeholder="e.g., Mom, Dad, Sahithi..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Family / Group Name
                  </label>
                  <input
                    type="text"
                    required
                    value={groupNameInput}
                    onChange={(e) => setGroupNameInput(e.target.value)}
                    placeholder="e.g., Home Expenses"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Currency
                    </label>
                    <select
                      value={groupCurrencyInput}
                      onChange={(e) => setGroupCurrencyInput(e.target.value)}
                      className="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.symbol}>
                          {c.symbol} ({c.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Monthly Budget
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={groupBudgetInput}
                      onChange={(e) => setGroupBudgetInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                {workspaceModalMode === 'settings' && (
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Family Invite Code
                      </p>
                      <p className="text-base font-mono font-extrabold text-slate-900">
                        {activeGroup.inviteCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-800 flex items-center gap-1.5 shadow-2xs"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Invite</span>
                    </button>
                  </div>
                )}

                {workspaceError && (
                  <p className="text-xs font-semibold text-rose-600">{workspaceError}</p>
                )}

                <button
                  type="submit"
                  disabled={savingWorkspace}
                  className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-2xs transition"
                >
                  {savingWorkspace
                    ? 'Saving...'
                    : workspaceModalMode === 'create'
                    ? 'Create Family Workspace'
                    : 'Save Settings'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}