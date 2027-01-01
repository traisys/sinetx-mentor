import { describe, expect, it } from 'vitest';
import {
  ARCHITECTURE_LAYERS,
  WINDOWS_ARCH_NODES,
  findArchNodeById,
  getNodesForView
} from '../src/shared/windowsArchitectureData';
import { buildMentorSystemPrompt, formatMentorContextBlock } from '../src/shared/aiUtils';
import { runFirewallLiveCheck, runSubsystemLiveCheck } from '../src/main/engines/windowsExplorer';

describe('Windows Architecture Explorer data & AI Mentor context (Stage B)', () => {
  it('has unique IDs, valid bilingual text, valid cross-references, and zero wmic commands', () => {
    const ids = new Set<string>();
    for (const node of WINDOWS_ARCH_NODES) {
      expect(ids.has(node.id)).toBe(false);
      ids.add(node.id);
      expect(node.title.en.trim().length).toBeGreaterThan(2);
      expect(node.title.ru.trim().length).toBeGreaterThan(2);
      expect(node.purpose.en.trim().length).toBeGreaterThan(10);
      expect(node.purpose.ru.trim().length).toBeGreaterThan(10);
      expect(node.components.length).toBeGreaterThan(0);
      expect(node.practiceCommands.length).toBeGreaterThan(0);
      for (const cmd of node.practiceCommands) {
        expect(cmd.command.toLowerCase()).not.toContain('wmic');
      }
    }

    for (const node of WINDOWS_ARCH_NODES) {
      if (node.parentId) {
        expect(findArchNodeById(node.parentId)).toBeDefined();
      }
      for (const relId of node.relatedNodeIds) {
        expect(findArchNodeById(relId)).toBeDefined();
      }
    }
  });

  it('covers Level 1 NT Architecture, Level 2 drill-downs, 5-step Physical Storage chain, and File System view', () => {
    expect(ARCHITECTURE_LAYERS.map((l) => l.id)).toEqual([
      'user-mode',
      'syscall-boundary',
      'kernel-mode',
      'hardware'
    ]);

    const level1 = getNodesForView('architecture');
    expect(level1.length).toBeGreaterThanOrEqual(8);

    const securityL2 = getNodesForView('architecture', 'security-srm');
    expect(securityL2.some((n) => n.id === 'sec-firewall')).toBe(true);

    const networkL2 = getNodesForView('architecture', 'networking-stack');
    expect(networkL2.some((n) => n.id === 'net-tcpip')).toBe(true);

    const execL2 = getNodesForView('architecture', 'nt-executive');
    expect(execL2.length).toBe(4);

    const physical = getNodesForView('physical');
    const storageChain = physical.filter((n) => n.layer === 'storage-chain');
    expect(storageChain.map((n) => n.id)).toEqual([
      'phys-disk',
      'phys-gpt-mbr',
      'phys-partitions',
      'phys-volume',
      'phys-drive-letter'
    ]);

    const filesystem = getNodesForView('filesystem');
    expect(filesystem.length).toBeGreaterThanOrEqual(8);
    expect(filesystem.every((n) => (n.mappedSubsystems?.length ?? 0) > 0)).toBe(true);
  });

  it('injects structured exploration context and anti-fabrication rule into AI Mentor system prompt', () => {
    const ctx = {
      domain: 'windows' as const,
      view: 'architecture',
      level: 2,
      subsystemId: 'security-srm',
      subsystemTitle: 'Безопасность и Windows Firewall',
      componentId: 'sec-firewall',
      componentTitle: 'Windows Firewall (MpsSvc → BFE → WFP)',
      relatedTechnologies: ['Firewall / Security', 'TCP Connections']
    };

    const blockRu = formatMentorContextBlock(ctx, 'ru');
    expect(blockRu).toContain('Windows Firewall (MpsSvc → BFE → WFP)');
    expect(blockRu).toContain('Level 2');
    expect(blockRu).toContain('Никогда не выдумывай системные данные');

    const promptEn = buildMentorSystemPrompt('en', 'windows-explorer', '', [], ctx);
    expect(promptEn).toContain('Windows Architecture Explorer');
    expect(promptEn).toContain('Never fabricate host configuration');
  });

  it('includes the full 6-block Level 3 Windows Firewall functional chain (Stage C)', () => {
    const fwFlow = getNodesForView('architecture', 'sec-firewall');
    expect(fwFlow.map((n) => n.id)).toEqual([
      'fw-mgmt',
      'fw-mpssvc',
      'fw-bfe',
      'fw-wfp',
      'fw-tcpip',
      'fw-nic'
    ]);
  });

  it('executes a real read-only Windows Firewall Live Check on this Windows host', async () => {
    const snap = await runFirewallLiveCheck();
    expect(snap.ok).toBe(true);
    expect(snap.services.some((s) => s.name.toLowerCase() === 'bfe')).toBe(true);
    expect(snap.services.some((s) => s.name.toLowerCase() === 'mpssvc')).toBe(true);
    expect(snap.profiles.length).toBeGreaterThanOrEqual(3);
    expect(snap.rawSummaryText).toContain('Windows Firewall Live Check');
  }, 20000);

  it('includes Boot & Recovery (6 blocks) and System Services & svchost (5 blocks) deep-dives (Stage E)', () => {
    const bootFlow = getNodesForView('physical', 'phys-firmware');
    expect(bootFlow.map((n) => n.id)).toEqual([
      'boot-uefi',
      'boot-esp',
      'boot-bootmgr',
      'boot-winload',
      'boot-kernel',
      'boot-winre'
    ]);

    const svcFlow = getNodesForView('architecture', 'system-services');
    expect(svcFlow.map((n) => n.id)).toEqual([
      'svc-wininit',
      'svc-scm',
      'svc-registry',
      'svc-svchost',
      'svc-events'
    ]);
  });

  it('executes real read-only Live Checks for Boot, Services, and Networking on this Windows host', async () => {
    const [boot, services, networking] = await Promise.all([
      runSubsystemLiveCheck('boot'),
      runSubsystemLiveCheck('services'),
      runSubsystemLiveCheck('networking')
    ]);
    expect(boot.ok).toBe(true);
    expect(boot.sections.length).toBeGreaterThanOrEqual(2);
    expect(boot.rawSummaryText).toContain('Boot & Recovery Live Check');

    expect(services.ok).toBe(true);
    expect(services.sections.length).toBeGreaterThanOrEqual(2);
    expect(services.rawSummaryText).toContain('System Services & svchost Live Check');

    expect(networking.ok).toBe(true);
    expect(networking.sections.length).toBeGreaterThanOrEqual(2);
    expect(networking.rawSummaryText).toContain('Windows Networking Stack Live Check');
  }, 30000);

  it('includes Stage F Level 3 deep-dives for Memory, Storage & NTFS, and Registry Hives', () => {
    expect(getNodesForView('architecture', 'exec-mem').map((n) => n.id)).toEqual([
      'mem-virtual',
      'mem-workingset',
      'mem-standby',
      'mem-commit',
      'mem-pagefile'
    ]);
    expect(getNodesForView('architecture', 'exec-io').map((n) => n.id)).toEqual([
      'io-irp',
      'io-fltmgr',
      'io-ntfs',
      'io-volmgr',
      'io-disk'
    ]);
    expect(getNodesForView('architecture', 'exec-cfg').map((n) => n.id)).toEqual([
      'reg-roots',
      'reg-cm',
      'reg-sys-hives',
      'reg-user-hive',
      'reg-policies'
    ]);
  });

  it('executes real read-only Live Checks for Memory, Storage, and Registry on this Windows host', async () => {
    const [memory, storage, registry] = await Promise.all([
      runSubsystemLiveCheck('memory'),
      runSubsystemLiveCheck('storage'),
      runSubsystemLiveCheck('registry')
    ]);
    expect(memory.ok).toBe(true);
    expect(memory.sections.length).toBeGreaterThanOrEqual(2);
    expect(memory.rawSummaryText).toContain('Memory Management Live Check');

    expect(storage.ok).toBe(true);
    expect(storage.sections.length).toBeGreaterThanOrEqual(2);
    expect(storage.rawSummaryText).toContain('Storage & NTFS Live Check');

    expect(registry.ok).toBe(true);
    expect(registry.sections.length).toBeGreaterThanOrEqual(2);
    expect(registry.rawSummaryText).toContain('Registry Hives Live Check');
  }, 30000);

  it('includes Stage G deep-dives for Security (LSASS/ACL), Event Logging & ETW, and Windows Update & WinSxS', () => {
    expect(getNodesForView('architecture', 'sec-lsass').map((n) => n.id)).toEqual([
      'auth-winlogon',
      'auth-lsass',
      'auth-token',
      'auth-uac',
      'auth-srm-acl'
    ]);
    expect(getNodesForView('architecture', 'sec-event-audit').map((n) => n.id)).toEqual([
      'ev-providers',
      'ev-service',
      'ev-channels',
      'ev-storage',
      'ev-triage'
    ]);
    expect(getNodesForView('filesystem', 'fs-winsxs').map((n) => n.id)).toEqual([
      'wu-service',
      'wu-cache',
      'wu-cbs',
      'wu-winsxs',
      'wu-repair'
    ]);
  });

  it('executes real read-only Live Checks for Security, EventLog, and Updates on this Windows host', async () => {
    const [security, eventlog, updates] = await Promise.all([
      runSubsystemLiveCheck('security'),
      runSubsystemLiveCheck('eventlog'),
      runSubsystemLiveCheck('updates')
    ]);
    expect(security.ok).toBe(true);
    expect(security.sections.length).toBeGreaterThanOrEqual(2);
    expect(security.rawSummaryText).toContain('Security (LSASS / Token / UAC) Live Check');

    expect(eventlog.ok).toBe(true);
    expect(eventlog.sections.length).toBeGreaterThanOrEqual(2);
    expect(eventlog.rawSummaryText).toContain('Event Logging & ETW Live Check');

    expect(updates.ok).toBe(true);
    expect(updates.sections.length).toBeGreaterThanOrEqual(2);
    expect(updates.rawSummaryText).toContain('Windows Update & WinSxS Live Check');
  }, 30000);
});
