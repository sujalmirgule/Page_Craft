import type React from 'react';
import type { z } from 'zod';
import type {
  BlockSchema,
  BlockType,
  BreakpointKey,
  ThemeConfig,
} from '@pagecraft/types';

export type BlockCategory =
  | 'header'
  | 'profile'
  | 'showcase'
  | 'credentials'
  | 'engagement'
  | 'content'
  | 'integrations';

export interface ResponsiveRules {
  supportedBreakpoints: readonly BreakpointKey[];
  supportsHideOnBreakpoint: boolean;
  defaultColumns?: Partial<Record<BreakpointKey, number>>;
}

export interface BlockValidationResult {
  valid: boolean;
  errors: string[];
}

export interface BlockRendererProps<TBlock extends BlockSchema = BlockSchema> {
  block: TBlock;
  theme?: ThemeConfig;
  breakpoint?: BreakpointKey;
  interactive?: boolean;
  selectedElementPath?: string | null;
  onSelectElement?: (elementPath: string) => void;
  onReorderChild?: (listKey: string, fromIndex: number, toIndex: number) => void;
  showHiddenElements?: boolean;
}

export interface ComponentDefinition<TBlock extends BlockSchema = BlockSchema> {
  type: BlockType;
  version: number;
  label: string;
  description: string;
  category: BlockCategory;
  isAlias?: boolean;
  isExtension?: boolean;
  defaultProps: (id: string, order?: number) => TBlock;
  schema: z.ZodTypeAny;
  renderer: React.ComponentType<BlockRendererProps<TBlock>>;
  responsiveRules: ResponsiveRules;
  validation: (block: unknown) => BlockValidationResult;
}
