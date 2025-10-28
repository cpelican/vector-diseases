


async function UnstructuredDocument(url: string) {
  try {

    console.log('Sending PDF to Unstructured API...');
     const response = await fetch(url);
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
}


export async function runUnstructured(): Promise<void> {
  console.log('🔍 Running Unstructured API (Advanced layout analysis)...\n');

  await UnstructuredDocument('https://sia.regione.liguria.it/apps/data/Bollettini/vite/2025/SP15.pdf');
}
