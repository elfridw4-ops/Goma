import 'react';

export interface WebMcpToolParameterSchema {
  type: 'object';
  properties: Record<
    string,
    {
      type: 'string' | 'number' | 'boolean';
      description: string;
      enum?: string[];
    }
  >;
  required?: string[];
}

export interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: WebMcpToolParameterSchema;
  execute: (args: Record<string, unknown>) => Promise<unknown> | unknown;
}

export interface NavigatorModelContext {
  registerTool?: (tool: WebMcpToolDefinition) => void;
  unregisterTool?: (name: string) => void;
  provideContext?: (options: { tools: WebMcpToolDefinition[] }) => void;
}

declare global {
  interface Navigator {
    modelContext?: NavigatorModelContext;
  }
}

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface FormHTMLAttributes<T> {
    toolname?: string;
    tooldescription?: string;
    toolautosubmit?: string | boolean;
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface InputHTMLAttributes<T> {
    toolparamdescription?: string;
    toolparamtitle?: string;
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface SelectHTMLAttributes<T> {
    toolparamdescription?: string;
    toolparamtitle?: string;
  }
}
