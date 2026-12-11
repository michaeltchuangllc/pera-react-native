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

const binding = vi.hoisted(() => ({
    keys: vi.fn(),
    address: vi.fn(),
}))

vi.mock('@algorandecosystem/seed-vault', () => ({
    SEED_VAULT_PERMISSION: 'perm',
    createSeedVaultServiceBinding: () => binding,
    createSolanaSeedVaultServiceBinding: () => binding,
}))

import { loadSolanaVaultSeeds, loadVaultSeeds } from '../seedVault'

const key = (seedId: string, accountIndex: number, name: string) => ({
    id: `${seedId}/${accountIndex}`,
    algorithm: 'Falcon-1024',
    publicKey: new Uint8Array([accountIndex]),
    name,
    metadata: { seedId, accountIndex },
})

describe('loadVaultSeeds', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('groups keys into seeds and resolves addresses through the binding', async () => {
        binding.keys.mockResolvedValue([
            key('1', 0, 'First'),
            key('1', 1, 'First'),
            key('2', 0, 'Second'),
        ])
        binding.address.mockImplementation((id: string) => `ADDR_${id}`)

        const seeds = await loadVaultSeeds()

        expect(seeds.map(({ id, accounts }) => [id, accounts.length])).toEqual([
            ['1', 2],
            ['2', 1],
        ])
        expect(seeds[0].accounts[1]).toEqual({
            index: 1,
            address: 'ADDR_1/1',
            publicKey: new Uint8Array([1]),
        })
    })

    it('skips keys the binding has no address for', async () => {
        binding.keys.mockResolvedValue([key('1', 0, 'First')])
        binding.address.mockReturnValue(undefined)

        await expect(loadVaultSeeds()).resolves.toEqual([])
    })
})

describe('loadSolanaVaultSeeds', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('groups keys by auth token and indexes accounts by position', async () => {
        const solanaKey = (authToken: string, accountId: string) => ({
            id: `${authToken}/${accountId}`,
            algorithm: 'Ed25519',
            publicKey: new Uint8Array([1]),
            name: 'Solana seed',
            metadata: { authToken, accountId },
        })
        binding.keys.mockResolvedValue([
            solanaKey('5', '30'),
            solanaKey('5', '31'),
        ])
        binding.address.mockImplementation((id: string) => `SOL_${id}`)

        const seeds = await loadSolanaVaultSeeds()

        expect(seeds).toHaveLength(1)
        expect(seeds[0].id).toBe('5')
        expect(
            seeds[0].accounts.map(({ index, keyId, address }) => [
                index,
                keyId,
                address,
            ]),
        ).toEqual([
            [0, '5/30', 'SOL_5/30'],
            [1, '5/31', 'SOL_5/31'],
        ])
    })
    it('drops a seed name that is just the start of an account address', async () => {
        const solanaKey = (name: string) => ({
            id: '5/30',
            algorithm: 'Ed25519',
            publicKey: new Uint8Array([1]),
            name,
            metadata: { authToken: '5', accountId: '30' },
        })
        binding.address.mockReturnValue('3HApnvjEo6Qk9ExampleAddress')

        binding.keys.mockResolvedValue([solanaKey('3HApnvjEo6')])
        await expect(loadSolanaVaultSeeds()).resolves.toMatchObject([
            { name: '' },
        ])

        binding.keys.mockResolvedValue([solanaKey('My Saga seed')])
        await expect(loadSolanaVaultSeeds()).resolves.toMatchObject([
            { name: 'My Saga seed' },
        ])
    })
})
