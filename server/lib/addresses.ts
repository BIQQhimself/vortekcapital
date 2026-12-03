import { randomInt } from 'node:crypto';
import { id, type Db, type Row } from './db.ts';
import type { AssetDef } from './money.ts';

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BECH32 = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';

function pick(alphabet: string, length: number) {
  return Array.from({ length }, () => alphabet[randomInt(alphabet.length)]).join('');
}

export function generateTestAddress(kind: AssetDef['addressKind']): string {
  switch (kind) {
    case 'btc-testnet':
      return `tb1q${pick(BECH32, 38)}`;
    case 'tron':
      return `T${pick(BASE58, 33)}`;
    case 'solana':
      return pick(BASE58, 44);
    default:
      throw new Error(`Unsupported address kind ${kind}`);
  }
}

const ADDRESS_PATTERNS: Record<AssetDef['addressKind'], RegExp> = {
  'btc-testnet': /^tb1q[0-9a-z]{38}$/,
  tron: /^T[1-9A-HJ-NP-Za-km-z]{33}$/,
  solana: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/,
};

export function addAddresses(db: Db, asset: AssetDef, addresses: string[], label = 'Added by Super Admin') {
  const pattern = ADDRESS_PATTERNS[asset.addressKind];
  const added: string[] = [];
  for (const raw of addresses) {
    const address = raw.trim();
    if (!address) continue;
    if (!pattern.test(address)) throw new Error(`That is not a valid ${asset.networkLabel} address: ${address.slice(0, 12)}…`);
    const exists = db.get('SELECT id FROM deposit_addresses WHERE address = ?', [address]);
    if (exists) continue;
    db.run('INSERT INTO deposit_addresses (id, asset, network, address, label, enabled, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)', [
      id('addr'),
      asset.asset,
      asset.network,
      address,
      label,
      db.now(),
    ]);
    added.push(address);
  }
  return added;
}

export function ensureAddressPool(db: Db, asset: AssetDef, count = 30) {
  const existing = db.get<{ count: number }>('SELECT COUNT(*) AS count FROM deposit_addresses WHERE asset = ? AND network = ?', [
    asset.asset,
    asset.network,
  ])!.count;
  for (let index = existing; index < count; index += 1) {
    db.run('INSERT INTO deposit_addresses (id, asset, network, address, label, enabled, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)', [
      id('addr'),
      asset.asset,
      asset.network,
      generateTestAddress(asset.addressKind),
      `Test pool ${index + 1}`,
      db.now(),
    ]);
  }
}

/** Reserves one unassigned address for a deposit. The address is never reused. */
export function assignAddress(db: Db, asset: AssetDef, depositId: string): string {
  return db.tx(() => {
    const candidate = db.get<Row>(
      `SELECT id, address FROM deposit_addresses
       WHERE asset = ? AND network = ? AND enabled = 1 AND assigned_deposit_id IS NULL
       ORDER BY created_at LIMIT 1`,
      [asset.asset, asset.network],
    );
    if (!candidate) {
      const created = { id: id('addr'), address: generateTestAddress(asset.addressKind) };
      db.run('INSERT INTO deposit_addresses (id, asset, network, address, label, enabled, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)', [
        created.id,
        asset.asset,
        asset.network,
        created.address,
        'Auto-generated on demand',
        db.now(),
      ]);
      db.run('UPDATE deposit_addresses SET assigned_deposit_id = ? WHERE id = ?', [depositId, created.id]);
      return created.address;
    }
    db.run('UPDATE deposit_addresses SET assigned_deposit_id = ? WHERE id = ?', [depositId, candidate.id]);
    return candidate.address as string;
  });
}
