import { describe, it, expect, beforeEach } from 'vitest';
import {
  getConnectedUpiAccounts,
  getPrimaryUpiAccount,
  saveConnectedUpiAccounts,
  parseUpiString,
  lookupIfsc,
  matchEnvelopeForItem,
  buildUpiDeepLink,
  generateLocalExpenseRef,
  ConnectedUpiAccount,
} from '../upiService';
import { BudgetEnvelope } from '../../engine/budget';

const mockEnvelopes: BudgetEnvelope[] = [
  { id: 'env-1', categoryKey: 'budget.cat.food_groceries', allocated: 7000, spent: 4000, icon: 'Utensils', type: 'need' },
  { id: 'env-2', categoryKey: 'budget.cat.groceries_ration', allocated: 8000, spent: 3500, icon: 'ShoppingBag', type: 'need' },
  { id: 'env-3', categoryKey: 'budget.cat.commute', allocated: 3000, spent: 1200, icon: 'Bus', type: 'need' },
  { id: 'env-4', categoryKey: 'budget.cat.utilities_bills', allocated: 4000, spent: 2100, icon: 'Zap', type: 'need' },
  { id: 'env-5', categoryKey: 'budget.cat.weekend_hangouts', allocated: 4500, spent: 2000, icon: 'Coffee', type: 'want' },
];

