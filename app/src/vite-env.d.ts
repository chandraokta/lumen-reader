/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare module 'mammoth' {
  interface MammothResult {
    value: string;
    messages: Array<{ type: string; message: string }>;
  }
  const mammoth: {
    convertToHtml(input: { arrayBuffer: ArrayBuffer }, options?: Record<string, unknown>): Promise<MammothResult>;
    extractRawText(input: { arrayBuffer: ArrayBuffer }): Promise<MammothResult>;
  };
  export default mammoth;
}

declare module 'node-unrar-js/esm/index.esm.js' {
  export function createExtractorFromData(options: {
    wasmBinary?: ArrayBuffer;
    data: ArrayBuffer;
    password?: string;
  }): Promise<{
    getFileList(): { fileHeaders: Iterable<Record<string, any>> };
    extract(options?: { files?: string[] | ((header: Record<string, any>) => boolean); password?: string }): {
      files: Iterable<{ fileHeader: Record<string, any>; extraction?: Uint8Array }>;
    };
  }>;
}

declare module 'node-unrar-js/esm/js/unrar.wasm?url' {
  const url: string;
  export default url;
}
