import 'dotenv/config';
import { PDFLoader } from "langchain/document_loaders/fs/pdf";
import { UnstructuredLoader } from "langchain/document_loaders/fs/unstructured";
import { ChatOpenAI } from '@langchain/openai';
import * as fs from 'fs';
import * as path from 'path';

// Basic LangChain skeleton
async function main(): Promise<void> {
  console.log('LangChain TypeScript App Starting...');

  // Method 1: Standard PDF text extraction
  const loader = new PDFLoader('src/pdf/SP15.pdf');
  const docs = await loader.load();
  console.log(`Extracted ${docs.length} text documents`);

   // Method 2: UnstructuredLoader for better layout analysis (as per LangChain docs)
   try {
     // Download the PDF and send it directly to the API
     const pdfUrl = 'https://sia.regione.liguria.it/apps/data/Bollettini/vite/2025/SP15.pdf';

     console.log('Downloading PDF from URL...');
     const response = await fetch(pdfUrl);
     if (!response.ok) {
       throw new Error(`Failed to download PDF: ${response.statusText}`);
     }

     const pdfBuffer = await response.arrayBuffer();
     console.log('PDF downloaded successfully');
     // https://github.com/Unstructured-IO/unstructured-api

     const formData = new FormData();
     const blob = new Blob([pdfBuffer], { type: 'application/pdf' });
     formData.append('files', blob, 'SP15.pdf');
     formData.append('strategy', 'auto');
     formData.append('languages', 'it');

     const apiResponse = await fetch('http://localhost:8000/general/v0/general', {
       method: 'POST',
       body: formData,
       headers: {
         'Accept': 'application/json',
       },
     });

     if (!apiResponse.ok) {
       throw new Error(`API request failed: ${apiResponse.statusText}`);
     }

     const result = await apiResponse.json();
     console.log(`Unstructured API processed the PDF and returned elements`);

     // Convert the API response to LangChain documents
     const resultArray = Array.isArray(result) ? result : [];
     const unstructuredDocs = resultArray.map((element: any, index: number) => ({
       pageContent: element.text || '',
       metadata: {
         ...element.metadata,
         type: element.type,
         elementId: index,
       }
     }));

     // Show metadata that includes layout information
     console.log('\n=== PDF ANALYSIS RESULTS ===\n');

     // Group elements by type
     const elementsByType = unstructuredDocs.reduce((acc: any, doc: any) => {
       const type = doc.metadata.type;
       if (!acc[type]) acc[type] = [];
       acc[type].push(doc);
       return acc;
     }, {});

     // Show summary
     console.log('📊 ELEMENT SUMMARY:');
     Object.entries(elementsByType).forEach(([type, elements]: [string, any]) => {
       console.log(`  ${type}: ${elements.length} elements`);
     });

     // Show detailed content for each type
     Object.entries(elementsByType).forEach(([type, elements]: [string, any]) => {
       console.log(`\n📄 ${type.toUpperCase()} ELEMENTS:`);
       elements.forEach((doc: any, index: number) => {
         const content = doc.pageContent.trim();
         const preview = content.length > 200 ? content.substring(0, 200) + '...' : content;

         console.log(`\n  ${type} #${index + 1}:`);
         console.log(`  Content: ${preview}`);
         console.log(`  Page: ${doc.metadata.page_number}`);
         if (doc.metadata.coordinates) {
           console.log(`  Position: ${JSON.stringify(doc.metadata.coordinates)}`);
         }
       });
     });

     // Show images specifically
     const images = elementsByType.Image || [];
     if (images.length > 0) {
       console.log(`\n🖼️  FOUND ${images.length} IMAGE(S):`);
       images.forEach((doc: any, index: number) => {
        if (doc.pageContent.trim().length > 0) {
          console.log(`\n  Image #${index + 1}:`);
          console.log(`  Page: ${doc.metadata.page_number}`);
          console.log(`  Content: ${doc.pageContent}`);
          if (doc.metadata.coordinates) {
            console.log(`  Position: ${JSON.stringify(doc.metadata.coordinates)}`);
          }
        }
       });
     }

   } catch (error) {
     console.log('UnstructuredLoader not available:', typeof error === 'object' && error !== null && 'message' in error ? error.message : 'Unknown error');
     console.log('To fix: Ensure Docker container is running and accessible');
   }

  // // Method 3: Multimodal analysis using LangChain's approach
  // try {
  //   const llm = new ChatOpenAI({
  //     model: 'gpt-4o-mini', // Supports vision
  //     openAIApiKey: process.env.OPENAI_API_KEY,
  //   });

  //   // For multimodal analysis, you would convert PDF to image first
  //   // This is a placeholder showing the LangChain pattern
  //   console.log('Multimodal analysis would require PDF-to-image conversion');

  // } catch (error) {
  //   console.log('Multimodal analysis not available:', error.message);
  // }
}

main().catch(console.error);
