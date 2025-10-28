import * as fs from 'fs';
import * as path from 'path';


interface MuPDFResult {
  text: string[];
  images: Array<{
    pageNumber: number;
    imageIndex: number;
    base64: string;
    width: number;
    height: number;
    bbox: { x0: number; y0: number; x1: number; y1: number };
  }>;
}

export const extractWithMuPDF = async (pdfPath: string): Promise<MuPDFResult> => {
  console.log('📖 Loading PDF with MuPDF...');
  const mupdf = await import('mupdf');
  const doc = mupdf.PDFDocument.openDocument(pdfPath);
  const pageCount = doc.countPages();

  const result: MuPDFResult = {
    text: [],
    images: []
  };

  console.log(`Processing ${pageCount} pages...`);

  for (let pageNum = 0; pageNum < pageCount; pageNum++) {
    const page = doc.loadPage(pageNum);

    // Extract text using structured text
    const stext = page.toStructuredText();
    if (stext) {
      const pageText = stext.asText();
      if (pageText.trim()) {
        result.text.push(`Page ${pageNum + 1}: ${pageText}`);
      }
    }

    // Extract images from the page
    const pixmap = page.toPixmap(mupdf.Matrix.scale(2, 2), mupdf.ColorSpace.DeviceRGB, false);
    const imageData = pixmap.asPNG();

    if (imageData && imageData.length > 0) {
      const base64 = Buffer.from(imageData).toString('base64');
      const bbox = page.getBounds();

      result.images.push({
        pageNumber: pageNum + 1,
        imageIndex: result.images.length,
        base64: base64,
        width: pixmap.getWidth(),
        height: pixmap.getHeight(),
        bbox: {
          x0: bbox[0],
          y0: bbox[1],
          x1: bbox[2],
          y1: bbox[3]
        }
      });
    }

    page.destroy();
  }

  doc.destroy();
  return result;
}

export async function runMuPDF(): Promise<void> {
  console.log('📖 Running MuPDF (Image and Text Separation)...\n');

  try {
    const result = await extractWithMuPDF('src/pdf/SP15.pdf');

    console.log('=== MUPDF EXTRACTION RESULTS ===\n');

    // Show text extraction results
    console.log(`📝 TEXT EXTRACTION (${result.text.length} pages):`);
    result.text.forEach((text, index) => {
      console.log(`\nPage ${index + 1} Text:`);
      console.log(text.substring(0, 300) + (text.length > 300 ? '...' : ''));
    });

    // Show image extraction results
    console.log(`\n🖼️ IMAGE EXTRACTION (${result.images.length} images):`);
    result.images.forEach((image, index) => {
      console.log(`\nImage ${index + 1}:`);
      console.log(`  Page: ${image.pageNumber}`);
      console.log(`  Dimensions: ${image.width}x${image.height}`);
      console.log(`  Bounding Box: (${image.bbox.x0}, ${image.bbox.y0}) to (${image.bbox.x1}, ${image.bbox.y1})`);
      console.log(`  Base64 length: ${image.base64.length} characters`);
    });

    // Save results to files
    const outputDir = './mupdf_output';
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Save text to file
    fs.writeFileSync(path.join(outputDir, 'extracted_text.txt'), result.text.join('\n\n'));
    console.log(`\n💾 Text saved to: ${outputDir}/extracted_text.txt`);

    // Save images to files
    result.images.forEach((image, index) => {
      const imageBuffer = Buffer.from(image.base64, 'base64');
      const filename = `image_${image.pageNumber}_${index + 1}.png`;
      fs.writeFileSync(path.join(outputDir, filename), imageBuffer);
      console.log(`💾 Image saved to: ${outputDir}/${filename}`);
    });

  } catch (error) {
    console.log('MuPDF extraction error:', error);
  }
}
