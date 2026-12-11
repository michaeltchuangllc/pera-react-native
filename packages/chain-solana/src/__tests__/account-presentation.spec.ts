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

import type { AccountKindId } from '@perawallet/wallet-core-accounts'
import { describe, expect, it } from 'vitest'
import { solanaAccountPresentation } from '../account-presentation'

const CONTEXT = { canSign: true }

describe('solanaAccountPresentation', () => {
    it('gives hardware accounts the Ledger glyph', () => {
        expect(solanaAccountPresentation.describe(
                'hardware' as AccountKindId,
                CONTEXT,
            )?.glyph).toBe(
            'accounts/glyph/ledger-account',
        )
    })

    it('has no presentation for a kind Solana does not support', () => {
        expect(solanaAccountPresentation.describe(
            'local' as AccountKindId,
            CONTEXT,
        )).toBeUndefined()
    })
})
