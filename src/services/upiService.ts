import { UserMode, BudgetEnvelope } from '../engine/budget';
import { Transaction, PaymentMode } from '../types';
import { storage } from '../storage';

export interface ConnectedUpiAccount {
  id: string;
  vpa: string;
  holderName: string;
  bankName: string;
  accountMasked: string;
  accountType: 'savings' | 'current';
  isDefault: boolean;
  linkedAt: string;
}

export interface PresetMerchantQR {
  id: string;
  name: string;
  vpa: string;
  defaultAmount: number;
  itemDescription: string;
  categoryHint: string;
  icon: string;
  tag: string;
}

export interface UpiPaymentRequest {
  payeeVpa?: string;
  payeeName: string;
  payeeAccountNumber?: string;
  payeeIfsc?: string;
  payeeBankName?: string;
  amount: number;
  itemDescription: string;
  envelopeId?: string;
  categoryKey?: string;
  upiPin?: string;
  payerVpa?: string;
  payerBankName?: string;
  payerAccountMasked?: string;
}

export interface UpiPaymentReceipt {
  success: boolean;
  transactionRef: string;
  timestamp: string;
  amount: number;
  itemDescription: string;
  categoryKey: string;
  envelopeId?: string;
  payeeName: string;
  payeeIdentifier: string; // VPA or masked account
  payerVpa: string;
  payerBank: string;
  mode: PaymentMode;
  /** Always true: this is an expense the user logged by hand, never a real payment. */
  selfReported: boolean;
  createdTransaction?: Transaction;
}

const STORAGE_UPI_KEY = 'pennypath_connected_upi';

export const DEFAULT_UPI_ACCOUNTS: Record<UserMode, ConnectedUpiAccount> = {
  earner: {
    id: 'upi-earner-1',
    vpa: 'arjun@okaxis',
    holderName: 'Arjun Sharma',
    bankName: 'HDFC Bank',
    accountMasked: '•••• 4821',
    accountType: 'savings',
    isDefault: true,
    linkedAt: '2026-09-01',
  },
  household: {
    id: 'upi-household-1',
    vpa: 'meena@okhdfcbank',
    holderName: 'Meena Patel',
    bankName: 'State Bank of India',
    accountMasked: '•••• 9104',
    accountType: 'savings',
    isDefault: true,
    linkedAt: '2026-08-15',
  },
  student: {
    id: 'upi-student-1',
    vpa: 'aarav@ybl',
    holderName: 'Aarav Verma',
    bankName: 'ICICI Bank',
    accountMasked: '•••• 3025',
    accountType: 'savings',
    isDefault: true,
    linkedAt: '2026-09-20',
  },
};

export const PRESET_MERCHANT_QRS: PresetMerchantQR[] = [
  {
    id: 'qr-kirana',
    name: 'Ramesh Kirana & General Store',
    vpa: 'ramesh.kirana@paytm',
    defaultAmount: 380,
    itemDescription: 'Weekly groceries & milk',
    categoryHint: 'budget.cat.groceries_ration',
    icon: 'ShoppingBag',
    tag: 'Daily Kirana',
  },
  {
    id: 'qr-chai',
    name: 'Blue Tokai Cafe & Bakery',
    vpa: 'bluetokai@icici',
    defaultAmount: 240,
    itemDescription: 'Cappuccino & croissant breakfast',
    categoryHint: 'budget.cat.food_groceries',
    icon: 'Coffee',
    tag: 'Food & Coffee',
  },
  {
    id: 'qr-pharmacy',
    name: 'Apollo 24|7 Pharmacy',
    vpa: 'apollo.meds@hdfcbank',
    defaultAmount: 650,
    itemDescription: 'Vitamins & first-aid medicines',
    categoryHint: 'budget.cat.utilities_bills',
    icon: 'Pill',
    tag: 'Healthcare',
  },
  {
    id: 'qr-metro',
    name: 'Namma Metro / FastTag Commute',
    vpa: 'commute.ride@axisbank',
    defaultAmount: 90,
    itemDescription: 'Metro SmartCard token recharge',
    categoryHint: 'budget.cat.commute',
    icon: 'Train',
    tag: 'Transport',
  },
  {
    id: 'qr-power',
    name: 'BESCOM Electricity Utility',
    vpa: 'bescom.bill@sbi',
    defaultAmount: 1420,
    itemDescription: 'October Home Power & Electricity bill',
    categoryHint: 'budget.cat.utilities_bills',
    icon: 'Zap',
    tag: 'Monthly Bill',
  },
  {
    id: 'qr-canteen',
    name: 'Campus Canteen & Stationery',
    vpa: 'canteen.campus@oksbi',
    defaultAmount: 120,
    itemDescription: 'Lunch thali & notebook',
    categoryHint: 'budget.cat.canteen_fun',
    icon: 'Utensils',
    tag: 'Campus Snack',
  },
];

