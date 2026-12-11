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

import { getProvider } from '@perawallet/wallet-extension-provider'
import {
    getSolanaSeedVaultBinding,
    isSeedVaultPlatformSupported,
    loadSolanaVaultSeeds,
    SOLANA_SEED_VAULT_PERMISSION,
} from '@utils/seedVault'
import { requestSeedVaultPermission } from './seedVaultPermission'
import type { SeedVaultSource } from './seedVaultTypes'

const SOLANA_CHAIN_ID = 'solana'

export const solanaSeedVaultSource: SeedVaultSource = {
    chainId: SOLANA_CHAIN_ID,
    // Hidden unless this build ships the Solana chain.
    isSupported: () =>
        isSeedVaultPlatformSupported() &&
        getProvider().chains.has(SOLANA_CHAIN_ID),
    loadSeeds: async () => {
        if (!(await requestSeedVaultPermission(SOLANA_SEED_VAULT_PERMISSION))) {
            return null
        }
        const seeds = await loadSolanaVaultSeeds()
        return seeds.map(({ id, name, accounts }) => ({
            id,
            name,
            accounts: accounts.map(({ index, address }) => ({
                index,
                address,
            })),
        }))
    },
    authorizeSeed: () => getSolanaSeedVaultBinding().authorize(),
}
