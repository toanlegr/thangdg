
import esbuild from 'esbuild';
import { readFile, writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { exit, env } from 'process';

// --- Bắt đầu phần cấu hình ---
const SCRIPT_PATH = fileURLToPath(import.meta.url);
const PROJECT_ROOT = path.dirname(SCRIPT_PATH); 

const SOURCE_HTML = path.join(PROJECT_ROOT, 'index.html');
const SOURCE_TSX = path.join(PROJECT_ROOT, 'index.tsx');
const OUTPUT_DIR = path.join(PROJECT_ROOT, 'www');
const OUTPUT_JS = path.join(OUTPUT_DIR, 'index.js');
const OUTPUT_HTML = path.join(OUTPUT_DIR, 'index.html');
// --- Kết thúc phần cấu hình ---

console.log('--- Bắt đầu Build ---');
console.log(`- Thư mục gốc dự án: ${PROJECT_ROOT}`);
console.log(`- File TSX nguồn: ${SOURCE_TSX}`);
console.log(`- File HTML nguồn: ${SOURCE_HTML}`);
console.log(`- Thư mục đầu ra: ${OUTPUT_DIR}`);
console.log('--------------------');


async function build() {
  try {
    // 1. Đảm bảo thư mục output tồn tại
    await mkdir(OUTPUT_DIR, { recursive: true });

    // 2. Biên dịch file TSX
    console.log('Bước 1: Bắt đầu biên dịch và đóng gói (index.tsx)...');
    await esbuild.build({
      entryPoints: [SOURCE_TSX],
      bundle: true,
      outfile: OUTPUT_JS,
      format: 'esm',
      jsx: 'automatic',
      loader: { '.tsx': 'tsx' },
      minify: true,
      sourcemap: false, // Tắt sourcemap cho bản build cuối
      define: {
        'process.env.NODE_ENV': '"production"',
        'process.env.API_KEY': JSON.stringify(env.API_KEY || ''),
      },
    });
    console.log('-> Biên dịch và đóng gói thành công!');

    // 3. Đọc file HTML gốc
    console.log('Bước 2: Xử lý file HTML...');
    let htmlContent = await readFile(SOURCE_HTML, 'utf-8');

    // Tối ưu hóa HTML cho bản build:
    // a) Xóa importmap vì không cần thiết cho file JS đã được đóng gói.
    htmlContent = htmlContent.replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '');
    console.log('-> Đã xóa importmap khỏi file HTML.');

    // b) Chèn thẻ script đã được đóng gói vào trước thẻ đóng </body>
    const finalScriptTag = `    <script type="module" src="index.js" defer></script>\n`;
    htmlContent = htmlContent.replace('</body>', `${finalScriptTag}  </body>`);
    console.log('-> Đã chèn thẻ script chính xác vào file HTML.');

    // Ghi nội dung cuối cùng vào thư mục output
    await writeFile(OUTPUT_HTML, htmlContent);
    console.log('-> Ghi file HTML đã xử lý vào thư mục /www thành công!');

    console.log('\n✅ Build hoàn tất!');

  } catch (e) {
    console.error('\n❌ Build thất bại:', e.message);
    if (e.errors) {
        e.errors.forEach(err => console.error(` -> Lỗi: ${err.text} (tại ${err.location.file}:${err.location.line})`));
    }
    exit(1);
  }
}

build();