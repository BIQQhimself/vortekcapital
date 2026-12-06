export type Role = "user" | "admin";

export type User = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
  status: string;
  isMember: boolean;
  passwordResetRequired: boolean;
  createdAt: number;
  availableUsd: number;
  reservedUsd: number;
  pinSet: boolean;
  pinResetRequired: boolean;
};

export type PinStatus = { isSet: boolean; lockedUntil: number | null; resetRequired: boolean };

export type Session = {
  user: User | null;
  pin?: PinStatus;
  securityCheckExpiresAt?: string | null;
  notificationsUnread?: number;
  adminUnreadSupport?: number;
};

export type CoinOption = {
  asset: string;
  name: string;
  network: string;
  networkLabel: string;
  decimals: number;
  enabled: boolean;
  minConfirmations: number;
  testOnly: boolean;
};

export type Deposit = {
  id: string;
  asset: string;
  network: string;
  networkLabel: string;
  address: string;
  amountCrypto: string | null;
  amountUsd: number | null;
  status: string;
  statusLabel: string;
  txHash: string | null;
  quote: { price: number; source: string; fetchedAt: number; simulated: boolean } | null;
  detectedAt: number | null;
  verifiedAt: number | null;
  reviewedAt: number | null;
  reviewReason: string | null;
  expiresAt: number;
  createdAt: number;
};

export type AdminDeposit = Deposit & { userId: string; userEmail: string; userName: string };

export type Withdrawal = {
  id: string;
  asset: string;
  network: string;
  networkLabel: string;
  destination: string;
  amountUsd: number;
  feeUsd: number;
  netUsd: number;
  status: string;
  statusLabel: string;
  requestedAt: number;
  reviewedAt: number | null;
  declineReason: string | null;
  payoutTxHash: string | null;
  payoutConfirmedAt: number | null;
};

export type AdminWithdrawal = Withdrawal & { userId: string; userEmail?: string; userName?: string };

export type Asset = {
  symbol: string;
  name: string;
  assetClass: string;
  provider: string;
  availability: "available" | "unavailable" | "restricted";
  enabled: boolean;
  tradable: boolean;
  note: string | null;
  price: number | null;
  source: string | null;
  fetchedAt: number | null;
  stale: boolean;
  simulated: boolean;
  reason: string | null;
  minExpirySeconds: number;
};

export type Trade = {
  id: string;
  symbol: string;
  direction: "up" | "down";
  stakeUsd: number;
  payoutUsd: number;
  profitUsd: number;
  entryPrice: number;
  exitPrice: number | null;
  entryAt: number;
  expiresAt: number;
  status: "open" | "paused" | "won" | "lost" | "void";
  statusLabel: string;
  note: string | null;
  feed: string;
  settledAt: number | null;
};

export type Plan = {
  id: number;
  slug: string;
  name: string;
  theme: string;
  summary: string;
  minUsd: number;
  termDays: number;
  risk: "Low" | "Moderate" | "High" | "Very high";
  exitRule: string;
  image: string;
  imageCredit: string;
  imageLicense: string;
  illustrative: boolean;
  volatilityBps: number;
  enabled: boolean;
};

export type PlanPerformance = {
  day: number;
  pnlUsd: number;
  creditedUsd: number;
  postedAt: number;
  note: string | null;
};

export type Position = {
  id: string;
  planId: number;
  planName: string;
  theme: string;
  risk: string;
  principalUsd: number;
  status: "active" | "matured";
  openedAt: number;
  maturesAt: number;
  releasedAt: number | null;
  creditedGainsUsd: number;
  daysElapsed: number;
  termDays: number;
  nextPostAt: number | null;
  performance: PlanPerformance[];
};

export type Quote = {
  symbol: string;
  name: string;
  assetClass: string;
  price: number;
  changePct: number | null;
  source: string;
  fetchedAt: number | null;
  stale: boolean;
  simulated: boolean;
};

