/**
 * Smart Expense Categorization Engine with Learning Capability.
 * 
 * Rules:
 * 1. Standard Indian Expense Categories:
 *    - Food & Groceries
 *    - Rent & Housing
 *    - Transportation
 *    - Shopping
 *    - Entertainment
 *    - Healthcare
 *    - Education
 *    - Utilities
 *    - Travel
 *    - Investments
 *    - Savings
 *    - Subscriptions
 *    - Other
 * 2. Intelligent keyword/merchant matching tailored for Indian merchants and bills.
 * 3. Learning system: Stores user-approved category overrides.
 *    Subsequent transactions with similar keywords prioritize learned rules over built-in defaults.
 */

import { CategorizationRule } from '../types';

export const STANDARD_CATEGORIES = [
  { key: 'budget.cat.food_groceries', label: 'Food & Groceries', icon: 'Utensils' },
  { key: 'budget.cat.pg_rent', label: 'Rent & Housing', icon: 'Home' },
  { key: 'budget.cat.commute', label: 'Transportation', icon: 'Bus' },
  { key: 'budget.cat.gadgets_shopping', label: 'Shopping', icon: 'ShoppingBag' },
  { key: 'budget.cat.weekend_hangouts', label: 'Entertainment', icon: 'Film' },
  { key: 'budget.cat.health_medical', label: 'Healthcare', icon: 'HeartPulse' },
  { key: 'budget.cat.tuition_books', label: 'Education', icon: 'GraduationCap' },
  { key: 'budget.cat.utilities_bills', label: 'Utilities', icon: 'Zap' },
  { key: 'budget.cat.travel_vacation', label: 'Travel', icon: 'Plane' },
  { key: 'budget.cat.investments_sip', label: 'Investments', icon: 'TrendingUp' },
  { key: 'budget.cat.emergency_sip', label: 'Savings', icon: 'Coins' },
  { key: 'budget.cat.subscriptions_digital', label: 'Subscriptions', icon: 'Sparkles' },
  { key: 'budget.cat.other', label: 'Other', icon: 'MoreHorizontal' },
] as const;

export type StandardCategoryKey = typeof STANDARD_CATEGORIES[number]['key'];

