import { lookupOuiVendor, normalizeMac } from './ouiVendors';
import { ipv4ToInt } from './scannerParsers';
import type { DeviceCategory, NetworkDeviceRecord } from './scannerTypes';
import type {
  TopologyEdgeRecord,
  TopologyGraphSnapshot,
  TopologyLayoutPreset,
  TopologyLinkType,
  TopologyNodeRecord
} from './topologyTypes';

export const VALID_TOPOLOGY_LINK_TYPES: readonly TopologyLinkType[] = [
  'uplink',
  'ethernet',
  'wifi',
  'fiber',
  'vpn'
];

export const VALID_LAYOUT_PRESETS: readonly TopologyLayoutPreset[] = ['subnet', 'radial', 'grid'];

export function sanitizeLinkType(raw: unknown): TopologyLinkType {
  if (typeof raw === 'string' && VALID_TOPOLOGY_LINK_TYPES.includes(raw as TopologyLinkType)) {
    return raw as TopologyLinkType;
  }
  return 'ethernet';
}

export function inferSubnetGroup(ip: string): string {
  const trimmed = ip.trim();
  if (ipv4ToInt(trimmed) === null) return 'Core / Manual';
  const parts = trimmed.split('.');
  return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
}

function makeIpNodeId(ip: string): string {
  return `node-${ip.replace(/[^a-zA-Z0-9]/g, '-')}`;
}

function isHubType(type: DeviceCategory): boolean {
  return type === 'router' || type === 'switch';
}

/** Computes non-overlapping coordinates for the chosen layout preset. */
export function computeTopologyLayout(
  nodes: TopologyNodeRecord[],
  _edges: TopologyEdgeRecord[],
  preset: TopologyLayoutPreset
): TopologyNodeRecord[] {
  if (nodes.length === 0) return [];

  if (preset === 'grid') {
    const cols = Math.max(2, Math.min(5, Math.ceil(Math.sqrt(nodes.length))));
    return nodes.map((node, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      return {
        ...node,
        x: 130 + col * 230,
        y: 110 + row * 145
      };
    });
  }

  if (preset === 'radial') {
    const hubs = nodes.filter((n) => isHubType(n.deviceType));
    const others = nodes.filter((n) => !isHubType(n.deviceType));
    const cx = 540;
    const cy = 330;
    const positioned = new Map<string, { x: number; y: number }>();

    if (hubs.length === 1) {
      positioned.set(hubs[0].id, { x: cx, y: cy });
    } else if (hubs.length > 1) {
      const rHub = 110;
      hubs.forEach((h, idx) => {
        const angle = (2 * Math.PI * idx) / hubs.length - Math.PI / 2;
        positioned.set(h.id, {
          x: Math.round(cx + rHub * Math.cos(angle)),
          y: Math.round(cy + rHub * Math.sin(angle))
        });
      });
    }

    const rOuter = hubs.length > 0 ? Math.max(230, 170 + others.length * 14) : 220;
    others.forEach((n, idx) => {
      const angle = (2 * Math.PI * idx) / Math.max(1, others.length) - Math.PI / 2;
      positioned.set(n.id, {
        x: Math.round(cx + rOuter * Math.cos(angle)),
        y: Math.round(cy + rOuter * Math.sin(angle))
      });
    });

    return nodes.map((n) => {
      const pos = positioned.get(n.id);
      return pos ? { ...n, x: pos.x, y: pos.y } : n;
    });
  }

  // Default: 'subnet' — group horizontally by subnetGroup, hubs at top of each group.
  const groups = new Map<string, TopologyNodeRecord[]>();
  for (const node of nodes) {
    const grp = node.subnetGroup || inferSubnetGroup(node.ip);
    const list = groups.get(grp) ?? [];
    list.push(node);
    groups.set(grp, list);
  }

  const positioned = new Map<string, { x: number; y: number }>();
  let cursorX = 120;

  for (const [, groupNodes] of groups.entries()) {
    const hubs = groupNodes.filter((n) => isHubType(n.deviceType));
    const leaves = groupNodes.filter((n) => !isHubType(n.deviceType));

    const cols = Math.max(1, Math.min(3, Math.ceil(Math.sqrt(Math.max(1, leaves.length)))));
    const groupWidth = Math.max(220, cols * 220);

    // Place hubs centered on top row of the subnet box.
    const hubStartX = cursorX + Math.max(0, (groupWidth - hubs.length * 220) / 2);
    hubs.forEach((hub, idx) => {
      positioned.set(hub.id, {
        x: Math.round(hubStartX + idx * 220 + 60),
        y: 120
      });
    });

    const leafStartY = hubs.length > 0 ? 275 : 130;
    leaves.forEach((leaf, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      positioned.set(leaf.id, {
        x: Math.round(cursorX + col * 220 + 60),
        y: Math.round(leafStartY + row * 145)
      });
    });

    cursorX += groupWidth + 110;
  }

  return nodes.map((n) => {
    const pos = positioned.get(n.id);
    return pos ? { ...n, x: pos.x, y: pos.y } : n;
  });
}

