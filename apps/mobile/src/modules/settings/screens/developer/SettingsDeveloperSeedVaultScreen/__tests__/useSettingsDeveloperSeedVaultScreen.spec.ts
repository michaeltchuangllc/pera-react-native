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
import { act, renderHook } from '@testing-library/react'

const { clientMock, bindingMock } = vi.hoisted(() => ({
    clientMock: {
        isSupported: vi.fn(),
        isInstalled: vi.fn(),
        isConnected: vi.fn(),
        bind: vi.fn(),
        authorizeApp: vi.fn(),
        unbind: vi.fn(),
        getAuthorizedSeeds: vi.fn(),
        confirmSignBytes: vi.fn(),
        signBytes: vi.fn(),
        getConstants: vi.fn(),
    },
    bindingMock: { keys: vi.fn(), sign: vi.fn() },
}))

vi.mock('@mithiraj/keystore-seed-vault/native', () => clientMock)
vi.mock('@mithiraj/keystore-seed-vault', () => ({
    createAlgorandSeedVaultBinding: () => bindingMock,
}))

vi.mock('react-native', () => ({
    PermissionsAndroid: {
        check: vi.fn().mockResolvedValue(true),
        request: vi.fn(),
        RESULTS: { GRANTED: 'granted' },
    },
}))

// eslint-disable-next-line react-native/split-platform-components
import { PermissionsAndroid } from 'react-native'
import { useSettingsDeveloperSeedVaultScreen } from '../useSettingsDeveloperSeedVaultScreen'

const KEY = { id: '1/0', algorithm: 'Falcon-1024', publicKey: new Uint8Array() }

beforeEach(() => {
    vi.resetAllMocks()
    clientMock.isSupported.mockReturnValue(true)
    clientMock.isInstalled.mockReturnValue(true)
    clientMock.isConnected.mockReturnValue(false)
    clientMock.getConstants.mockReturnValue({ PACKAGE: 'svc' })
    vi.mocked(PermissionsAndroid.check).mockResolvedValue(true)
})

describe('useSettingsDeveloperSeedVaultScreen', () => {
    it('reports vault availability', () => {
        clientMock.isSupported.mockReturnValue(false)

        const { result } = renderHook(() =>
            useSettingsDeveloperSeedVaultScreen(),
        )

        expect(result.current.status).toEqual({
            isSupported: false,
            isInstalled: true,
            isConnected: false,
        })
    })

    it('lists the keys the vault authorized', async () => {
        bindingMock.keys.mockResolvedValue([KEY])
        const { result } = renderHook(() =>
            useSettingsDeveloperSeedVaultScreen(),
        )

        await act(() => result.current.handleListKeys())

        expect(result.current.keys).toEqual([KEY])
        expect(result.current.log[0].message).toBe('List keys: 1 key(s)')
    })

    it('logs a failure instead of throwing', async () => {
        bindingMock.keys.mockRejectedValue(new Error('vault unreachable'))
        const { result } = renderHook(() =>
            useSettingsDeveloperSeedVaultScreen(),
        )

        await act(() => result.current.handleListKeys())

        expect(result.current.log[0]).toMatchObject({
            message: 'List keys failed: vault unreachable',
            isError: true,
        })
        expect(result.current.isBusy).toBe(false)
    })

    it('reloads keys only after the user approves authorization', async () => {
        clientMock.bind.mockResolvedValue(true)
        clientMock.authorizeApp.mockResolvedValue(false)
        const { result } = renderHook(() =>
            useSettingsDeveloperSeedVaultScreen(),
        )

        await act(() => result.current.handleAuthorize())

        expect(bindingMock.keys).not.toHaveBeenCalled()
        expect(result.current.log[0].message).toBe('Authorize: declined')
    })

    it('signs the test message and logs a signature preview', async () => {
        bindingMock.sign.mockResolvedValue(new Uint8Array([1, 2, 255]))
        const { result } = renderHook(() =>
            useSettingsDeveloperSeedVaultScreen(),
        )

        await act(() => result.current.handleSignMessage('1/0'))

        expect(bindingMock.sign).toHaveBeenCalledWith(
            expect.objectContaining({ id: '1/0', intent: 'bytes' }),
        )
        expect(result.current.log[0].message).toBe('Sign 1/0: 3 bytes, 0102ff…')
    })

    it('asks for an account before signing bytes', async () => {
        const { result } = renderHook(() =>
            useSettingsDeveloperSeedVaultScreen(),
        )

        await act(() => result.current.handleSignBytes())

        expect(clientMock.signBytes).not.toHaveBeenCalled()
        expect(result.current.log[0].message).toBe(
            'Sign bytes: load seeds and select an account first',
        )
    })

    it('loads seeds, selects the first account and signs bytes after confirmation', async () => {
        clientMock.getAuthorizedSeeds.mockResolvedValue([
            { id: 1, name: 'seed', accounts: [{ index: 0, address: 'ADDR' }] },
        ])
        clientMock.confirmSignBytes.mockResolvedValue(true)
        clientMock.signBytes.mockResolvedValue(new Uint8Array(64))
        const { result } = renderHook(() =>
            useSettingsDeveloperSeedVaultScreen(),
        )

        await act(() => result.current.handleLoadSeeds())
        await act(() => result.current.handleSignBytes())

        expect(result.current.selectedAddress).toBe('ADDR')
        expect(clientMock.signBytes).toHaveBeenCalledWith(
            'ADDR',
            expect.any(Uint8Array),
        )
        expect(result.current.log[0].message).toContain('64 bytes')
    })

    it('does not sign bytes when the user declines', async () => {
        clientMock.getAuthorizedSeeds.mockResolvedValue([
            { id: 1, name: 'seed', accounts: [{ index: 0, address: 'ADDR' }] },
        ])
        clientMock.confirmSignBytes.mockResolvedValue(false)
        const { result } = renderHook(() =>
            useSettingsDeveloperSeedVaultScreen(),
        )

        await act(() => result.current.handleLoadSeeds())
        await act(() => result.current.handleSignBytes())

        expect(clientMock.signBytes).not.toHaveBeenCalled()
        expect(result.current.log[0].message).toBe('Sign bytes: not approved')
    })

    it('requests the runtime permission before binding and stops when denied', async () => {
        vi.mocked(PermissionsAndroid.check).mockResolvedValue(false)
        vi.mocked(PermissionsAndroid.request).mockResolvedValue('denied')
        const { result } = renderHook(() =>
            useSettingsDeveloperSeedVaultScreen(),
        )

        await act(() => result.current.handleAuthorize())

        expect(PermissionsAndroid.request).toHaveBeenCalledWith(
            'svc.ACCESS_SEED_VAULT',
        )
        expect(clientMock.bind).not.toHaveBeenCalled()
        expect(result.current.log[0].message).toBe(
            'Authorize failed: Seed Vault permission not granted',
        )
    })
})