const BANK_IFSC_MAP: Record<string, string> = {
  SBIN: 'State Bank of India',
  HDFC: 'HDFC Bank',
  ICIC: 'ICICI Bank',
  UTIB: 'Axis Bank',
  KKBK: 'Kotak Mahindra Bank',
  PUNB: 'Punjab National Bank',
  BARB: 'Bank of Baroda',
  CNRB: 'Canara Bank',
  UBIN: 'Union Bank of India',
  IDIB: 'Indian Bank',
  BKID: 'Bank of India',
  YESB: 'Yes Bank',
  IDFB: 'IDFC FIRST Bank',
  PYTM: 'Paytm Payments Bank',
  AIRP: 'Airtel Payments Bank',
  IOBA: 'Indian Overseas Bank',
  INDB: 'IndusInd Bank',
};

/**
 * Returns connected UPI accounts for current user (empty until the user links one).
 */
export function getConnectedUpiAccounts(mode: UserMode = 'earner'): ConnectedUpiAccount[] {
  try {
    const raw = storage.getSync<ConnectedUpiAccount[] | null>(`${STORAGE_UPI_KEY}_${mode}`, null);
    if (raw) {
      const parsed = raw;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Failed to parse stored UPI accounts', e);
  }
  return [];
}

/**
 * Saves connected UPI accounts for current user
 */
export function saveConnectedUpiAccounts(accounts: ConnectedUpiAccount[], mode: UserMode = 'earner'): void {
  try {
    storage.setSync(`${STORAGE_UPI_KEY}_${mode}`, accounts);
  } catch (e) {
    console.error('Failed to save UPI accounts', e);
  }
}

/**
 * Get active default account, or null if the user has not linked one yet.
 */
export function getPrimaryUpiAccount(mode: UserMode = 'earner'): ConnectedUpiAccount | null {
  const accounts = getConnectedUpiAccounts(mode);
  const found = accounts.find((a) => a.isDefault);
  return found || accounts[0] || null;
}

/**
 * Parses and strictly validates UPI QR codes or URI strings
 * Must start with upi://pay (or direct valid VPA) with sane parameters.
 * Rejects arbitrary URLs, script injections, negative amounts, or out-of-range amounts.
 */
export function parseUpiString(input: string): {
  payeeVpa: string;
  payeeName: string;
  amount?: number;
  note?: string;
  isValid: boolean;
  validationError?: string;
} {
  const clean = (input || '').trim();
  if (!clean) {
    return { payeeVpa: '', payeeName: '', isValid: false, validationError: 'Input is empty' };
  }

  // Bound the size and reject control characters: a real UPI URI is short ASCII.
  if (clean.length > 2048) {
    return { payeeVpa: '', payeeName: '', isValid: false, validationError: 'Content is too long for a UPI QR code' };
  }
  if (/[\u0000-\u001F\u007F]/.test(clean)) {
    return { payeeVpa: '', payeeName: '', isValid: false, validationError: 'Contains disallowed control characters' };
  }

  // Reject suspicious schemes immediately
  if (/^(javascript|data|file|vbscript|about):/i.test(clean)) {
    return { payeeVpa: '', payeeName: '', isValid: false, validationError: 'Disallowed scheme' };
  }

  // 1. Standard UPI URI scheme. A scanned code must be upi://pay and nothing else.
  if (/^upi:\/\/pay(\?|$)/i.test(clean)) {
    try {
      const url = new URL(clean.replace(/^upi:\/\/pay/i, 'http://dummy-upi-host'));

      // Real BharatQR / Paytm / PhonePe dynamic QRs often include 14-24 NPCI metadata params
      // (mc, tid, tr, sign, orgid, mam, ver, mode, purpose, etc.).
      if ([...url.searchParams.keys()].length > 32) {
        return { payeeVpa: '', payeeName: '', isValid: false, validationError: 'Too many UPI parameters' };
      }
      const pa = (url.searchParams.get('pa') || '').trim();
      const pn = (url.searchParams.get('pn') || '').trim();
      const am = (url.searchParams.get('am') || '').trim();
      const cu = (url.searchParams.get('cu') || 'INR').trim().toUpperCase();
      const tn = (url.searchParams.get('tn') || '').trim();

      // Validate VPA (allow dots/hyphens inside the PSP handle domain, e.g. @okaxis, @ok.axis)
      const vpaRegex = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z0-9](?:[a-zA-Z0-9.\-]{0,62}[a-zA-Z0-9])?$/;
      if (!pa || !vpaRegex.test(pa)) {
        return { payeeVpa: '', payeeName: '', isValid: false, validationError: 'Invalid recipient UPI VPA' };
      }

      // Validate currency
      if (cu && cu !== 'INR') {
        return { payeeVpa: pa, payeeName: '', isValid: false, validationError: 'Only INR currency is supported' };
      }

      // Validate amount (must be positive number and <= 1,00,000 standard retail UPI limit)
      let amountNum: number | undefined = undefined;
      if (am !== '') {
        if (!/^\d{1,6}(\.\d{1,2})?$/.test(am)) {
          return { payeeVpa: pa, payeeName: '', isValid: false, validationError: 'Malformed amount in UPI code' };
        }
        amountNum = parseFloat(am);
        if (isNaN(amountNum) || amountNum <= 0 || amountNum > 100000) {
          return {
            payeeVpa: pa,
            payeeName: '',
            isValid: false,
            validationError: 'Amount must be between ₹1 and ₹1,00,000',
          };
        }
      }

      // URL.searchParams already decodes percent-encoding; do NOT call decodeURIComponent again
      // (which crashes on literal '%' characters like "100% Pure").
      const decodedPn = pn ? pn.slice(0, 100) : pa.split('@')[0];
      const decodedTn = tn ? tn.slice(0, 200) : undefined;

      return {
        payeeVpa: pa,
        payeeName: decodedPn,
        amount: amountNum,
        note: decodedTn,
        isValid: true,
      };
    } catch {
      return { payeeVpa: '', payeeName: '', isValid: false, validationError: 'Malformed UPI URI structure' };
    }
  }

  // 2. Direct VPA entry: e.g. "sharma@okaxis" or "9876543210@paytm"
  const directVpaRegex = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z0-9](?:[a-zA-Z0-9.\-]{0,62}[a-zA-Z0-9])?$/;
  if (directVpaRegex.test(clean)) {
    const rawName = clean.split('@')[0].replace(/[._-]/g, ' ');
    const formattedName = rawName.charAt(0).toUpperCase() + rawName.slice(1);
    return {
      payeeVpa: clean,
      payeeName: formattedName,
      isValid: true,
    };
  }

  return {
    payeeVpa: '',
    payeeName: '',
    isValid: false,
    validationError: 'Please provide a valid upi://pay URI or a valid UPI ID (e.g. name@bank)',
  };
}

