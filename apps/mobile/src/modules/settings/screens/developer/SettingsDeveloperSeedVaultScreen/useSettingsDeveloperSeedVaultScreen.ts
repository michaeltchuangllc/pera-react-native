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

import { useCallback, useMemo, useState } from 'react'
// Seed Vault is Android-only, so the Android-only permission API is intended.
// eslint-disable-next-line react-native/split-platform-components
import { PermissionsAndroid, type Permission } from 'react-native'
import {
    createAlgorandSeedVaultBinding,
    type SeedVaultKey,
} from '@mithiraj/keystore-seed-vault'
import * as seedVault from '@mithiraj/keystore-seed-vault/native'
// Debug-only: builds a throwaway unsigned payment to exercise the signer
/* oxlint-disable pera/no-algorand-sdk-imports */
import {
    encodeUnsignedTransaction,
    makePaymentTxnWithSuggestedParamsFromObject,
} from 'algosdk'
/* oxlint-enable pera/no-algorand-sdk-imports */
import { toError, type Nullable } from '@perawallet/wallet-core-shared'

export type SeedVaultStatus = {
    isSupported: boolean
    isInstalled: boolean
    isConnected: boolean
}

export type SeedVaultLogEntry = {
    id: number
    message: string
    isError: boolean
}

export type UseSettingsDeveloperSeedVaultScreenResult = {
    status: SeedVaultStatus
    keys: SeedVaultKey[]
    seeds: seedVault.AlgorandSeedVaultSeed[]
    selectedAddress: Nullable<string>
    log: SeedVaultLogEntry[]
    isBusy: boolean
    handleRefreshStatus: () => void
    handleListKeys: () => Promise<void>
    handleAuthorize: () => Promise<void>
    handleSignMessage: (keyId: string) => Promise<void>
    handleSelectAddress: (address: string) => void
    handleBind: () => Promise<void>
    handleUnbind: () => Promise<void>
    handleLoadSeeds: () => Promise<void>
    handleSignBytes: () => Promise<void>
    handleSignTransaction: () => Promise<void>
    handleDeriveKeyMaterial: () => Promise<void>
    handleClearLog: () => void
}

const TEST_MESSAGE = 'Pera Seed Vault debug message'
const SIGNATURE_PREVIEW_BYTES = 16

const DERIVE_INFO = new TextEncoder().encode('pera-debug')
const TESTNET_GENESIS_HASH = Uint8Array.from(
    atob('SGO1GKSzyE7IEPItTxCByw9x8FmnrCDexi9/cOUJOiI='),
    char => char.charCodeAt(0),
)

// The service declares ACCESS_SEED_VAULT as a dangerous permission, so binding
// is denied until the user grants it at runtime; the manifest entry isn't enough.
const requestSeedVaultPermission = async () => {
    const permission =
        `${seedVault.getConstants().PACKAGE}.ACCESS_SEED_VAULT` as Permission
    if (await PermissionsAndroid.check(permission)) {
        return
    }
    const result = await PermissionsAndroid.request(permission)
    if (result !== PermissionsAndroid.RESULTS.GRANTED) {
        throw new Error('Seed Vault permission not granted')
    }
}

const readStatus = (): SeedVaultStatus => ({
    isSupported: seedVault.isSupported(),
    isInstalled: seedVault.isInstalled(),
    isConnected: seedVault.isConnected(),
})

const toHex = (bytes: Uint8Array) =>
    Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')

const preview = (bytes: Nullable<Uint8Array>) =>
    bytes
        ? `${bytes.length} bytes, ${toHex(bytes.slice(0, SIGNATURE_PREVIEW_BYTES))}…`
        : 'no result returned'

