import 'dotenv/config';
import { fromPath } from 'pdf2pic';
import { ChatOpenAI } from '@langchain/openai';
import { HumanMessage } from '@langchain/core/messages';
import { runUnstructured } from './utils/UnstructuredDocument';
import { runMuPDF } from './utils/Mupdf';
import { runPDFLoader } from './utils/PdfLoader';
import { runMultimodal } from './utils/Multimodal';
import { downloadAgrometeoPDFs, downloadViticulturePDFs } from './utils/AgrometeoDownloader';

type ProcessingMethod = 'pdfloader' | 'unstructured' | 'multimodal' | 'mupdf' | 'download' | 'download-vite';

// Basic LangChain skeleton
async function main(): Promise<void> {
  // Get command line argument
  const method = process.argv[2] as ProcessingMethod;

  if (!method || !['pdfloader', 'unstructured', 'multimodal', 'mupdf', 'download', 'download-vite'].includes(method)) {
    console.log('Usage: npm run dev <method>');
    console.log('Methods:');
    console.log('  pdfloader    - Basic PDF text extraction');
    console.log('  unstructured - Advanced layout analysis with Unstructured API');
    console.log('  multimodal   - Vision-based analysis with GPT-4o');
    console.log('  mupdf        - MuPDF-based image and text separation');
    console.log('  download     - Download Agrometeo PDFs from Liguria region');
    console.log('  download-vite - Download Viticulture PDFs from Liguria region');
    console.log('\nExample: npm run dev download-vite');
    process.exit(1);
  }

  console.log(`LangChain TypeScript App Starting with method: ${method}...\n`);

  switch (method) {
    case 'pdfloader':
      await runPDFLoader();
      break;
    case 'unstructured':
      await runUnstructured();
      break;
    case 'multimodal':
      await runMultimodal();
      break;
    case 'mupdf':
      await runMuPDF('viticulture_downloads/Viticulture_IM_2021_03.pdf');
      break;
    case 'download':
      await downloadAgrometeoPDFs();
      break;
    case 'download-vite':
      await downloadViticulturePDFs();
      break;
  }
}




main().catch(console.error);
