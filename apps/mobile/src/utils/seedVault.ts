/*
 Copyright 2022-2026 Pera Wallet, LDA
 Licensed under the Apache License, Version 2.0 (the "License");
 you may not use this file except in compliance with the License.
 You may obtain a copy of the License at http://www.apache.org/licenses/LICENSE-2.0
 Unless required by applicable law or agreed to in writing, software
 distributed under the License is distributed on an "AS IS" BASIS,
 WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 See the License for the specific language governing permissions and
 limitations under the License
 */

import { Platform } from 'react-native'
import type { Optional } from '@perawallet/wallet-core-shared'
import {
    SEED_VAULT_PERMISSION,
    createSeedVaultServiceBinding,
    createSolanaSeedVaultServiceBinding,
    type SeedVaultKey,
    type SeedVaultServiceBinding,
    type SolanaSeedVaultServiceBinding,
} from '@algorandecosystem/seed-vault'

export { SEED_VAULT_PERMISSION }

export const SOLANA_SEED_VAULT_PERMISSION =
    'com.solanamobile.seedvault.ACCESS_SEED_VAULT'

type VaultAccount = {
    /** Position of the account within its seed. */
    index: number
    address: string
    publicKey: Uint8Array
}

export type VaultSeed = {
    id: string
    name: string
    accounts: VaultAccount[]
}

export type SolanaVaultSeed = Omit<VaultSeed, 'accounts'> & {
    accounts: (VaultAccount & { keyId: string })[]
}

let binding: Optional<SeedVaultServiceBinding>

// Created lazily so importing this module never touches the native module.
export const getSeedVaultBinding = (): SeedVaultServiceBinding => {
    binding ??= createSeedVaultServiceBinding()
    return binding
}

let solanaBinding: Optional<SolanaSeedVaultServiceBinding>

export const getSolanaSeedVaultBinding = (): SolanaSeedVaultServiceBinding => {
    solanaBinding ??= createSolanaSeedVaultServiceBinding()
    return solanaBinding
}

export const isSeedVaultPlatformSupported = (): boolean =>
    Platform.OS === 'android'

const seedIdOf = (key: SeedVaultKey): string =>
    String(key.metadata?.seedId ?? key.id.split('/')[0])

const accountIndexOf = (key: SeedVaultKey): number =>
    Number(key.metadata?.accountIndex ?? key.id.split('/')[1])

/** Lists the authorized seeds, each with the accounts the binding can address. */
export const loadVaultSeeds = async (): Promise<VaultSeed[]> => {
    const vault = getSeedVaultBinding()
    const keys = await vault.keys()
    const seeds = new Map<string, VaultSeed>()
    for (const key of keys) {
        const address = vault.address(key.id)
        if (!address) continue
        const seedId = seedIdOf(key)
        const seed = seeds.get(seedId) ?? {
            id: seedId,
            name: key.name ?? '',
            accounts: [],
        }
        seed.accounts.push({
            index: accountIndexOf(key),
            address,
            publicKey: key.publicKey,
        })
        seeds.set(seedId, seed)
    }
    return [...seeds.values()]
}

// The Solana vault names an account after the start of its address when the user never named it,
// which would otherwise surface as the seed's name; an empty name takes the numbered default.
const isAddressPrefix = (name: string, address: string): boolean =>
    name.length > 0 && address.startsWith(name.replace(/[….]+$/, ''))

// Solana accounts have no stable index, so the position within the seed stands in for it.
export const loadSolanaVaultSeeds = async (): Promise<SolanaVaultSeed[]> => {
    const vault = getSolanaSeedVaultBinding()
    const seeds = new Map<string, SolanaVaultSeed>()
    for (const key of await vault.keys()) {
        const address = vault.address(key.id)
        if (!address) continue
        const seedId = String(key.metadata?.authToken ?? key.id.split('/')[0])
        const seed = seeds.get(seedId) ?? {
            id: seedId,
            name: isAddressPrefix(key.name ?? '', address)
                ? ''
                : (key.name ?? ''),
            accounts: [],
        }
        seed.accounts.push({
            index: seed.accounts.length,
            keyId: key.id,
            address,
            publicKey: key.publicKey,
        })
        seeds.set(seedId, seed)
    }
    return [...seeds.values()]
}
