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
    sign: vi.fn(),
}))
vi.mock('@utils/seedVault', () => ({
    loadVaultSeeds: vault.loadVaultSeeds,
    getSeedVaultBinding: () => ({ sign: vault.sign }),
    isSeedVaultPlatformSupported: () => true,
}))

import { registerSeedVaultTransport } from '../seed-vault-transport'

const ADDRESS = 'TEST_VAULT_ADDRESS'

const connect = async () => {
    const registry = createHardwareWalletRegistry()
    registerSeedVaultTransport(registry)
    const provider = registry.getProvider('seed-vault-service', 'ipc')
    return provider!.connect('7', 'algorand')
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
})
