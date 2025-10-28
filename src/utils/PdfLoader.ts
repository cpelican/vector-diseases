import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";




export async function runPDFLoader(): Promise<void> {
  console.log('📄 Running PDFLoader (Basic text extraction)...\n');

  const loader = new PDFLoader('src/pdf/SP15.pdf');
  const docs = await loader.load();
  console.log(`Extracted ${docs.length} text documents`);

  // Show first few documents
  docs.slice(0, 3).forEach((doc, index) => {
    console.log(`\nDocument ${index + 1}:`);
    console.log(`Content: ${doc.pageContent.substring(0, 200)}...`);
    console.log(`Metadata:`, doc.metadata);
  });
}
