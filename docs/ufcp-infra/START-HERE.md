# UFCP-3D-INFRA-01 — GitHub build and release infrastructure

## Windows setup (no command line or local Node needed)
1. Extract the entire supplied GitHub-ready ZIP to a normal folder (not a temporary archive viewer). The extracted folder contains a local Git repository with a first commit, including the hidden `.git` directory.
2. Install GitHub Desktop from https://desktop.github.com/ and sign into your GitHub account.
3. In GitHub Desktop choose File → Add local repository, then Browse/Choose the extracted `UFCP-3D-REV01.B.8-FMG-1.164.0` folder itself. Add repository. Do not choose the outer folder or the ZIP.
4. Click Publish repository. Name it `UFCP-3D-FMG` (or your preferred new name). Keep **Keep this code private** checked. Do not select a public repository. Publish. The initial commit includes the workflow; no additional upload is required.
5. Click View on GitHub. In the repository open Actions. If GitHub asks to enable Actions, enable them for this private repository. Select **UFCP 3D - Validate and build**. Click **Run workflow**, select `main`, leave `desktop` checked to request packages after validation, and click Run workflow. To minimize runner usage on the first attempt, uncheck desktop and run validation alone.
6. Open the workflow run. If it fails, open the failing job and step, then share the exact log or the run URL and grant ChatGPT access to the repository. A failed build must be diagnosed before promoting B.8.
7. When all requested jobs succeed, use the Artifacts section to download `ufcp-3d-windows-x64` or `ufcp-3d-linux-x64`. Unzip the artifact. Windows has an unsigned NSIS installer; Linux targets AppImage and deb. The web build is also available for hosting on a web server; it is not intended for file:// launching.

Private Actions usage can incur costs beyond the included allowance; check GitHub Settings → Billing and licensing and repository Actions settings. Builds are manually triggered. Artifacts are retained for 14 days; download them after success. No GitHub release is automatically published.

## Acceptance gates
- Model job: Node 24, npm ci from retained lockfile, nine focused suites with a 126-check baseline, full native unit and script tests, and native real-map scenarios (including the new B.8 scenario).
- Browser job: full TypeScript/web build, Electron compile, Chromium setup, real map boot, existing sky-burg round-trip and new B.8 underground native save/load test.
- Desktop job: only after both validation jobs succeed and the desktop option is selected. Builds x64 Windows and Linux using the native Electron script; no upstream publishing or automatic releases.
- Local acceptance: launch installed candidate, create a new world, add the vertical settlement pilot, generate underground geography through ecology, inspect map views and burg editor, save a separate test map, reload and verify identities, close/reopen. Repeat for an existing map **copy**, never overwrite the original. Test Windows and Linux separately. Check the application's actual save/startup behavior; earlier UFCP private desktop manual-save-only behavior is not assumed present in this upstream-derived branch.

## Isolation and scope
Source baseline: UFCP-3D-REV01.B.8-source.zip, FMG 1.164.0. Original archive untouched. The upstream workflows are retained as reference in `docs/ufcp-infra/upstream-workflows`, not active. The candidate is named UFCP 3D FMG, has a distinct Electron app ID and userData folder (`ufcp-3d-fmg`), disables the upstream auto-updater and sets publish to null. Native map version is unchanged. No license changes; preserve upstream attribution and asset notices. No credentials or remotes are embedded. This is not a rebase of the older private desktop build. Windows unsigned installers may be rejected by Smart App Control; do not disable system protection merely to run a candidate. Signing remains a separate release requirement. Linux desktop installation and app launch also remain unverified.

## Status
Local fresh regression suites A–B.7: 107 checks passed; combined run timed out before B.8 finished. Earlier B.8 archive has 19 prior passing checks. New native and browser tests have not executed. Local Node is v22.16.0 and npm registry DNS failed; cloud job not run. GitHub connector returned no visible repositories, and no remote repository has been created or modified. YAML structure and archive integrity are checked locally, not Actions execution. GitHub Desktop publish and first manual Actions run are the remaining steps.
