import { HumanMessage } from '@langchain/core/messages';
import * as fs from 'fs';
import * as path from 'path';
import { z } from "zod";
import { ChatOpenAI } from '@langchain/openai';
interface MuPDFResult {
  text: string[];
}

const diseaseSchema = z.object({
  risk_level: z.enum(['low', 'high']).describe('Risk level of the disease'),
  name: z.string().describe('Name of the disease in Italian'),
  products: z.array(z.string()).describe('Products to use against the disease')
});

const locationDataSchema = z.object({
  date: z.string().describe('Date of the document in YYYY-MM-DD format'),
  place: z.string().describe('City or village name'),
  min_temperature: z.number().nullable().describe('Minimum temperature in Celsius'),
  max_temperature: z.number().nullable().describe('Maximum temperature in Celsius'),
  precipitations: z.number().nullable().describe('Precipitations in mm.'),
  phenological_stages: z.array(z.string()).nullable().describe('List of stages of the phenology (BBCH code or description)'),
  diseases: z.array(diseaseSchema).describe('List of diseases for this location')
});

const schema = z.object({
  locations: z.array(locationDataSchema).describe('Array of location data extracted from the agricultural bulletin')
});

export const extractWithMuPDF = async (pdfPath: string): Promise<MuPDFResult> => {
  console.log('📖 Loading PDF with MuPDF...');
  const mupdf = await import('mupdf');
  const doc = mupdf.PDFDocument.openDocument(pdfPath);
  const pageCount = doc.countPages();

  const result: MuPDFResult = {
    text: [],
  };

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

    page.destroy();
  }

  doc.destroy();
  return result;
}

export async function runMuPDF(filePath: string): Promise<void> {
  console.log('📖 Running MuPDF (Image and Text Separation)...\n');

  try {
    const result = await extractWithMuPDF(filePath);

    console.log('=== MUPDF EXTRACTION RESULTS ===\n');

    // Show text extraction results
    console.log(`📝 TEXT EXTRACTION (${result.text.length} pages):`);
    result.text.forEach((text, index) => {
      console.log(`\nPage ${index + 1} Text:`);
      console.log(text.substring(0, 300) + (text.length > 300 ? '...' : ''));
    });

    // Save results to files
    const outputDir = './mupdf_output';
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Save text to file
    fs.writeFileSync(path.join(outputDir, 'extracted_text.txt'), result.text.join('\n\n'));
    console.log(`\n💾 Text saved to: ${outputDir}/extracted_text.txt`);


    // read the extracted_text.txt file and ask an llm to extract relevant informations and return them as a json object
    const llm = new ChatOpenAI({
      modelName: 'gpt-4o-mini',
      openAIApiKey: process.env.OPENAI_API_KEY!,
    });

    const modelWithSchema = llm.withStructuredOutput(schema);
    const text = fs.readFileSync(path.join(outputDir, 'extracted_text.txt'), 'utf8');

    const message = new HumanMessage({
      content: `You are a data extraction specialist. Analyze the following Italian agricultural bulletin text and extract structured information about weather forecasts and disease risks for different locations.

TEXT TO ANALYZE:
<text>${text}</text>

EXTRACTION REQUIREMENTS:
1. **LOCATION IDENTIFICATION**:
   - PRIMARY: If specific villages/cities are mentioned in the weather forecast section, create separate entries for each
   - SECONDARY: Look for the province in the bulletin title (e.g., "BOLLETTINO VITE n° X del DD/MM/YYYY -LA SPEZIA" → place = "La Spezia")
   - IGNORE: Laboratory locations like "LABO-CAAR -Loc, Pallodola, 19038 Sarzana" - these are not weather forecast locations
2. If information is missing for a field, use null (NOT 0 or empty string)
3. For dates, use YYYY-MM-DD format. The date is the date of the document publication, not the date of the weather forecast.
4. For temperatures, extract numeric values only. If no temperature values are mentioned in the text, use null (NOT 0)
5. For precipitations, extract numeric values in mm. If no precipitation values are mentioned in the text, use null (NOT 0)
6. For phenological stages, look for BBCH codes or descriptive stages. For instance, if the text mentions the 'BBCH 8, 10, e 12', the array should be as such: ["BBCH8", "BBCH10", "BBCH12"]. if the text mentions BBCH8-10, the array should be as such: ["BBCH8","BBCH10"]. If no stages are mentioned, add an empty array.
7. For diseases, extract ALL mentioned diseases with their risk levels and recommended products. If no diseases are mentioned, add an empty array.

**RISK LEVEL DETERMINATION:**
- **HIGH RISK** indicators: "sensibile", "critico", "pericoloso", "rischio elevato", "fase sensibile", "infezione primaria", "condizioni favorevoli", "sviluppo attivo", "presenza di", "attacco", "danni significativi", "intervento necessario", "trattamento consigliato"
- **LOW RISK** indicators: "basso rischio", "condizioni non favorevoli", "non si consigliano interventi", "nessun intervento", "situazione sotto controllo", "assenza di", "non presente"
- If the text mentions that a disease is in a "sensitive phase" or "fase sensibile" for infection, this indicates HIGH RISK
- If the text mentions that conditions are not favorable or no treatment is recommended, this indicates LOW RISK

**RISK LEVEL EXAMPLES:**
- Text: "fase ritenuta sensibile per l'inizio dell'infezione" → Risk Level: "high"
- Text: "non si consigliano interventi" → Risk Level: "low"
- Text: "condizioni favorevoli allo sviluppo" → Risk Level: "high"
- Text: "condizioni non sono state favorevoli" → Risk Level: "low"

**CRITICAL: NULL VALUE HANDLING**
- **NEVER use 0 for missing values** - always use null
- Text mentions no temperature values → min_temperature: null, max_temperature: null (NEVER 0)

- Text mentions no phenological stages → phenological_stages: [] (empty array, NOT null)
- Text mentions no diseases → diseases: [] (empty array, NOT null)


**LOCATION EXAMPLES:**
- Title: "BOLLETTINO VITE n° 6 del 18/04/2019 -LA SPEZIA" → Primary location: "La Spezia"
- Title: "BOLLETTINO VITE n° 3 del 15/03/2019 -GENOVA" → Primary location: "Genova"
- If specific villages are mentioned in weather section: "Riomaggiore", "Portovenere" → Create separate entries for each village
- IGNORE: "LABO-CAAR -Loc, Pallodola, 19038 Sarzana" (this is laboratory address, not weather location)

**LOCATION PRIORITY:**
1. First, identify the province from the bulletin title
2. If specific villages/cities are mentioned in the weather forecast section, create additional entries for each
3. Always ignore laboratory addresses and contact information

**EXAMPLE OUTPUT FOR MISSING VALUES:**
If the text does not mention any temperature or precipitation values, the output should be:
{
  "min_temperature": null,
  "max_temperature": null,
  "precipitations": null
}

NOT:
{
  "min_temperature": 0,
  "max_temperature": 0,
  "precipitations": 0
}

Extract the data according to the provided schema.`
    });

    const response = await modelWithSchema.invoke([message]);
    // write the result in a json file
    fs.writeFileSync(path.join(outputDir, 'extracted_information.json'), JSON.stringify(response.locations, null, 2));

  } catch (error) {
    console.log('MuPDF extraction error:', error);
  }
}
