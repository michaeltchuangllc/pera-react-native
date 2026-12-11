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

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { solanaSeedVaultSource } from '../solanaSeedVaultSource'

const mocks = vi.hoisted(() => ({
    loadSolanaVaultSeeds: vi.fn(),
    requestSeedVaultPermission: vi.fn(),
    isPlatformSupported: vi.fn(),
    hasChain: vi.fn(),
    authorize: vi.fn(),
}))

vi.mock('@utils/seedVault', () => ({
    SOLANA_SEED_VAULT_PERMISSION: 'solana.permission',
    isSeedVaultPlatformSupported: mocks.isPlatformSupported,
    loadSolanaVaultSeeds: mocks.loadSolanaVaultSeeds,
    getSolanaSeedVaultBinding: () => ({ authorize: mocks.authorize }),
}))

vi.mock('../seedVaultPermission', () => ({
    requestSeedVaultPermission: mocks.requestSeedVaultPermission,
}))

vi.mock('@perawallet/wallet-extension-provider', () => ({
    getProvider: () => ({ chains: { has: mocks.hasChain } }),
}))

describe('solanaSeedVaultSource', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.requestSeedVaultPermission.mockResolvedValue(true)
    })

    it('is supported only on a platform with the Solana chain shipped', () => {
        mocks.isPlatformSupported.mockReturnValue(true)
        mocks.hasChain.mockReturnValue(false)
        expect(solanaSeedVaultSource.isSupported()).toBe(false)

        mocks.hasChain.mockReturnValue(true)
        expect(solanaSeedVaultSource.isSupported()).toBe(true)
        expect(mocks.hasChain).toHaveBeenCalledWith('solana')
    })

    it('returns null without loading seeds when the permission is denied', async () => {
        mocks.requestSeedVaultPermission.mockResolvedValue(false)

        await expect(solanaSeedVaultSource.loadSeeds()).resolves.toBeNull()

        expect(mocks.requestSeedVaultPermission).toHaveBeenCalledWith(
            'solana.permission',
        )
        expect(mocks.loadSolanaVaultSeeds).not.toHaveBeenCalled()
    })

    it('exposes every account without the internal key id', async () => {
        mocks.loadSolanaVaultSeeds.mockResolvedValue([
            {
                id: '5',
                name: 'Seed 5',
                accounts: [
                    {
                        index: 0,
                        keyId: '5/30',
                        address: 'A0',
                        publicKey: new Uint8Array(),
                    },
                    {
                        index: 1,
                        keyId: '5/31',
                        address: 'A1',
                        publicKey: new Uint8Array(),
                    },
                ],
            },
        ])

        await expect(solanaSeedVaultSource.loadSeeds()).resolves.toEqual([
            {
                id: '5',
                name: 'Seed 5',
                accounts: [
                    { index: 0, address: 'A0' },
                    { index: 1, address: 'A1' },
                ],
            },
        ])
    })

    it('authorizes through the Solana binding', async () => {
        mocks.authorize.mockResolvedValue(true)

        await expect(solanaSeedVaultSource.authorizeSeed()).resolves.toBe(true)
    })
})
