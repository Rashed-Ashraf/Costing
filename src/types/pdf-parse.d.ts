declare module 'pdf-parse' {
  interface PDFData {
    numpages: number;
    numrender: number;
    info: Record<string, unknown>;
    metadata: unknown;
    text: string;
    version: string;
  }

  function PDFParse(
    dataBuffer: Buffer,
    options?: {
      pagerender?: (pageData: unknown) => string | Promise<string>;
      max?: number;
      version?: string;
    }
  ): Promise<PDFData>;

  export default PDFParse;
}