describe('UPI Service & Auto-Expense System', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('UPI Account Connection & Management', () => {
    it('returns empty / null when no UPI account has been linked by the user', () => {
      expect(getConnectedUpiAccounts('earner')).toEqual([]);
      expect(getPrimaryUpiAccount('earner')).toBeNull();
      expect(getPrimaryUpiAccount('student')).toBeNull();
      expect(getPrimaryUpiAccount('household')).toBeNull();
    });

    it('persists and retrieves custom linked UPI accounts', () => {
      const customAcc: ConnectedUpiAccount = {
        id: 'custom-1',
        vpa: 'testuser@okhdfcbank',
        holderName: 'Test User',
        bankName: 'HDFC Bank',
        accountMasked: '•••• 1234',
        accountType: 'savings',
        isDefault: true,
        linkedAt: '2026-10-20',
      };

      saveConnectedUpiAccounts([customAcc], 'earner');
      const retrieved = getConnectedUpiAccounts('earner');
      expect(retrieved).toHaveLength(1);
      expect(retrieved[0].vpa).toBe('testuser@okhdfcbank');

      const primary = getPrimaryUpiAccount('earner');
      expect(primary?.vpa).toBe('testuser@okhdfcbank');
    });
  });

  describe('QR Code & UPI URI Parser', () => {
    it('parses standard Bharat UPI URI scheme correctly', () => {
      const uri = 'upi://pay?pa=ramesh.kirana@paytm&pn=Ramesh%20Kirana%20Store&am=380.00&cu=INR&tn=Weekly%20vegetables';
      const parsed = parseUpiString(uri);

      expect(parsed.isValid).toBe(true);
      expect(parsed.payeeVpa).toBe('ramesh.kirana@paytm');
      expect(parsed.payeeName).toBe('Ramesh Kirana Store');
      expect(parsed.amount).toBe(380);
      expect(parsed.note).toBe('Weekly vegetables');
    });

    it('parses raw VPA strings with auto-formatted name', () => {
      const raw = 'bluetokai.coffee@icici';
      const parsed = parseUpiString(raw);

      expect(parsed.isValid).toBe(true);
      expect(parsed.payeeVpa).toBe('bluetokai.coffee@icici');
      expect(parsed.payeeName).toContain('Bluetokai');
    });

    it('handles empty or malformed strings safely', () => {
      expect(parseUpiString('').isValid).toBe(false);
      expect(parseUpiString('not-a-upi-string').isValid).toBe(false);
    });

    it('parses real-world dynamic BharatQR/Merchant URIs with >12 NPCI params and % in merchant name', () => {
      const dynamicUri =
        'UPI://PAY?pa=BHARATPE.90012345@ok.axis&pn=100%25%20Fresh%20Kirana&mc=5411&tid=TXN123&tr=ORD999&tn=100%25%20Organic%20Veg&am=450.50&cu=INR&mode=02&purpose=00&orgid=159002&sign=MEUCIQD&ver=01&mam=10';
      const parsed = parseUpiString(dynamicUri);

      expect(parsed.isValid).toBe(true);
      expect(parsed.payeeVpa).toBe('BHARATPE.90012345@ok.axis');
      expect(parsed.payeeName).toBe('100% Fresh Kirana');
      expect(parsed.amount).toBe(450.5);
      expect(parsed.note).toBe('100% Organic Veg');
    });

    it('rejects disallowed schemes and malicious payloads', () => {
      expect(parseUpiString('javascript:alert(1)').isValid).toBe(false);
      expect(parseUpiString('data:text/html,<script>alert(1)</script>').isValid).toBe(false);
      expect(parseUpiString('file:///etc/passwd').isValid).toBe(false);
      expect(parseUpiString('https://evil.example/pay?pa=a@b&am=10').isValid).toBe(false);
      expect(parseUpiString('upi://pay?pa=valid@bank&am=10\u0000').isValid).toBe(false);
      expect(parseUpiString(`upi://pay?pa=valid@bank&am=10&x=${'a'.repeat(3000)}`).isValid).toBe(false);
    });

    it('validates sane UPI parameters (cap amount at ₹1,00,000, rejects negative/zero)', () => {
      expect(parseUpiString('upi://pay?pa=valid@bank&am=-50').isValid).toBe(false);
      expect(parseUpiString('upi://pay?pa=valid@bank&am=0').isValid).toBe(false);
      expect(parseUpiString('upi://pay?pa=valid@bank&am=9999999').isValid).toBe(false);
      expect(parseUpiString('upi://pay?pa=invalid-vpa-no-at&am=100').isValid).toBe(false);
      expect(parseUpiString('upi://pay?pa=valid@bank&cu=USD').isValid).toBe(false);
      expect(parseUpiString('upi://pay?pa=valid@bank&am=500&cu=INR').isValid).toBe(true);
    });
  });

  describe('IFSC Bank Lookup', () => {
    it('resolves bank name from standard Indian IFSC prefixes', () => {
      expect(lookupIfsc('SBIN0001234').bankName).toBe('State Bank of India');
      expect(lookupIfsc('SBIN0001234').isValid).toBe(true);

      expect(lookupIfsc('HDFC0000128').bankName).toBe('HDFC Bank');
      expect(lookupIfsc('HDFC0000128').isValid).toBe(true);

      expect(lookupIfsc('ICIC0000001').bankName).toBe('ICICI Bank');
      expect(lookupIfsc('ICIC0000001').isValid).toBe(true);

      expect(lookupIfsc('UTIB0000001').bankName).toBe('Axis Bank');
    });

    it('handles invalid or short IFSC codes', () => {
      expect(lookupIfsc('XYZ').isValid).toBe(false);
      expect(lookupIfsc('').isValid).toBe(false);
    });
  });

  describe('Auto-Categorization: Item Description to Budget Envelopes', () => {
    it('maps food items and restaurants to food envelope', () => {
      const res = matchEnvelopeForItem('Masala Dosa and Filter Coffee', mockEnvelopes, 'Udupi Cafe');
      expect(res.categoryKey).toBe('budget.cat.food_groceries');
      expect(res.isConfident).toBe(true);
    });

    it('maps groceries and kirana items to groceries envelope', () => {
      const res = matchEnvelopeForItem('Atta, Dal and Cooking Oil', mockEnvelopes, 'Ramesh Kirana');
      expect(res.categoryKey).toBe('budget.cat.groceries_ration');
      expect(res.isConfident).toBe(true);
    });

    it('maps commute and transport to commute envelope', () => {
      const res = matchEnvelopeForItem('Metro smartcard recharge and Auto fare', mockEnvelopes, 'Namma Metro');
      expect(res.categoryKey).toBe('budget.cat.commute');
      expect(res.isConfident).toBe(true);
    });

    it('maps electricity and power bills to utilities envelope', () => {
      const res = matchEnvelopeForItem('Monthly electricity and power charges', mockEnvelopes, 'BESCOM');
      expect(res.categoryKey).toBe('budget.cat.utilities_bills');
      expect(res.isConfident).toBe(true);
    });

    it('falls back gracefully to first envelope when description is generic', () => {
      const res = matchEnvelopeForItem('Miscellaneous item', mockEnvelopes);
      expect(res.matchedEnvelope).not.toBeNull();
      expect(res.isConfident).toBe(false);
    });
  });

  describe('Payment Deep Link & Reference Generator', () => {
    it('generates a valid UPI deep link URL', () => {
      const link = buildUpiDeepLink({
        payeeVpa: 'shop@upi',
        payeeName: 'Local Shop',
        amount: 450,
        note: 'Stationery items',
      });

      expect(link).toContain('upi://pay');
      expect(link).toContain('pa=shop%40upi');
      expect(link).toContain('am=450.00');
      expect(link).toContain('cu=INR');
    });

    it('generates a clearly local (non-payment) expense reference', () => {
      const ref = generateLocalExpenseRef();
      expect(ref).toMatch(/^PP-\d{6}-\d{6}$/);
    });
  });
});
