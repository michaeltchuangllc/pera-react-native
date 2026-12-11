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
import { describe, expect, test, vi } from 'vitest'
import { createHardwareWalletRegistry } from '@perawallet/wallet-extension-hardware-wallet'

const vault = vi.hoisted(() => ({
    loadVaultSeeds: vi.fn(),
    loadSolanaVaultSeeds: vi.fn(),
    sign: vi.fn(),
    solanaSign: vi.fn(),
}))
vi.mock('@utils/seedVault', () => ({
    loadVaultSeeds: vault.loadVaultSeeds,
    loadSolanaVaultSeeds: vault.loadSolanaVaultSeeds,
    getSeedVaultBinding: () => ({ sign: vault.sign }),
    getSolanaSeedVaultBinding: () => ({ sign: vault.solanaSign }),
    isSeedVaultPlatformSupported: () => true,
}))

import { registerSeedVaultTransport } from '../seed-vault-transport'

const ADDRESS = 'TEST_VAULT_ADDRESS'

const connect = async (chainId = 'algorand') => {
    const registry = createHardwareWalletRegistry()
    registerSeedVaultTransport(registry)
    const provider = registry.getProvider('seed-vault-service', 'ipc')
    return provider!.connect('7', chainId)
}

describe('seed vault transport', () => {
    test('registers under the manufacturer and ipc transport the import uses', () => {
        const registry = createHardwareWalletRegistry()

        registerSeedVaultTransport(registry)

        expect(registry.hasProvider('seed-vault-service', 'ipc')).toBe(true)
    })

    test('signs through the binding as a transaction, returning the vault signed transaction', async () => {
        vault.loadVaultSeeds.mockResolvedValue([
            {
                id: '7',
                name: 'Seed',
                accounts: [
                    {
                        index: 0,
                        address: ADDRESS,
                        publicKey: new Uint8Array([1, 2, 3]),
                    },
                ],
            },
        ])
        const signed = new Uint8Array([9, 9])
        vault.sign.mockResolvedValue(signed)
        const payload = new Uint8Array([1])
        const transport = await connect()

        const result = await transport.signTransaction(0, payload)

        expect(vault.sign).toHaveBeenCalledWith({
            id: '7/0',
            data: payload,
            intent: 'transaction',
        })
        expect(result).toBe(signed)
    })

    test('resolves the address and public key of an authorized account', async () => {
        const transport = await connect()

        await expect(transport.getAddress(0)).resolves.toEqual({
            address: ADDRESS,
            publicKey: new Uint8Array([1, 2, 3]),
            accountIndex: 0,
        })
    })

    test('throws when the vault returns no signature', async () => {
        vault.sign.mockResolvedValue(null)
        const transport = await connect()

        await expect(
            transport.signTransaction(0, new Uint8Array([1])),
        ).rejects.toThrow('not approved')
    })

    describe('solana', () => {
        const solanaSeeds = [
            {
                id: '7',
                name: 'Seed',
                accounts: [
                    {
                        index: 0,
                        keyId: '7/42',
                        address: 'SOL_ADDRESS',
                        publicKey: new Uint8Array([4, 5]),
                    },
                ],
            },
        ]

        test('resolves the address of an authorized Solana account', async () => {
            vault.loadSolanaVaultSeeds.mockResolvedValue(solanaSeeds)
            const transport = await connect('solana')

            await expect(transport.getAddress(0)).resolves.toEqual({
                address: 'SOL_ADDRESS',
                publicKey: new Uint8Array([4, 5]),
                accountIndex: 0,
            })
        })

        test('signs with the vault key id and returns the bare signature', async () => {
            vault.loadSolanaVaultSeeds.mockResolvedValue(solanaSeeds)
            const signature = new Uint8Array(64)
            vault.solanaSign.mockResolvedValue(signature)
            const payload = new Uint8Array([1])
            const transport = await connect('solana')

            const result = await transport.signTransaction(0, payload)

            expect(vault.solanaSign).toHaveBeenCalledWith({
                id: '7/42',
                data: payload,
                intent: 'transaction',
            })
            expect(result).toBe(signature)
        })

        test('throws when the account is no longer authorized', async () => {
            vault.loadSolanaVaultSeeds.mockResolvedValue([])
            const transport = await connect('solana')

            await expect(transport.getAddress(0)).rejects.toThrow(
                'no longer authorized',
            )
        })
    })
})