export interface LocalInterfaceHint {
  name: string;
  ip: string;
  mac: string;
  gateway: string | null;
}

/**
 * Builds a connected topology graph from SQLite Scanner devices, local host
 * interfaces, and detected default gateways, preserving user notes/VLANs for
 * matching existing nodes.
 */
export function buildTopologyFromInventory(input: {
  devices: NetworkDeviceRecord[];
  localHostName: string;
  localInterfaces: LocalInterfaceHint[];
  existingNodes: TopologyNodeRecord[];
}): { nodes: TopologyNodeRecord[]; edges: TopologyEdgeRecord[] } {
  const existingByIp = new Map<string, TopologyNodeRecord>();
  for (const n of input.existingNodes) {
    if (n.ip) existingByIp.set(n.ip, n);
  }

  const nodeByIp = new Map<string, TopologyNodeRecord>();
  const gatewayIps = new Set<string>();
  const localIps = new Set<string>();

  for (const iface of input.localInterfaces) {
    if (iface.ip && ipv4ToInt(iface.ip) !== null) {
      localIps.add(iface.ip);
    }
    if (iface.gateway && ipv4ToInt(iface.gateway) !== null) {
      gatewayIps.add(iface.gateway);
    }
  }

  // 1. Import devices from SQLite Network Scanner registry.
  for (const dev of input.devices) {
    const prev = existingByIp.get(dev.ip);
    const isGw = gatewayIps.has(dev.ip);
    const isLocal = localIps.has(dev.ip);
    let deviceType: DeviceCategory = dev.deviceType;
    if (deviceType === 'unknown') {
      if (isGw) deviceType = 'router';
      else if (isLocal) deviceType = 'workstation';
    }
    const label =
      dev.customName ||
      dev.hostname ||
      prev?.label ||
      (isGw ? 'Default Gateway' : isLocal ? input.localHostName : dev.ip);

    nodeByIp.set(dev.ip, {
      id: prev?.id ?? makeIpNodeId(dev.ip),
      label,
      ip: dev.ip,
      mac: dev.mac || prev?.mac || '',
      vendor: dev.vendor || prev?.vendor || (dev.mac ? lookupOuiVendor(dev.mac) : ''),
      deviceType,
      subnetGroup: prev?.subnetGroup || inferSubnetGroup(dev.ip),
      vlan: prev?.vlan || '',
      status: dev.lastStatus,
      isLocal,
      notes: dev.notes || prev?.notes || '',
      x: prev?.x ?? 0,
      y: prev?.y ?? 0
    });
  }

  // 2. Ensure detected local interfaces & gateways appear even if Scanner hasn't run yet.
  for (const iface of input.localInterfaces) {
    if (iface.ip && ipv4ToInt(iface.ip) !== null && !nodeByIp.has(iface.ip)) {
      const prev = existingByIp.get(iface.ip);
      const mac = iface.mac ? normalizeMac(iface.mac) : '';
      nodeByIp.set(iface.ip, {
        id: prev?.id ?? makeIpNodeId(iface.ip),
        label: prev?.label || `${input.localHostName} (${iface.name})`,
        ip: iface.ip,
        mac,
        vendor: mac ? lookupOuiVendor(mac) : '',
        deviceType: prev?.deviceType ?? 'workstation',
        subnetGroup: prev?.subnetGroup || inferSubnetGroup(iface.ip),
        vlan: prev?.vlan || '',
        status: 'online',
        isLocal: true,
        notes: prev?.notes || `Local interface: ${iface.name}`,
        x: prev?.x ?? 0,
        y: prev?.y ?? 0
      });
    }

    if (iface.gateway && ipv4ToInt(iface.gateway) !== null && !nodeByIp.has(iface.gateway)) {
      const prev = existingByIp.get(iface.gateway);
      nodeByIp.set(iface.gateway, {
        id: prev?.id ?? makeIpNodeId(iface.gateway),
        label: prev?.label || 'Default Gateway',
        ip: iface.gateway,
        mac: prev?.mac || '',
        vendor: prev?.vendor || '',
        deviceType: 'router',
        subnetGroup: prev?.subnetGroup || inferSubnetGroup(iface.gateway),
        vlan: prev?.vlan || '',
        status: 'online',
        isLocal: false,
        notes: prev?.notes || 'Detected default gateway',
        x: prev?.x ?? 0,
        y: prev?.y ?? 0
      });
    }
  }

  // 3. Preserve purely manual non-IP nodes from previous topology.
  const allNodes: TopologyNodeRecord[] = Array.from(nodeByIp.values());
  for (const prev of input.existingNodes) {
    if (!prev.ip || !nodeByIp.has(prev.ip)) {
      if (!allNodes.some((n) => n.id === prev.id)) {
        allNodes.push(prev);
      }
    }
  }

  // 4. Build clean subnet-to-hub edges (avoid duplicates).
  const edges: TopologyEdgeRecord[] = [];
  const edgeKeys = new Set<string>();
  const bySubnet = new Map<string, TopologyNodeRecord[]>();
  for (const n of allNodes) {
    const list = bySubnet.get(n.subnetGroup) ?? [];
    list.push(n);
    bySubnet.set(n.subnetGroup, list);
  }

  const subnetHubs: TopologyNodeRecord[] = [];
  for (const [, group] of bySubnet.entries()) {
    const hub =
      group.find((n) => n.deviceType === 'router') ??
      group.find((n) => n.deviceType === 'switch') ??
      group.find((n) => n.isLocal) ??
      group[0];
    if (!hub) continue;
    subnetHubs.push(hub);

    for (const member of group) {
      if (member.id === hub.id) continue;
      const pairKey = [hub.id, member.id].sort().join('::');
      if (edgeKeys.has(pairKey)) continue;
      edgeKeys.add(pairKey);
      const linkType: TopologyLinkType = isHubType(member.deviceType) ? 'uplink' : 'ethernet';
      edges.push({
        id: `edge-${hub.id}-${member.id}`,
        sourceId: hub.id,
        targetId: member.id,
        label: linkType === 'uplink' ? 'Uplink' : '',
        linkType
      });
    }
  }

  // Connect multiple subnet hubs into a core backbone chain.
  for (let i = 1; i < subnetHubs.length; i += 1) {
    const a = subnetHubs[0];
    const b = subnetHubs[i];
    const pairKey = [a.id, b.id].sort().join('::');
    if (edgeKeys.has(pairKey)) continue;
    edgeKeys.add(pairKey);
    edges.push({
      id: `edge-core-${a.id}-${b.id}`,
      sourceId: a.id,
      targetId: b.id,
      label: 'Route',
      linkType: 'uplink'
    });
  }

  const laidOut = computeTopologyLayout(allNodes, edges, 'subnet');
  return { nodes: laidOut, edges };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function linkStrokeColor(linkType: TopologyLinkType): string {
  switch (linkType) {
    case 'uplink':
      return '#D926A9';
    case 'fiber':
      return '#F59E0B';
    case 'wifi':
      return '#22C55E';
    case 'vpn':
      return '#A855F7';
    default:
      return '#3B82F6';
  }
}

/** Renders a clean, self-contained SVG diagram for BavaNET / SiNETx export. */
export function renderTopologySvg(
  graph: TopologyGraphSnapshot,
  options?: { title?: string; dark?: boolean }
): string {
  const dark = options?.dark ?? true;
  const bg = dark ? '#0F172A' : '#F8FAFC';
  const cardBg = dark ? '#1E293B' : '#FFFFFF';
  const border = dark ? '#334155' : '#CBD5E1';
  const textMain = dark ? '#F1F5F9' : '#0F172A';
  const textSub = dark ? '#94A3B8' : '#475569';
  const title = options?.title || 'SiNETx Network Topology';

  const pad = 90;
  const nodeW = 164;
  const nodeH = 74;

  const xs = graph.nodes.map((n) => n.x);
  const ys = graph.nodes.map((n) => n.y);
  const minX = xs.length > 0 ? Math.min(...xs) - pad : 0;
  const minY = ys.length > 0 ? Math.min(...ys) - pad : 0;
  const maxX = xs.length > 0 ? Math.max(...xs) + nodeW + pad : 960;
  const maxY = ys.length > 0 ? Math.max(...ys) + nodeH + pad : 540;
  const width = Math.max(800, Math.round(maxX - minX));
  const height = Math.max(460, Math.round(maxY - minY + 50));

  const nodeMap = new Map<string, TopologyNodeRecord>();
  for (const n of graph.nodes) nodeMap.set(n.id, n);

  const lines: string[] = [];
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
  );
  lines.push(`<rect width="${width}" height="${height}" fill="${bg}"/>`);
  lines.push(
    `<text x="24" y="32" fill="${textMain}" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700">${escapeXml(title)}</text>`
  );
  lines.push(
    `<text x="24" y="50" fill="${textSub}" font-family="Consolas, monospace" font-size="11">${escapeXml(
      `Nodes: ${graph.nodes.length} · Links: ${graph.edges.length} · Exported: ${graph.updatedAt}`
    )}</text>`
  );

  // Draw edges
  for (const edge of graph.edges) {
    const src = nodeMap.get(edge.sourceId);
    const dst = nodeMap.get(edge.targetId);
    if (!src || !dst) continue;
    const x1 = Math.round(src.x - minX);
    const y1 = Math.round(src.y - minY + 40);
    const x2 = Math.round(dst.x - minX);
    const y2 = Math.round(dst.y - minY + 40);
    const color = linkStrokeColor(edge.linkType);
    const dash = edge.linkType === 'wifi' || edge.linkType === 'vpn' ? ' stroke-dasharray="6 4"' : '';
    lines.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2"${dash}/>`
    );
    if (edge.label) {
      const mx = Math.round((x1 + x2) / 2);
      const my = Math.round((y1 + y2) / 2) - 5;
      lines.push(
        `<text x="${mx}" y="${my}" text-anchor="middle" fill="${textSub}" font-family="Consolas, monospace" font-size="10">${escapeXml(edge.label)}</text>`
      );
    }
  }

  // Draw nodes
  for (const node of graph.nodes) {
    const cx = Math.round(node.x - minX);
    const cy = Math.round(node.y - minY + 40);
    const rx = Math.round(cx - nodeW / 2);
    const ry = Math.round(cy - nodeH / 2);
    const accent =
      node.deviceType === 'router'
        ? '#D926A9'
        : node.isLocal
          ? '#3B82F6'
          : node.status === 'online'
            ? '#22C55E'
            : '#64748B';

    lines.push(
      `<rect x="${rx}" y="${ry}" width="${nodeW}" height="${nodeH}" rx="10" fill="${cardBg}" stroke="${accent}" stroke-width="2"/>`
    );
    lines.push(
      `<circle cx="${rx + 14}" cy="${ry + 16}" r="4.5" fill="${
        node.status === 'online' ? '#22C55E' : node.status === 'offline' ? '#EF4444' : '#94A3B8'
      }"/>`
    );
    lines.push(
      `<text x="${rx + 24}" y="${ry + 20}" fill="${textMain}" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700">${escapeXml(
        node.label.slice(0, 20)
      )}</text>`
    );
    lines.push(
      `<text x="${rx + 12}" y="${ry + 40}" fill="${textSub}" font-family="Consolas, monospace" font-size="11">${escapeXml(
        node.ip || 'No IP'
      )}</text>`
    );
    const meta = [node.deviceType.toUpperCase(), node.vlan ? `VLAN ${node.vlan}` : node.subnetGroup]
      .filter(Boolean)
      .join(' · ');
    lines.push(
      `<text x="${rx + 12}" y="${ry + 58}" fill="${border === '#334155' ? '#94A3B8' : '#64748B'}" font-family="Consolas, monospace" font-size="9.5">${escapeXml(
        meta.slice(0, 26)
      )}</text>`
    );
  }

  lines.push('</svg>');
  return lines.join('\n');
}

export function serializeTopologyJson(graph: TopologyGraphSnapshot): string {
  return JSON.stringify(
    {
      schema: 'sinetx/topology',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      nodes: graph.nodes,
      edges: graph.edges
    },
    null,
    2
  );
}
