import fs from 'fs';
import path from 'path';

const components = [
  { name: 'Grainient-JS-CSS', dir: 'backgrounds' },
  { name: 'SwarmCursor-JS-CSS', dir: 'cursor' },
  { name: 'ReflectiveCard-JS-CSS', dir: 'cards' },
  { name: 'SpotlightCard-JS-CSS', dir: 'cards' },
  { name: 'TextLoop-JS-CSS', dir: 'text' },
  { name: 'DecryptedText-JS-CSS', dir: 'text' },
];

const targetBase = path.resolve('src/components/react-bits');

async function sync() {
  for (const comp of components) {
    const url = `https://reactbits.dev/r/${comp.name}.json`;
    console.log(`Fetching ${comp.name} from ${url}...`);
    try {
      const res = await fetch(url);
      if (!res.ok) {
        console.error(`Failed to fetch ${comp.name}: ${res.statusText}`);
        continue;
      }
      const data = await res.json();
      const outDir = path.join(targetBase, comp.dir);
      if (!fs.existsSync(outDir)) {
        fs.mkdirSync(outDir, { recursive: true });
      }

      for (const file of data.files || []) {
        const fileName = path.basename(file.path);
        const filePath = path.join(outDir, fileName);
        fs.writeFileSync(filePath, file.content, 'utf8');
        console.log(`  ✓ Wrote ${filePath}`);
      }
    } catch (err) {
      console.error(`Error processing ${comp.name}:`, err);
    }
  }
}

sync();
