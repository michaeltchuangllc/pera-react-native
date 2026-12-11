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

import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSettingsDeveloperSolanaSeedVault } from '../useSettingsDeveloperSolanaSeedVault'

const mocks = vi.hoisted(() => ({
    loadSolanaVaultSeeds: vi.fn(),
    authorize: vi.fn(),
    sign: vi.fn(),
}))

vi.mock('@utils/seedVault', () => ({
    SOLANA_SEED_VAULT_PERMISSION: 'perm',
    isSeedVaultPlatformSupported: () => true,
    loadSolanaVaultSeeds: mocks.loadSolanaVaultSeeds,
    getSolanaSeedVaultBinding: () => ({
        isAvailable: async () => true,
        authorize: mocks.authorize,
        sign: mocks.sign,
    }),
}))

const ADDRESS = 'SOL_ADDRESS'
const SEEDS = [
    {
        id: '1',
        name: 'seed',
        accounts: [
            {
                index: 0,
                keyId: '1/9',
                address: ADDRESS,
                publicKey: new Uint8Array(32).fill(7),
            },
        ],
    },
]

describe('useSettingsDeveloperSolanaSeedVault', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('loads seeds and selects the first account', async () => {
        mocks.loadSolanaVaultSeeds.mockResolvedValue(SEEDS)
        const { result } = renderHook(() =>
            useSettingsDeveloperSolanaSeedVault(),
        )

        await act(() => result.current.onLoadSeeds())

        expect(result.current.selectedAddress).toBe(ADDRESS)
        expect(result.current.log[0]).toContain('1 seed(s), 1 account(s)')
    })

    it('asks for an account before signing', async () => {
        const { result } = renderHook(() =>
            useSettingsDeveloperSolanaSeedVault(),
        )

        await act(() => result.current.onSignMessage())

        expect(mocks.sign).not.toHaveBeenCalled()
        expect(result.current.log[0]).toContain('select an account first')
    })

    it('signs a message with the selected account key id', async () => {
        mocks.loadSolanaVaultSeeds.mockResolvedValue(SEEDS)
        mocks.sign.mockResolvedValue(new Uint8Array(64))
        const { result } = renderHook(() =>
            useSettingsDeveloperSolanaSeedVault(),
        )
        await act(() => result.current.onLoadSeeds())

        await act(() => result.current.onSignMessage())

        expect(mocks.sign).toHaveBeenCalledWith({
            id: '1/9',
            data: expect.any(Uint8Array),
            intent: 'bytes',
        })
        expect(result.current.log[0]).toContain('64 bytes')
    })

    it('signs a well-formed self-transfer message', async () => {
        mocks.loadSolanaVaultSeeds.mockResolvedValue(SEEDS)
        mocks.sign.mockResolvedValue(null)
        const { result } = renderHook(() =>
            useSettingsDeveloperSolanaSeedVault(),
        )
        await act(() => result.current.onLoadSeeds())

        await act(() => result.current.onSignTransaction())

        const [{ data, intent }] = mocks.sign.mock.calls[0]
        // header(3) + count(1) + 2 keys(64) + blockhash(32) + ix count(1) + ix(1+1+2+1+12)
        expect(data).toHaveLength(118)
        expect(data[4]).toBe(7)
        expect(intent).toBe('transaction')
        expect(result.current.log[0]).toBe('Sign transaction: rejected')
    })

    it('logs errors from the native module', async () => {
        mocks.authorize.mockRejectedValue(new Error('denied'))
        const { result } = renderHook(() =>
            useSettingsDeveloperSolanaSeedVault(),
        )

        await act(() => result.current.onAuthorizeSeed())

        expect(result.current.log[0]).toBe('Authorize seed failed: denied')
        expect(result.current.isBusy).toBe(false)
    })
})
