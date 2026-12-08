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
import { useSettingsDeveloperSeedVault } from '../useSettingsDeveloperSeedVault'

const mocks = vi.hoisted(() => ({
    binding: {
        authorize: vi.fn(),
        isAvailable: vi.fn(),
        sign: vi.fn(),
    },
    loadVaultSeeds: vi.fn(),
}))

vi.mock('@utils/seedVault', () => ({
    getSeedVaultBinding: () => mocks.binding,
    isSeedVaultPlatformSupported: () => true,
    loadVaultSeeds: mocks.loadVaultSeeds,
}))

const SEEDS = [
    {
        id: '1',
        name: 'seed',
        accounts: [{ index: 0, address: 'ADDR', publicKey: new Uint8Array() }],
    },
]

describe('useSettingsDeveloperSeedVault', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('loads seeds and selects the first account', async () => {
        mocks.loadVaultSeeds.mockResolvedValue(SEEDS)
        const { result } = renderHook(() => useSettingsDeveloperSeedVault())

        await act(() => result.current.onLoadSeeds())

        expect(result.current.selectedAddress).toBe('ADDR')
        expect(result.current.log[0]).toContain('1 seed(s), 1 account(s)')
    })

    it('asks for an account before signing', async () => {
        const { result } = renderHook(() => useSettingsDeveloperSeedVault())

        await act(() => result.current.onSignBytes())

        expect(mocks.binding.sign).not.toHaveBeenCalled()
        expect(result.current.log[0]).toContain('select an account first')
    })

    it('signs bytes with the key id of the selected account', async () => {
        mocks.loadVaultSeeds.mockResolvedValue(SEEDS)
        mocks.binding.sign.mockResolvedValue(new Uint8Array(64))
        const { result } = renderHook(() => useSettingsDeveloperSeedVault())
        await act(() => result.current.onLoadSeeds())

        await act(() => result.current.onSignBytes())

        expect(mocks.binding.sign).toHaveBeenCalledWith({
            id: '1/0',
            data: expect.any(Uint8Array),
            intent: 'bytes',
        })
        expect(result.current.log[0]).toContain('64 bytes')
    })

    it('logs errors from the binding', async () => {
        mocks.binding.authorize.mockRejectedValue(new Error('no service'))
        const { result } = renderHook(() => useSettingsDeveloperSeedVault())

        await act(() => result.current.onAuthorize())

        expect(result.current.log[0]).toBe('Authorize app failed: no service')
        expect(result.current.isBusy).toBe(false)
    })
})
