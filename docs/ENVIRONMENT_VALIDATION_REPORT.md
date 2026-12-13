# Environment Validation Report — SiNETx

Phase 1 preflight evidence (`AC-CORE-01`) for **SiNETx** (`0.1.0`). Recorded from actual host measurements without modifying system environment variables.

| Item | Observed Value |
| --- | --- |
| Date collected | `2026-12-07 16:04:56 +01:00` |
| Windows edition & version | `Майкрософт Windows 10 Pro 10.0.19045 (Build 19045)` |
| Architecture | `AMD64` |
| Processor | `AMD Athlon(tm) X4 950 Quad Core Processor` |
| Total / Available RAM | `15.93 GB` total / `5.10 GB` available |
| Free disk space (system / workspace drive) | `C:\` `72.83 GB` free / `D:\` `75.17 GB` free |
| Node.js (development host) | `v26.7.0` |
| npm | `11.19.0` |
| Git | `git version 2.56.0.windows.4` |
| PowerShell version & execution policy | `5.1.19041.6456` / `RemoteSigned` |
| Project directory (read/write check) | `D:\PROJECTS\Agents\Electrons\SiNETx\sinetx-1` (read/write verified) |
| `ELECTRON_RUN_AS_NODE` (system scope) | Not set (empty) |
| `ELECTRON_RUN_AS_NODE` (agent shell scope) | Not set (empty) |
| **Npcap service & driver status** | Service `npcap`: `Status = Running`, `StartType = System`; `C:\Windows\System32\Npcap` present |
| **Wireshark / TShark version & path** | `TShark (Wireshark) 4.6.9 (v4.6.9-0-g2d548b197c75)` at `C:\Program Files\Wireshark\tshark.exe` |
| **Dumpcap path & standard-user capture check** | `C:\Program Files\Wireshark\dumpcap.exe` present; `dumpcap -D` exit `0`; 3-second `tshark` capture on `Ethernet` captured 5 live packets under standard user permissions without UAC elevation |
| **Network adapters detected** | 7 NPF interfaces (`Ethernet` 1 Gbps Up, `Ethernet 2` Disconnected, `vEthernet (WSL)` 10 Gbps Up, `NPF_Loopback`, plus 3 local virtual adapters) |

## Blockers found and resolved

- None recorded during Phase 1 preflight.

## Notes and platform limitations

- Host OS is Windows 10 Pro (Build 19045); Windows 11 runtime verification remains outside this host and will be noted transparently in `docs/FINAL_RELEASE_REPORT.md`.
- PowerShell execution policy is `RemoteSigned`, so npm/npx invocations use `npm.cmd` / `npx.cmd`.
- Secondary physical NIC (`Ethernet 2`, Realtek PCIe GbE #2) is present and currently disconnected, matching the target BAVA-LAB Mirror Port topology.