export type DashboardData = {
  portfolio: {
    availableUsd: number;
    reservedUsd: number;
    lockedUsd: number;
    totalUsd: number;
    pendingDepositsUsd: number;
    pendingDepositsCount: number;
    openTrades: number;
    activePlans: number;
  };
  watchlist: Quote[];
  openTrades: {
    id: string;
    symbol: string;
    direction: "up" | "down";
    stakeUsd: number;
    entryPrice: number;
    expiresAt: number;
    status: string;
  }[];
  positions: {
    id: string;
    planName: string;
    theme: string;
    principalUsd: number;
    creditedGainsUsd: number;
    status: string;
    maturesAt: number;
  }[];
  activity: { id: string; kind: string; amountUsd: number; reason: string | null; createdAt: number }[];
  notificationsUnread: number;
  marketHealth: { status: string; last_checked_at: number | null; last_error: string | null } | null;
};

export type Notification = {
  id: string;
  kind: string;
  title: string;
  body: string;
  link: string | null;
  readAt: number | null;
  createdAt: number;
};

export type TransactionItem = {
  id: string;
  type: string;
  kind: string;
  title: string;
  detail: string | null;
  amountUsd: number;
  createdAt: number;
  status: string;
  refType?: string | null;
  refId?: string | null;
  txHash?: string | null;
  quote?: { price: number; source: string; fetchedAt: number } | null;
};

export type Thread = {
  id: string;
  topic: string;
  subject: string;
  status: "open" | "waiting" | "closed";
  unreadAdmin: number;
  unreadUser: number;
  lastMessageAt: number;
  createdAt: number;
  userEmail?: string;
  userName?: string;
};

export type ThreadMessage = {
  id: string;
  senderRole: "user" | "admin";
  body: string;
  createdAt: number;
  readAt: number | null;
};

export type ThreadDetail = Thread & { messages: ThreadMessage[] };

export type ProviderHealth = {
  key: string;
  name: string;
  kind: string;
  enabled: boolean;
  status: string;
  reason: string | null;
  lastCheckedAt: number | null;
  requiresKey: boolean;
  keyPresent: boolean | null;
  lastError: string | null;
};

export type Voucher = {
  id: string;
  code: string;
  amountUsd: number;
  kind: string;
  maxRedemptions: number;
  redeemedCount: number;
  status: string;
  expiresAt: number | null;
  createdAt: number;
  note: string | null;
  redemptions: { user_id: string; email: string; full_name: string; redeemed_at: number; amount_cents: number }[];
};

export type AdminOverview = {
  queues: {
    pendingDeposits: number;
    pendingDepositsUsd: number;
    pendingWithdrawals: number;
    pendingWithdrawalsUsd: number;
    unreadSupport: number;
    depositExceptions: number;
  };
  totals: { users: number; availableUsd: number; reservedUsd: number };
  clock: { offsetMs: number; now: number; simulated: boolean };
  outboxCount: number;
  securityCheckExpiresAt: number | null;
  recentActivity: {
    id: string;
    action: string;
    actorEmail: string | null;
    targetType: string | null;
    targetId: string | null;
    reason: string | null;
    createdAt: number;
  }[];
  market: ProviderHealth[];
  readiness: {
    requested: boolean;
    ready: boolean;
    mode: "demo" | "real";
    blockedReason: string | null;
    checks: { key: string; label: string; ok: boolean; detail: string }[];
  };
};

export type AdminUserDetail = User & {
  activity: { id: string; action: string; created_at: number; reason: string | null; actor_id: string | null }[];
  adjustments: { id: string; kind: string; amountUsd: number; reason: string | null; actorId: string | null; createdAt: number; balanceAfterUsd: number }[];
  ledger: { id: string; kind: string; amountUsd: number; reason: string | null; createdAt: number; availableAfterUsd: number; reservedAfterUsd: number }[];
  supportThreads: { id: string; topic: string; subject: string; status: string; last_message_at: number }[];
  deposits: { id: string; asset: string; amount_crypto: string | null; amount_usd_cents: number | null; status: string; created_at: number }[];
  withdrawals: { id: string; amount_usd_cents: number; status: string; requested_at: number }[];
};

export type Candle = { t: number; o: number; h: number; l: number; c: number };
