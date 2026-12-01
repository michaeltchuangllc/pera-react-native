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

import { PWButton, PWScrollView, PWText, PWView } from '@components/core'
import { useSettingsDeveloperSeedVaultScreen } from './useSettingsDeveloperSeedVaultScreen'
import { useStyles } from './styles'

export const SettingsDeveloperSeedVaultScreen = () => {
    const styles = useStyles()
    const {
        status,
        seeds,
        selectedAddress,
        log,
        isBusy,
        handleRefreshStatus,
        handleAuthorize,
        handleBind,
        handleLoadSeeds,
        handleSelectAddress,
        handleSignBytes,
        handleSignTransaction,
        handleDeriveKeyMaterial,
        handleUnbind,
        handleClearLog,
    } = useSettingsDeveloperSeedVaultScreen()

    return (
        <PWScrollView testID='seed_vault_screen'>
            <PWView style={styles.container}>
                <PWText variant='caption'>
                    {status.isSupported
                        ? 'Seed Vault module linked'
                        : 'Seed Vault module not linked (Android builds only)'}
                </PWText>

                <PWView style={styles.section}>
                    <PWButton
                        variant='secondary'
                        title='1. Check module / service'
                        onPress={handleRefreshStatus}
                        testID='seed_vault_refresh_status'
                    />
                    <PWText variant='caption'>
                        {`Installed: ${status.isInstalled ? 'yes' : 'no'} · Connected: ${status.isConnected ? 'yes' : 'no'}`}
                    </PWText>
                    <PWButton
                        variant='secondary'
                        title='2. Authorize app'
                        isDisabled={isBusy}
                        onPress={() => void handleAuthorize()}
                        testID='seed_vault_authorize'
                    />
                    <PWButton
                        variant='secondary'
                        title='3. Bind service'
                        isDisabled={isBusy}
                        onPress={() => void handleBind()}
                        testID='seed_vault_bind'
                    />
                    <PWButton
                        variant='secondary'
                        title='4. Load authorized seeds'
                        isDisabled={isBusy}
                        onPress={() => void handleLoadSeeds()}
                        testID='seed_vault_load_seeds'
                    />
                </PWView>

                {seeds.map(seed => (
                    <PWView
                        key={seed.id}
                        style={styles.section}
                    >
                        <PWText variant='caption'>{seed.name}</PWText>
                        {seed.accounts.map(account => (
                            <PWView
                                key={account.address}
                                style={styles.account}
                            >
                                <PWButton
                                    variant={
                                        account.address === selectedAddress
                                            ? 'primary'
                                            : 'secondary'
                                    }
                                    title={`#${account.index} ${account.address.slice(0, 8)}...${account.address.slice(-6)}${account.isAutosign ? ' (autosign)' : ''}`}
                                    onPress={() =>
                                        handleSelectAddress(account.address)
                                    }
                                />
                            </PWView>
                        ))}
                    </PWView>
                ))}

                <PWView style={styles.section}>
                    <PWButton
                        variant='secondary'
                        title='Sign bytes ("Mithilesh")'
                        isDisabled={isBusy}
                        onPress={() => void handleSignBytes()}
                        testID='seed_vault_sign_bytes'
                    />
                    <PWButton
                        variant='secondary'
                        title='Sign transaction (0 ALGO self-payment)'
                        isDisabled={isBusy}
                        onPress={() => void handleSignTransaction()}
                        testID='seed_vault_sign_transaction'
                    />
                    <PWButton
                        variant='secondary'
                        title='Derive key material'
                        isDisabled={isBusy}
                        onPress={() => void handleDeriveKeyMaterial()}
                        testID='seed_vault_derive_key_material'
                    />
                    <PWButton
                        variant='secondary'
                        title='Unbind service'
                        isDisabled={isBusy}
                        onPress={() => void handleUnbind()}
                        testID='seed_vault_unbind'
                    />
                </PWView>

                <PWView style={styles.log}>
                    <PWButton
                        variant='secondary'
                        title='Clear log'
                        isDisabled={!log.length}
                        onPress={handleClearLog}
                    />
                    {log.map(entry => (
                        <PWText
                            key={entry.id}
                            variant='caption'
                            style={entry.isError ? styles.error : undefined}
                        >
                            {entry.message}
                        </PWText>
                    ))}
                </PWView>
            </PWView>
        </PWScrollView>
    )
}