export const useSettingsDeveloperSeedVaultScreen =
    (): UseSettingsDeveloperSeedVaultScreenResult => {
        const [status, setStatus] = useState<SeedVaultStatus>(readStatus)
        const [keys, setKeys] = useState<SeedVaultKey[]>([])
        const [seeds, setSeeds] = useState<seedVault.AlgorandSeedVaultSeed[]>(
            [],
        )
        const [selectedAddress, setSelectedAddress] =
            useState<Nullable<string>>(null)
        const [log, setLog] = useState<SeedVaultLogEntry[]>([])
        const [isBusy, setIsBusy] = useState(false)

        const binding = useMemo(
            () => createAlgorandSeedVaultBinding(seedVault),
            [],
        )

        const append = useCallback((message: string, isError = false) => {
            setLog(previous => [
                { id: previous.length, message, isError },
                ...previous,
            ])
        }, [])

        const run = useCallback(
            async (label: string, action: () => Promise<string>) => {
                setIsBusy(true)
                try {
                    await requestSeedVaultPermission()
                    append(`${label}: ${await action()}`)
                } catch (error) {
                    append(`${label} failed: ${toError(error).message}`, true)
                } finally {
                    setStatus(readStatus())
                    setIsBusy(false)
                }
            },
            [append],
        )

        const handleRefreshStatus = useCallback(() => {
            setStatus(readStatus())
        }, [])

        const handleListKeys = useCallback(
            () =>
                run('List keys', async () => {
                    const listed = await binding.keys()
                    setKeys(listed)
                    return `${listed.length} key(s)`
                }),
            [binding, run],
        )

        const handleAuthorize = useCallback(
            () =>
                run('Authorize', async () => {
                    await seedVault.bind()
                    const isApproved = await seedVault.authorizeApp()
                    if (isApproved) {
                        setKeys(await binding.keys())
                    }
                    return isApproved ? 'approved' : 'declined'
                }),
            [binding, run],
        )

        const handleSignMessage = useCallback(
            (keyId: string) =>
                run(`Sign ${keyId}`, async () => {
                    const signature = await binding.sign({
                        id: keyId,
                        data: new TextEncoder().encode(TEST_MESSAGE),
                        intent: 'bytes',
                    })
                    if (!signature) {
                        return 'no signature returned'
                    }
                    return `${signature.length} bytes, ${toHex(
                        signature.slice(0, SIGNATURE_PREVIEW_BYTES),
                    )}…`
                }),
            [binding, run],
        )

        const withAddress = useCallback(
            (label: string, action: (address: string) => Promise<string>) => {
                if (!selectedAddress) {
                    append(`${label}: load seeds and select an account first`)
                    return Promise.resolve()
                }
                return run(label, () => action(selectedAddress))
            },
            [append, run, selectedAddress],
        )

        const handleBind = useCallback(
            () =>
                run(
                    'Bind',
                    async () => `service ready = ${await seedVault.bind()}`,
                ),
            [run],
        )

        const handleUnbind = useCallback(
            () =>
                run('Unbind', async () => {
                    seedVault.unbind()
                    return 'unbound'
                }),
            [run],
        )

        const handleLoadSeeds = useCallback(
            () =>
                run('Authorized seeds', async () => {
                    const loaded = await seedVault.getAuthorizedSeeds()
                    setSeeds(loaded)
                    const first = loaded[0]?.accounts[0]?.address ?? null
                    setSelectedAddress(current => current ?? first)
                    const accountCount = loaded.reduce(
                        (count, seed) => count + seed.accounts.length,
                        0,
                    )
                    return `${loaded.length} seed(s), ${accountCount} account(s)`
                }),
            [run],
        )

        const handleSignBytes = useCallback(
            () =>
                withAddress('Sign bytes', async address => {
                    const data = new TextEncoder().encode(TEST_MESSAGE)
                    if (!(await seedVault.confirmSignBytes(address, data))) {
                        return 'not approved'
                    }
                    return preview(await seedVault.signBytes(address, data))
                }),
            [withAddress],
        )

        const handleSignTransaction = useCallback(
            () =>
                withAddress('Sign transaction', async address => {
                    const transaction = encodeUnsignedTransaction(
                        makePaymentTxnWithSuggestedParamsFromObject({
                            sender: address,
                            receiver: address,
                            amount: 0,
                            suggestedParams: {
                                fee: 1000,
                                minFee: 1000,
                                flatFee: true,
                                firstValid: 1,
                                lastValid: 1000,
                                genesisID: 'testnet-v1.0',
                                genesisHash: TESTNET_GENESIS_HASH,
                            },
                        }),
                    )
                    if (
                        !(await seedVault.confirmSignTransaction(
                            address,
                            transaction,
                        ))
                    ) {
                        return 'not approved'
                    }
                    return preview(
                        await seedVault.signTransaction(address, transaction),
                    )
                }),
            [withAddress],
        )

        const handleDeriveKeyMaterial = useCallback(
            () =>
                withAddress('Derive key material', async address => {
                    const { DERIVE_DOMAIN_PREFIX, DERIVE_MIN_LENGTH } =
                        seedVault.getConstants()
                    const domain = `${DERIVE_DOMAIN_PREFIX}pera-debug`
                    if (
                        !(await seedVault.confirmDeriveKeyMaterial(
                            address,
                            domain,
                            DERIVE_INFO,
                            DERIVE_MIN_LENGTH,
                        ))
                    ) {
                        return 'not approved'
                    }
                    return preview(
                        await seedVault.deriveKeyMaterial(
                            address,
                            domain,
                            DERIVE_INFO,
                            DERIVE_MIN_LENGTH,
                        ),
                    )
                }),
            [withAddress],
        )

        const handleClearLog = useCallback(() => setLog([]), [])

        return {
            status,
            keys,
            seeds,
            selectedAddress,
            log,
            isBusy,
            handleRefreshStatus,
            handleListKeys,
            handleAuthorize,
            handleSignMessage,
            handleSelectAddress: setSelectedAddress,
            handleBind,
            handleUnbind,
            handleLoadSeeds,
            handleSignBytes,
            handleSignTransaction,
            handleDeriveKeyMaterial,
            handleClearLog,
        }
    }
