import 'dotenv/config';
import { fromPath } from 'pdf2pic';
import { ChatOpenAI } from '@langchain/openai';
import { HumanMessage } from '@langchain/core/messages';
import { runUnstructured } from './utils/UnstructuredDocument';
import { runMuPDF } from './utils/Mupdf';
import { runPDFLoader } from './utils/PdfLoader';
import { runMultimodal } from './utils/Multimodal';

type ProcessingMethod = 'pdfloader' | 'unstructured' | 'multimodal' | 'mupdf';

// Basic LangChain skeleton
async function main(): Promise<void> {
  // Get command line argument
  const method = process.argv[2] as ProcessingMethod;

  if (!method || !['pdfloader', 'unstructured', 'multimodal', 'mupdf'].includes(method)) {
    console.log('Usage: npm run dev <method>');
    console.log('Methods:');
    console.log('  pdfloader    - Basic PDF text extraction');
    console.log('  unstructured - Advanced layout analysis with Unstructured API');
    console.log('  multimodal   - Vision-based analysis with GPT-4o');
    console.log('  mupdf        - MuPDF-based image and text separation');
    console.log('\nExample: npm run dev mupdf');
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
      await runMuPDF();
      break;
  }
}




main().catch(console.error);
