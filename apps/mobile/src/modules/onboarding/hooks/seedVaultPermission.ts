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

// PermissionsAndroid is Android-only by design; Seed Vault is only supported on Android.
// eslint-disable-next-line react-native/split-platform-components
import { PermissionsAndroid, type Permission } from 'react-native'
import { SEED_VAULT_PERMISSION } from '@utils/seedVault'

// The manifest declaration is not enough; the service needs a runtime grant.
export const requestSeedVaultPermission = async (
    seedVaultPermission: string = SEED_VAULT_PERMISSION,
): Promise<boolean> => {
    const permission = seedVaultPermission as Permission
    if (await PermissionsAndroid.check(permission)) return true
    const result = await PermissionsAndroid.request(permission)
    return result === PermissionsAndroid.RESULTS.GRANTED
}
