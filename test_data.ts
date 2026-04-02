
import Papa from 'papaparse';

const CSV_URL = 'https://docs.google.com/spreadsheets/d/1RLRYTrZlqfV6taltSoNtOyyahIBF4BBgaHBzAWdvUow/export?format=csv&gid=0';

async function test() {
  try {
    const response = await fetch(CSV_URL);
    const csvText = await response.text();
    Papa.parse(csvText, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        console.log('SAMPLE ROW:', JSON.stringify(results.data[0], null, 2));
        console.log('SAMPLE ROW 2:', JSON.stringify(results.data[1], null, 2));
      }
    });
  } catch (e) {
    console.error(e);
  }
}

test();
