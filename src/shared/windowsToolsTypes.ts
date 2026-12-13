export type WindowsToolCategory =
  | 'network'
  | 'security'
  | 'users-services'
  | 'system-hardware'
  | 'monitoring'
  | 'remote-files'
  | 'registry'
  | 'custom';

export type WindowsToolLayer =
  | 'winx'
  | 'mmc'
  | 'cpl'
  | 'settings'
  | 'system32'
  | 'registry'
  | 'custom';

export type WindowsToolLaunchKind = 'msc' | 'cpl' | 'exe' | 'uri' | 'folder' | 'regkey';

export interface WindowsToolDefinition {
  id: string;
  category: Exclude<WindowsToolCategory, 'custom'>;
  layer: Exclude<WindowsToolLayer, 'custom'>;
  inWinX: boolean;
  titleEn: string;
  titleRu: string;
  summaryEn: string;
  summaryRu: string;
  runCommand: string;
  launchKind: WindowsToolLaunchKind;
  target: string;
  args?: string[];
  registryKey?: string;
  checkSystem32File?: string;
  proEditionHint?: boolean;
  supportsAdmin: boolean;
  recommendedAdmin: boolean;
  tags: string[];
}

export interface CustomWindowsToolRecord {
  id: string;
  category: WindowsToolCategory;
  titleEn: string;
  titleRu: string;
  summaryEn: string;
  summaryRu: string;
  targetPath: string;
  args: string;
  recommendedAdmin: boolean;
  tags: string[];
  updatedAt: string;
}

export interface UpsertCustomWindowsToolInput {
  id?: string;
  category?: WindowsToolCategory;
  titleEn: string;
  titleRu?: string;
  summaryEn?: string;
  summaryRu?: string;
  targetPath: string;
  args?: string;
  recommendedAdmin?: boolean;
  tags?: string[];
  isFavorite?: boolean;
}

export interface WindowsToolItem {
  id: string;
  category: WindowsToolCategory;
  layer: WindowsToolLayer;
  inWinX: boolean;
  titleEn: string;
  titleRu: string;
  summaryEn: string;
  summaryRu: string;
  runCommand: string;
  targetPath?: string;
  args?: string;
  registryKey?: string;
  isDynamicAdapter?: boolean;
  supportsAdmin: boolean;
  recommendedAdmin: boolean;
  tags: string[];
  isBuiltIn: boolean;
  isFavorite: boolean;
  available: boolean;
  availabilityNote?: string;
  launchCount: number;
  lastLaunchedAt: string | null;
}

export interface WindowsToolLaunchResult {
  ok: boolean;
  id: string;
  elevated: boolean;
  cancelled?: boolean;
  message: string;
}

export interface WindowsToolBrowseResult {
  ok: boolean;
  canceled?: boolean;
  filePath?: string;
  suggestedTitle?: string;
}
