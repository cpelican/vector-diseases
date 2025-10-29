import * as fs from 'fs';
import * as path from 'path';
import https from 'https';

interface DownloadResult {
  success: boolean;
  url: string;
  filePath: string;
  error?: string;
}

const downloadFile = (url: string, filePath: string): Promise<DownloadResult> => {
  return new Promise((resolve) => {
    const file = fs.createWriteStream(filePath);

    https.get(url, (response) => {
      if (response.statusCode === 200) {
        response.pipe(file);
        file.on('finish', () => {
          file.close();
          resolve({
            success: true,
            url,
            filePath
          });
        });
      } else {
        file.close();
        fs.unlink(filePath, () => {}); // Delete the empty file
        resolve({
          success: false,
          url,
          filePath,
          error: `HTTP ${response.statusCode}: ${response.statusMessage}`
        });
      }
    }).on('error', (error) => {
      file.close();
      fs.unlink(filePath, () => {}); // Delete the empty file
      resolve({
        success: false,
        url,
        filePath,
        error: error.message
      });
    });
  });
};

const formatMonth = (month: number): string => {
  return month.toString().padStart(2, '0');
};

const formatYear = (year: number): string => {
  return year.toString();
};

export async function downloadAgrometeoPDFs(): Promise<void> {
  console.log('🌾 Starting Agrometeo PDF Download Process...\n');

  // Create downloads directory
  const downloadsDir = path.join(process.cwd(), 'agrometeo_downloads');
  if (!fs.existsSync(downloadsDir)) {
    fs.mkdirSync(downloadsDir, { recursive: true });
    console.log(`📁 Created downloads directory: ${downloadsDir}`);
  }

  await downloadPDFsFromPattern(
    'https://sia.regione.liguria.it/apps/data/Bollettini/agrometeo/{year}/Agrometeo_{month}.pdf',
    downloadsDir,
    'Agrometeo'
  );
}

export async function downloadViticulturePDFs(): Promise<void> {
  console.log('🍇 Starting Viticulture PDF Download Process...\n');

  // Create downloads directory
  const downloadsDir = path.join(process.cwd(), 'viticulture_downloads');
  if (!fs.existsSync(downloadsDir)) {
    fs.mkdirSync(downloadsDir, { recursive: true });
    console.log(`📁 Created downloads directory: ${downloadsDir}`);
  }

  const provinces = ['SP', 'GE', 'IM', 'SV'];
  for (const province of provinces) {
    await downloadPDFsFromPattern(
      `https://sia.regione.liguria.it/apps/data/Bollettini/vite/{year}/${province}{month}.pdf`,
      downloadsDir,
      `Viticulture_${province}`
    );
  }
}

export async function downloadPDFsFromPattern(
  urlPattern: string,
  destinationFolder: string,
  filePrefix: string = 'Document'
): Promise<void> {
  console.log(`📥 Starting PDF Download Process...\n`);
  console.log(`🔗 URL Pattern: ${urlPattern}`);
  console.log(`📁 Destination: ${destinationFolder}\n`);

  // Create downloads directory
  if (!fs.existsSync(destinationFolder)) {
    fs.mkdirSync(destinationFolder, { recursive: true });
    console.log(`📁 Created downloads directory: ${destinationFolder}`);
  }

  const today = new Date();
  let currentYear = today.getFullYear();
  let currentMonth = today.getMonth() + 1; // getMonth() returns 0-11, we need 1-12

  const results: DownloadResult[] = [];
  let consecutiveErrors = 0;
  const maxConsecutiveErrors = 3; // Stop after 3 consecutive errors

  console.log(`📅 Starting from: ${currentYear}-${formatMonth(currentMonth)}`);
  console.log('🔄 Downloading PDFs month by month...\n');

  while (consecutiveErrors < maxConsecutiveErrors) {
    const yearStr = formatYear(currentYear);
    const monthStr = formatMonth(currentMonth);

    // Replace placeholders in URL pattern
    const url = urlPattern
      .replace('{year}', yearStr)
      .replace('{month}', monthStr);

    // Create filename: {filePrefix}_2023_01.pdf
    const filename = `${filePrefix}_${yearStr}_${monthStr}.pdf`;
    const filePath = path.join(destinationFolder, filename);

    console.log(`📥 Downloading: ${url}`);

    const result = await downloadFile(url, filePath);
    results.push(result);

    if (result.success) {
      console.log(`✅ Success: ${filename}`);
      consecutiveErrors = 0; // Reset error counter on success
    } else {
      console.log(`❌ Failed: ${filename} - ${result.error}`);
      consecutiveErrors++;

      if (consecutiveErrors >= maxConsecutiveErrors) {
        console.log(`\n🛑 Stopping after ${maxConsecutiveErrors} consecutive errors`);
        break;
      }
    }

    // Move to previous month
    currentMonth--;
    if (currentMonth < 1) {
      currentMonth = 12;
      currentYear--;
    }

    // Add a small delay to be respectful to the server
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  // Summary
  console.log('\n📊 DOWNLOAD SUMMARY:');
  console.log('==================');

  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);

  console.log(`✅ Successful downloads: ${successful.length}`);
  console.log(`❌ Failed downloads: ${failed.length}`);
  console.log(`📁 Files saved to: ${destinationFolder}`);

  if (successful.length > 0) {
    console.log('\n📋 Successfully downloaded files:');
    successful.forEach(result => {
      const filename = path.basename(result.filePath);
      console.log(`  - ${filename}`);
    });
  }

  if (failed.length > 0) {
    console.log('\n❌ Failed downloads:');
    failed.forEach(result => {
      const filename = path.basename(result.filePath);
      console.log(`  - ${filename}: ${result.error}`);
    });
  }

  // Save results to JSON file
  const resultsFile = path.join(destinationFolder, 'download_results.json');
  fs.writeFileSync(resultsFile, JSON.stringify(results, null, 2));
  console.log(`\n💾 Download results saved to: ${resultsFile}`);
}
