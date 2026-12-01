/*
 * Copyright 2026 The Backstage Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import chalk from 'chalk';

// Match the colour behaviour of CI, where stdout is not a TTY and chalk emits
// no escape sequences. When `yarn test` runs in an interactive terminal chalk
// does colour output, and the codes land between the words that test
// assertions match on, so a suite that passes in CI fails locally.
process.env.FORCE_COLOR = '0';
process.env.NO_COLOR = '1';
chalk.level = 0;