// Indian Merchant & Description Dictionary
const BUILTIN_CATEGORY_KEYWORDS: Record<StandardCategoryKey, string[]> = {
  'budget.cat.food_groceries': [
    'swiggy', 'zomato', 'blinkit', 'zepto', 'instamart', 'bigbasket', 'dmart', 'kirana',
    'supermarket', 'ration', 'grocery', 'chai', 'tea', 'tapri', 'samosa', 'dhaba', 'restaurant',
    'mcdonald', 'burger', 'domino', 'pizza', 'haldiram', 'starbucks', 'cafe', 'baker', 'eatfit',
    'freshmenu', 'kfc', 'biryani', 'sweet', 'mithai', 'sabzi', 'fruit', 'milk', 'mother dairy',
    'amul', 'bread', 'eggs', 'flour', 'atta', 'rice', 'dal', 'provisions'
  ],
  'budget.cat.pg_rent': [
    'rent', 'pg', 'hostel', 'coliving', 'stanza', 'zolo', 'house rent', 'flat maintenance',
    'society maintenance', 'landlord', 'security deposit', 'lease', 'room rent'
  ],
  'budget.cat.commute': [
    'uber', 'ola', 'rapido', 'auto', 'rickshaw', 'cab', 'taxi', 'metro', 'dmrc', 'bmrc',
    'bus', 'chalo', 'petrol', 'diesel', 'cng', 'bpcl', 'hpcl', 'iocl', 'fuel', 'toll',
    'fastag', 'parking', 'bike service', 'car wash', 'tyre', 'puncture', 'railway local'
  ],
  'budget.cat.gadgets_shopping': [
    'amazon', 'flipkart', 'myntra', 'ajio', 'meesho', 'nykaa', 'tata cliq', 'croma',
    'reliance digital', 'boat', 'clothes', 'shoes', 'electronics', 'earphone', 'headphone',
    'laptop', 'charger', 'apparel', 'fashion', 'zara', 'h&m', 'decathlon', 'lifestyle', 'westside'
  ],
  'budget.cat.weekend_hangouts': [
    'pvr', 'inox', 'cinepolis', 'movie', 'cinema', 'bookmyshow', 'bar', 'pub', 'brewery',
    'party', 'bowling', 'gaming', 'concert', 'club', 'nightout', 'weekend', 'amusement park'
  ],
  'budget.cat.health_medical': [
    'apollo', 'pharmacy', 'chemist', 'medplus', 'netmeds', '1mg', 'tata 1mg', 'practo',
    'doctor', 'hospital', 'clinic', 'dentist', 'dental', 'medicine', 'diagnostic', 'pathology',
    'blood test', 'health checkup', 'spectacles', 'lenskart', 'tablets'
  ],
  'budget.cat.tuition_books': [
    'tuition', 'coaching', 'college', 'school', 'university', 'allen', 'aakash', 'unacademy',
    'physicswallah', 'byju', 'coursera', 'udemy', 'edx', 'exam fee', 'books', 'stationery',
    'course', 'cert', 'certifications', 'xerox', 'photocopy'
  ],
  'budget.cat.utilities_bills': [
    'bescom', 'mseb', 'tneb', 'tata power', 'adani electricity', 'torrent power', 'electricity',
    'bijli', 'water bill', 'jal board', 'piped gas', 'indane', 'hp gas', 'bharat gas', 'cylinder',
    'broadband', 'wifi', 'airtel broadband', 'jio fiber', 'act fibernet', 'hathaway',
    'mobile recharge', 'airtel prepaid', 'jio recharge', 'vi recharge', 'dth', 'tata play'
  ],
  'budget.cat.travel_vacation': [
    'irctc', 'train ticket', 'flight', 'indigo', 'air india', 'spicejet', 'akasa', 'makemytrip',
    'goibibo', 'easemytrip', 'cleartrip', 'hotel', 'resort', 'airbnb', 'oyo', 'redbus',
    'abhibus', 'luggage', 'holiday', 'trip', 'goa', 'manali'
  ],
  'budget.cat.investments_sip': [
    'zerodha', 'kite', 'groww', 'angelone', 'upstox', 'kuvera', 'coin', 'indmoney', 'sip',
    'mutual fund', 'stocks', 'equity', 'nifty', 'etf', 'smallcase', 'demat', 'ppf', 'nps', 'sovereign gold'
  ],
  'budget.cat.emergency_sip': [
    'fixed deposit', 'recurring deposit', 'fd', 'rd', 'gold coin', 'digital gold',
    'emergency fund', 'stash', 'savings transfer', 'chit fund', 'kitty'
  ],
  'budget.cat.subscriptions_digital': [
    'netflix', 'spotify', 'prime video', 'amazon prime', 'hotstar', 'disney+', 'youtube premium',
    'apple', 'icloud', 'google one', 'chatgpt', 'openai', 'claude', 'github', 'gym', 'cult.fit',
    'membership'
  ],
  'budget.cat.other': [
    'atm withdrawal', 'cash', 'transfer to friend', 'gift', 'donation', 'misc', 'other'
  ]
};

import { storage } from '../storage';

const STORAGE_RULES_KEY = 'pennypath_user_categorization_rules';

export class CategorizationEngine {
  private static instance: CategorizationEngine;

  private userRules: CategorizationRule[] = [];

  private constructor() {
    this.loadUserRules();
  }

  public static getInstance(): CategorizationEngine {
    if (!CategorizationEngine.instance) {
      CategorizationEngine.instance = new CategorizationEngine();
    }
    return CategorizationEngine.instance;
  }

  private loadUserRules(): void {
    try {
      if (typeof window !== 'undefined') {
        const raw = storage.getSync<CategorizationRule[] | null>(STORAGE_RULES_KEY, null);
        if (raw) {
          this.userRules = raw;
        }
      }
    } catch (e) {
      console.warn('Could not load user categorization rules from localStorage', e);
    }
  }

