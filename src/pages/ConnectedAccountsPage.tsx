import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Trash2,
  Plus,
  Info,
  X,
  Lock,
  ArrowRight,
  ExternalLink,
  Smartphone,
  Eye,
  KeyRound,
  FileCheck2,
} from 'lucide-react';
import { ConnectedAccount, ConnectionStatus } from '../types';
import { syncEngine } from '../engine/syncEngine';
import { formatINR } from '../engine/currency';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';

export const ConnectedAccountsPage: React.FC = () => {
  const { t } = useTranslation();
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [selectedTransparencyAccount, setSelectedTransparencyAccount] = useState<ConnectedAccount | null>(null);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [newBankName, setNewBankName] = useState('Axis Bank');
  const [newAccountType, setNewAccountType] = useState<'savings' | 'current' | 'demat'>('savings');
  const [syncingAccountId, setSyncingAccountId] = useState<string | null>(null);
  const [syncSuccessToast, setSyncSuccessToast] = useState<string | null>(null);

  const loadAccounts = () => {
    setAccounts(syncEngine.getAccounts());
  };

  useEffect(() => {
    loadAccounts();
  }, []);

  const handleSyncAccount = async (accountId: string) => {
    setSyncingAccountId(accountId);
    // Simulate AA sync request latency
    await new Promise((resolve) => setTimeout(resolve, 1000));
    syncEngine.reconnectAccount(accountId);
    loadAccounts();
    setSyncingAccountId(null);
    setSyncSuccessToast('Account synchronized successfully via RBI Account Aggregator protocol.');
    setTimeout(() => setSyncSuccessToast(null), 4000);
  };

  const handleDisconnect = (accountId: string) => {
    syncEngine.disconnectAccount(accountId);
    loadAccounts();
  };

  const handleConnectNewAccount = () => {
    const randomMask = Math.floor(1000 + Math.random() * 9000).toString();
    syncEngine.addAccount({
      institutionName: newBankName,
      accountType: newAccountType,
      accountMasked: `•••• ${randomMask}`,
      connectionStatus: 'connected',
      lastSyncedAt: new Date().toISOString(),
      permissions: [
        'Read-only account balance',
        'Read-only 90-day transaction statement',
      ],
      provider: 'RBI Account Aggregator (Sahamati / Setu AA)',
      isDemo: false,
    });
    setIsConnectModalOpen(false);
    loadAccounts();
    setSyncSuccessToast(`Connected ${newBankName} account successfully in Consent Sandbox.`);
    setTimeout(() => setSyncSuccessToast(null), 4000);
  };

  const getStatusBadge = (status: ConnectionStatus) => {
    switch (status) {
      case 'connected':
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            Connected
          </span>
        );
      case 'sync_required':
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse" />
            Synchronization Required
          </span>
        );
      case 'pending':
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 border border-sky-300 flex items-center gap-1">
            Pending Consent
          </span>
        );
      case 'failed':
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-accent/15 text-accent border border-accent/30 flex items-center gap-1">
            Sync Failed
          </span>
        );
      case 'disconnected':
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-ink/10 text-ink/60 border border-ink/20 flex items-center gap-1">
            Disconnected
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-150">
      {/* Toast */}
      {syncSuccessToast && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2 shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{syncSuccessToast}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-ink/15">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-accent bg-accent/10 px-2 py-0.5 rounded">
              Account Aggregator Framework
            </span>
            <span className="text-xs text-ink/60 font-medium">
              RBI Regulated NBFC-AA Ecosystem
            </span>
          </div>
          <h1 className="font-fraunces text-2xl sm:text-3xl font-bold text-ink tracking-tight mt-1">
            Connected Accounts
          </h1>
          <p className="text-xs sm:text-sm text-ink/75 mt-0.5 max-w-2xl">
            Consent-based, read-only financial data access. PennyPath never asks for, transmits, or stores bank login passwords, OTPs, or UPI PINs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsConnectModalOpen(true)}
          className="touch-target px-4 py-2.5 bg-ink text-paper hover:bg-ink-light active:bg-ink-dark font-bold text-xs sm:text-sm rounded-btn shadow-xs flex items-center gap-2 self-start sm:self-auto transition-all"
        >
          <Plus className="w-4 h-4 text-sky" />
          <span>Connect Bank Account</span>
        </button>
      </div>

      {/* Architectural Notice: Indian Financial Ecosystem & Transparency */}
      <div className="p-4 rounded-card bg-sand/15 border border-ink/15 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-ink text-paper flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-sky" />
          </div>
          <div className="space-y-0.5">
            <h4 className="font-bold text-ink">
              How PennyPath Connects to Financial Institutions
            </h4>
            <p className="text-ink/75 leading-relaxed">
              In India, direct automated bank screen-scraping is dangerous and prohibited. PennyPath operates strictly on the <strong>Reserve Bank of India (RBI) Account Aggregator (AA) framework</strong>. Data is fetched only with your explicit, cryptographically signed, revocable consent.
            </p>
          </div>
        </div>

        <Badge variant="sand" size="sm" className="shrink-0">
          Consent-Driven • Read-Only
        </Badge>
      </div>

      {/* Connected Accounts List */}
      {accounts.length === 0 ? (
        <div className="p-8 rounded-card bg-sand/15 border border-ink/15 text-center space-y-2">
          <Building2 className="w-8 h-8 text-ink/60 mx-auto" />
          <h2 className="font-fraunces text-lg font-bold text-ink">No bank accounts connected yet</h2>
          <p className="text-xs text-ink/75 max-w-md mx-auto">
            Connect a read-only bank or demat account via RBI Account Aggregator consent sandbox to preview balances.
          </p>
          <button
            type="button"
            onClick={() => setIsConnectModalOpen(true)}
            className="touch-target mt-2 px-4 py-2 bg-ink text-paper text-xs font-bold rounded-btn inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-sky" />
            <span>Connect Bank Account</span>
          </button>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {accounts.map((acc) => {
          const isSyncing = syncingAccountId === acc.id;
          return (
            <Card key={acc.id} className="relative overflow-hidden shadow-xs hover:border-ink/30 transition-all flex flex-col justify-between">
              <div>
                {/* Account Card Header */}
                <CardHeader className="pb-3 border-b border-ink/10">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-sand/30 flex items-center justify-center text-ink font-fraunces font-bold text-base">
                        <Building2 className="w-5 h-5 text-accent" />
                      </div>
                      <div>
                        <CardTitle className="text-sm font-bold text-ink">
                          {acc.institutionName}
                        </CardTitle>
                        <span className="text-[11px] font-mono text-ink/60 capitalize">
                          {acc.accountType} • {acc.accountMasked}
                        </span>
                      </div>
                    </div>
                    {getStatusBadge(acc.connectionStatus)}
                  </div>
                </CardHeader>

                <CardContent className="pt-3 pb-3 space-y-3 text-xs">
                  {acc.syncErrorMessage && (
                    <div className="p-2 rounded bg-amber-50 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{acc.syncErrorMessage}</span>
                    </div>
                  )}

                  {/* Permissions & Provider Info */}
                  <div className="space-y-1.5 text-[11px] text-ink/75">
                    <div className="flex items-center justify-between">
                      <span className="text-ink/60">Provider:</span>
                      <span className="font-semibold text-ink truncate max-w-[170px]" title={acc.provider}>
                        {acc.provider}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-ink/60">Last Synced:</span>
                      <span className="font-mono text-ink font-medium">
                        {new Date(acc.lastSyncedAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Granted Permissions Snippet */}
                  <div className="pt-2 border-t border-ink/10">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-ink/60 block mb-1">
                      Data Permissions Granted:
                    </span>
                    <ul className="text-[11px] text-ink/80 space-y-0.5 list-disc list-inside">
                      {acc.permissions.map((p, idx) => (
                        <li key={idx} className="truncate">{p}</li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </div>

              {/* Card Action Footer */}
              <div className="p-3 bg-sand/10 border-t border-ink/10 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedTransparencyAccount(acc)}
                  className="touch-target text-[11px] font-bold text-accent hover:underline flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Transparency Details</span>
                </button>

                <div className="flex items-center gap-1.5">
                  {acc.connectionStatus === 'connected' || acc.connectionStatus === 'sync_required' ? (
                    <>
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={() => handleSyncAccount(acc.id)}
                        className="touch-target p-1.5 rounded-btn bg-paper border border-ink/20 hover:border-ink text-ink text-[11px] font-semibold flex items-center gap-1"
                        title="Synchronize transactions"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                        <span>{isSyncing ? 'Syncing...' : 'Sync'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDisconnect(acc.id)}
                        className="touch-target p-1.5 rounded-btn text-accent hover:bg-accent/10 transition-colors"
                        title="Revoke access & disconnect"
                        aria-label="Revoke access"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSyncAccount(acc.id)}
                      className="touch-target px-2.5 py-1 rounded-btn bg-ink text-paper text-[11px] font-bold"
                    >
                      Reconnect
                    </button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
      )}

      {/* Integration Transparency Drawer / Modal */}
      {selectedTransparencyAccount && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/75 backdrop-blur-xs animate-in fade-in"
        >
          <div className="bg-paper text-ink rounded-card border border-ink/20 shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-ink/15 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-ink text-paper flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5 text-sky" />
                </div>
                <div>
                  <h3 className="font-fraunces text-base sm:text-lg font-bold text-ink">
                    Integration Transparency: {selectedTransparencyAccount.institutionName}
                  </h3>
                  <span className="text-xs text-ink/60">
                    Consent-Driven Data Access Protocol
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTransparencyAccount(null)}
                className="touch-target p-1.5 rounded-btn hover:bg-sand/30"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs leading-relaxed">
              <div className="space-y-1">
                <h4 className="font-bold text-ink text-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-sand/40 flex items-center justify-center text-[10px]">1</span>
                  What information is accessed?
                </h4>
                <p className="text-ink/75 pl-7">
                  Only read-only transaction narration, timestamp, amount, and account balances from the past 90 days. We <strong>never</strong> access your account credentials, login passwords, debit card numbers, CVVs, or OTPs.
                </p>
              </div>

              <div className="space-y-1">
                <h4 className="font-bold text-ink text-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-sand/40 flex items-center justify-center text-[10px]">2</span>
                  Why is this information needed?
                </h4>
                <p className="text-ink/75 pl-7">
                  Solely to automatically populate your budget envelopes, calculate your monthly spending pace, and eliminate manual expense recording.
                </p>
              </div>

              <div className="space-y-1">
                <h4 className="font-bold text-ink text-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-sand/40 flex items-center justify-center text-[10px]">3</span>
                  Who processes this information?
                </h4>
                <p className="text-ink/75 pl-7">
                  Data is routed exclusively through RBI-licensed NBFC Account Aggregators (such as Sahamati / Setu AA / Anumati). Processing and categorization logic occur entirely within your local browser runtime.
                </p>
              </div>

              <div className="space-y-1">
                <h4 className="font-bold text-ink text-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-sand/40 flex items-center justify-center text-[10px]">4</span>
                  Whether information is stored?
                </h4>
                <p className="text-ink/75 pl-7">
                  Raw transactions are stored only in your private, row-level encrypted local storage or your dedicated Supabase database schema. Data is never aggregated, sold to advertisers, or shared with third-party brokers.
                </p>
              </div>

              <div className="space-y-1">
                <h4 className="font-bold text-ink text-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-sand/40 flex items-center justify-center text-[10px]">5</span>
                  How often does synchronization occur?
                </h4>
                <p className="text-ink/75 pl-7">
                  Only when you click "Sync Now" or open the application. No automated background pulls occur without active session consent.
                </p>
              </div>

              <div className="space-y-1">
                <h4 className="font-bold text-ink text-sm flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-sand/40 flex items-center justify-center text-[10px]">6</span>
                  How can users disconnect the integration?
                </h4>
                <p className="text-ink/75 pl-7">
                  Clicking "Revoke Access" immediately terminates the Account Aggregator consent token and removes the linked connection handle from your profile.
                </p>
              </div>
            </div>

            <div className="p-4 border-t border-ink/15 bg-sand/10 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  handleDisconnect(selectedTransparencyAccount.id);
                  setSelectedTransparencyAccount(null);
                }}
                className="touch-target px-3 py-2 rounded-btn bg-accent/15 hover:bg-accent/25 text-accent font-bold text-xs"
              >
                Revoke Consent & Disconnect
              </button>
              <button
                type="button"
                onClick={() => setSelectedTransparencyAccount(null)}
                className="touch-target px-4 py-2 rounded-btn bg-ink text-paper font-bold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Connect Account via Account Aggregator Modal */}
      {isConnectModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/75 backdrop-blur-xs animate-in fade-in"
        >
          <div className="bg-paper text-ink rounded-card border border-ink/20 shadow-2xl w-full max-w-md space-y-4 p-5">
            <div className="flex items-center justify-between pb-3 border-b border-ink/10">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-accent" />
                <h3 className="font-fraunces text-base font-bold text-ink">
                  Link Account via Account Aggregator
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsConnectModalOpen(false)}
                className="touch-target p-1 text-ink/60 hover:text-ink rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-lg bg-sand/20 border border-sand/40 text-[11px] text-ink/75 space-y-1">
              <p className="font-bold text-ink">
                Consent Sandbox Mode (RBI AA Simulator)
              </p>
              <p>
                In production, this flow redirects to your RBI-approved Account Aggregator app (Anumati, Setu, or Sahamati) for OTP-verified consent.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-ink block mb-1">
                  Select Financial Institution
                </label>
                <select
                  aria-label="Select Financial Institution"
                  value={newBankName}
                  onChange={(e) => setNewBankName(e.target.value)}
                  className="w-full min-h-[44px] p-2.5 rounded-btn border border-ink/20 font-semibold bg-sand/10 focus:bg-paper"
                >
                  <option value="Axis Bank">Axis Bank</option>
                  <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
                  <option value="State Bank of India">State Bank of India</option>
                  <option value="HDFC Bank">HDFC Bank</option>
                  <option value="ICICI Bank">ICICI Bank</option>
                  <option value="Zerodha Broking Ltd">Zerodha Broking Ltd (Demat)</option>
                  <option value="Groww / Nextbillion">Groww (MF & Demat)</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-ink block mb-1">
                  Account Type
                </label>
                <select
                  aria-label="Account Type"
                  value={newAccountType}
                  onChange={(e) => setNewAccountType(e.target.value as any)}
                  className="w-full min-h-[44px] p-2.5 rounded-btn border border-ink/20 font-semibold bg-sand/10 focus:bg-paper"
                >
                  <option value="savings">Savings Account</option>
                  <option value="current">Current Account</option>
                  <option value="demat">Demat / Investment Account</option>
                </select>
              </div>

              <div className="pt-2">
                <span className="text-[10px] font-bold uppercase text-ink/60 block mb-1">
                  Required Consent Artifact:
                </span>
                <div className="p-2.5 rounded bg-paper border border-ink/15 text-[11px] text-ink/75 space-y-1">
                  <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Purpose: Financial Management & Budgeting</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Scope: Read-Only Balance & Transaction History</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Validity: 90 Days (Revocable anytime)</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-ink/10">
              <button
                type="button"
                onClick={() => setIsConnectModalOpen(false)}
                className="touch-target flex-1 py-2 text-xs font-semibold text-ink/70 border border-ink/20 rounded-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConnectNewAccount}
                className="touch-target flex-1 py-2 text-xs font-bold text-paper bg-ink hover:bg-ink-light rounded-btn shadow-xs"
              >
                Approve & Link Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