/**
 * Lookup bank name by IFSC code
 */
export function lookupIfsc(ifsc: string): { bankName: string; branch: string; isValid: boolean } {
  const clean = (ifsc || '').trim().toUpperCase();
  if (clean.length < 4) {
    return { bankName: '', branch: '', isValid: false };
  }
  const prefix = clean.substring(0, 4);
  const bankName = BANK_IFSC_MAP[prefix] || (clean.length >= 11 ? 'Verified Commercial Bank' : '');
  const isValid = Boolean(BANK_IFSC_MAP[prefix]) && clean.length === 11;
  const branch = isValid ? `Main Branch (${clean.substring(5)})` : '';
  return { bankName, branch, isValid };
}

/**
 * Smart Auto-Categorization: Matches user item description or merchant to budget envelopes
 */
export function matchEnvelopeForItem(
  itemDescription: string,
  envelopes: BudgetEnvelope[],
  merchantName: string = ''
): {
  matchedEnvelope: BudgetEnvelope | null;
  categoryKey: string;
  isConfident: boolean;
} {
  const text = `${itemDescription} ${merchantName}`.toLowerCase();

  const rules: { regex: RegExp; keywords: string[] }[] = [
    {
      regex: /grocer|kirana|ration|sabzi|vegetable|fruit|blinkit|zepto|instamart|dmart|bigbasket|milk|bread|amul|mother dairy|flour|atta|dal|oil/i,
      keywords: ['groceries_ration', 'food_groceries', 'food_mess'],
    },
    {
      regex: /cafe|coffee|chai|tea|dinner|lunch|breakfast|swiggy|zomato|burger|pizza|dosa|biryani|restaurant|canteen|snack|mcdonald|kfc|barista|starbucks/i,
      keywords: ['food_groceries', 'canteen_fun', 'family_dining', 'food_mess', 'weekend_hangouts'],
    },
    {
      regex: /metro|uber|ola|rapido|bus|auto|rickshaw|petrol|fuel|diesel|commute|transport|travel|train|irctc|fastag|cab/i,
      keywords: ['commute', 'transport', 'household_buffer'],
    },
    {
      regex: /power|electricity|bescom|tneb|gas|cylinder|indane|bill|wifi|airtel|jio|broadband|recharge|water|utility|utilities/i,
      keywords: ['utilities_bills', 'household_buffer'],
    },
    {
      regex: /shopping|amazon|flipkart|myntra|clothes|shoes|zara|h&m|electronics|phone|headphone|earphone|gadget/i,
      keywords: ['gadgets_shopping', 'canteen_fun', 'weekend_hangouts'],
    },
    {
      regex: /movie|cinema|pvr|inox|netflix|party|hangout|drink|beer|gaming|fun|concert|club/i,
      keywords: ['weekend_hangouts', 'canteen_fun', 'family_dining'],
    },
    {
      regex: /book|tuition|fee|college|school|stationery|course|exam|pen|notebook|class/i,
      keywords: ['kids_education', 'tuition_books', 'laptop_goal'],
    },
    {
      regex: /rent|pg|hostel|flat|maintenance|society/i,
      keywords: ['pg_rent', 'household_buffer'],
    },
    {
      regex: /doctor|medicine|pharmacy|apollo|hospital|clinic|meds|tablet|syrup|test|diagnostic/i,
      keywords: ['utilities_bills', 'household_buffer', 'emergency_stash'],
    },
  ];

  for (const rule of rules) {
    if (rule.regex.test(text)) {
      for (const kw of rule.keywords) {
        const found = envelopes.find((e) => e.categoryKey.toLowerCase().includes(kw));
        if (found) {
          return {
            matchedEnvelope: found,
            categoryKey: found.categoryKey,
            isConfident: true,
          };
        }
      }
    }
  }

  // Fallback to first available need/expense envelope
  const fallback = envelopes[0] || null;
  return {
    matchedEnvelope: fallback,
    categoryKey: fallback ? fallback.categoryKey : 'budget.cat.food_groceries',
    isConfident: false,
  };
}

/**
 * Builds standard UPI Intent Deep Link for mobile devices
 */
export function buildUpiDeepLink(params: {
  payeeVpa: string;
  payeeName: string;
  amount: number;
  note?: string;
}): string {
  const { payeeVpa, payeeName, amount, note } = params;
  const url = new URL('upi://pay');
  url.searchParams.set('pa', payeeVpa);
  url.searchParams.set('pn', payeeName);
  url.searchParams.set('am', amount.toFixed(2));
  url.searchParams.set('cu', 'INR');
  if (note) {
    url.searchParams.set('tn', note);
  }
  return url.toString();
}

/**
 * Local, human-readable reference for an expense the user logged by hand.
 * This is NOT a bank / NPCI reference: PennyPath never touches payment rails
 * and cannot verify that a payment happened.
 */
export function generateLocalExpenseRef(): string {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randomSuffix = Math.floor(100000 + Math.random() * 900000).toString();
  return `PP-${datePart}-${randomSuffix}`;
}
