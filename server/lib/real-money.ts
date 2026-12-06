export type ReadinessCheck = {
  key: string;
  label: string;
  ok: boolean;
  detail: string;
};

export type ReadinessReport = {
  requested: boolean;
  ready: boolean;
  mode: 'demo' | 'real';
  checks: ReadinessCheck[];
  blockedReason: string | null;
};

const REQUIRED_CONFIG = [
  { key: 'legal_entity', label: 'Legal entity', env: 'LEGAL_ENTITY_NAME' },
  { key: 'licence', label: 'Licence or registration', env: 'LICENCE_REFERENCE' },
  { key: 'jurisdictions', label: 'Operating jurisdictions', env: 'OPERATING_JURISDICTIONS' },
  { key: 'custody', label: 'Custody provider', env: 'CUSTODY_PROVIDER' },
  { key: 'kyc', label: 'KYC and AML provider', env: 'KYC_PROVIDER' },
  { key: 'banking', label: 'Banking and payout provider', env: 'BANKING_PROVIDER' },
  { key: 'market_data', label: 'Licensed market data', env: 'MARKET_DATA_PROVIDER' },
  { key: 'compliance', label: 'Compliance officer', env: 'COMPLIANCE_OFFICER' },
  { key: 'security', label: 'Security contact', env: 'SECURITY_CONTACT' },
  { key: 'email', label: 'Production email provider', env: 'EMAIL_PROVIDER' },
] as const;

export function realMoneyRequested(): boolean {
  return process.env.REAL_MONEY_ENABLED === 'true';
}

export function readinessReport(): ReadinessReport {
  const checks: ReadinessCheck[] = REQUIRED_CONFIG.map((item) => {
    const value = String(process.env[item.env] ?? '').trim();
    return {
      key: item.key,
      label: item.label,
      ok: value.length > 0,
      detail: value.length > 0 ? `Set via ${item.env}` : `Set ${item.env}`,
    };
  });

  // This build has demo custody, deposit and payout adapters only.
  checks.push({
    key: 'implementation',
    label: 'Licensed money adapters',
    ok: false,
    detail: 'No real custody, KYC or payout adapter is implemented in this build',
  });

  const ready = checks.every((check) => check.ok);
  const requested = realMoneyRequested();
  const missing = checks.filter((check) => !check.ok).map((check) => check.label);
  return {
    requested,
    ready,
    mode: requested && ready ? 'real' : 'demo',
    checks,
    blockedReason: requested && !ready ? `Real-money mode blocked: ${missing.join(', ')}` : null,
  };
}

export function assertRealMoneyAllowed(): void {
  if (!realMoneyRequested()) return;
  const report = readinessReport();
  const missing = report.checks.filter((check) => !check.ok).map((check) => check.label);
  throw new Error(
    `REAL_MONEY_ENABLED=true is not supported by this build. Missing or unavailable: ${missing.join(', ')}. ` +
      'Do not enable mainnet funds, custody or payouts without licensed providers and written approval.',
  );
}

export function platformMode(): 'demo' | 'real' {
  return readinessReport().mode;
}
