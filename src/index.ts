import 'dotenv/config';
import { fromPath } from 'pdf2pic';
import { ChatOpenAI } from '@langchain/openai';
import { HumanMessage } from '@langchain/core/messages';
import { runUnstructured } from './utils/UnstructuredDocument';
import { runMuPDF } from './utils/Mupdf';
import { runPDFLoader } from './utils/PdfLoader';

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



const pdfPageToBase64 = async (pdfPath: string, pageNumber: number): Promise<string> => {

  const convert = fromPath(pdfPath, {
    density: 100,           // output resolution
    saveFilename: "page",
    savePath: "./temp",
    format: "png",
    width: 2000,
    height: 2000
  });

  const result = await convert(pageNumber, true);
  return result.toString();
}

async function runMultimodal(): Promise<void> {
  console.log('👁️ Running Multimodal Analysis (Vision-based)...\n');

  if (!process.env.OPENAI_API_KEY) {
    console.log('❌ OPENAI_API_KEY is required for multimodal analysis');
    return;
  }

  try {
    const llm = new ChatOpenAI({
      modelName: 'gpt-4o-mini',
      openAIApiKey: process.env.OPENAI_API_KEY,
    });

    // For multimodal analysis, you would convert PDF to image first
    console.log('Multimodal analysis would require PDF-to-image conversion');
    console.log('This is a placeholder - implement PDF to image conversion for full functionality');

    const base64Image = await pdfPageToBase64('src/pdf/SP15.pdf', 1);
    const message = new HumanMessage({
      content: [
        { type: 'text', text: 'Analyze this PDF page and describe any images, charts, or diagrams you see.' },
        { type: 'image_url', image_url: { url: `data:image/png;base64,${base64Image}` } }
      ]
    });
    const response = await llm.invoke([message]);
    console.log('Multimodal analysis:', response.content);

  } catch (error) {
    console.log('Multimodal analysis error:', error);
  }
}



main().catch(console.error);