  private saveUserRules(): void {
    try {
      if (typeof window !== 'undefined') {
        storage.setSync(STORAGE_RULES_KEY, this.userRules);
      }
    } catch (e) {
      console.warn('Could not save user categorization rules to localStorage', e);
    }
  }

  public getLearnedRules(): CategorizationRule[] {
    return [...this.userRules];
  }

  public deleteLearnedRule(id: string): void {
    this.userRules = this.userRules.filter((r) => r.id !== id);
    this.saveUserRules();
  }

  public clearAllLearnedRules(): void {
    this.userRules = [];
    this.saveUserRules();
  }

  /**
   * Learns from a user's manual correction or approval.
   * Extracts clean keywords from description and binds them to the chosen category.
   */
  public learnUserCorrection(description: string, categoryKey: string): CategorizationRule | null {
    if (!description || !categoryKey) return null;

    const sanitized = description.trim().toLowerCase();
    // Extract key merchant word or 1-3 words
    const keyword = sanitized
      .replace(/[0-9]/g, '')
      .replace(/[^\w\s]/gi, ' ')
      .trim()
      .split(/\s+/)
      .filter((w) => w.length >= 3)
      .slice(0, 3)
      .join(' ');

    if (!keyword || keyword.length < 3) return null;

    // Check if rule already exists
    const existingIdx = this.userRules.findIndex((r) => r.keyword === keyword);
    if (existingIdx >= 0) {
      this.userRules[existingIdx].categoryKey = categoryKey;
      this.userRules[existingIdx].userConfirmedCount += 1;
      this.userRules[existingIdx].confidence = Math.min(1.0, this.userRules[existingIdx].confidence + 0.1);
      this.saveUserRules();
      return this.userRules[existingIdx];
    }

    const newRule: CategorizationRule = {
      id: `rule-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      keyword,
      categoryKey,
      confidence: 0.95,
      userConfirmedCount: 1,
      createdAt: new Date().toISOString(),
    };

    this.userRules.unshift(newRule);
    this.saveUserRules();
    return newRule;
  }

  /**
   * Intelligently categorizes a transaction based on description, merchant, and notes.
   * Order of precedence:
   * 1. User-Learned Rules (highest priority, user corrected in past)
   * 2. Built-in Indian Merchant & Keyword Dictionary
   * 3. Fallback to 'budget.cat.food_groceries' (if food-like) or 'budget.cat.other'
   */
  public suggestCategory(
    description: string,
    rawMerchant?: string
  ): {
    categoryKey: string;
    confidence: number;
    source: 'learned_rule' | 'dictionary' | 'default';
    matchedKeyword?: string;
  } {
    const combined = `${description || ''} ${rawMerchant || ''}`.toLowerCase();

    // 1. Check user-learned rules first
    for (const rule of this.userRules) {
      if (combined.includes(rule.keyword)) {
        return {
          categoryKey: rule.categoryKey,
          confidence: rule.confidence,
          source: 'learned_rule',
          matchedKeyword: rule.keyword,
        };
      }
    }

    // 2. Check built-in Indian keyword dictionary with word boundary matching
    const categories = Object.keys(BUILTIN_CATEGORY_KEYWORDS) as StandardCategoryKey[];
    for (const catKey of categories) {
      const keywords = BUILTIN_CATEGORY_KEYWORDS[catKey];
      for (const kw of keywords) {
        // If keyword contains space or special chars, match substring; otherwise word boundary
        let isMatch = false;
        if (kw.length <= 4) {
          const regex = new RegExp(`\\b${kw}\\b`, 'i');
          isMatch = regex.test(combined);
        } else {
          isMatch = combined.includes(kw);
        }

        if (isMatch) {
          return {
            categoryKey: catKey,
            confidence: 0.85,
            source: 'dictionary',
            matchedKeyword: kw,
          };
        }
      }
    }

    // 3. Fallback default
    return {
      categoryKey: 'budget.cat.other',
      confidence: 0.2,
      source: 'default',
    };
  }
}

export const categorizationEngine = CategorizationEngine.getInstance();
