const fs = require('fs');
const path = require('path');
const archiver = require('archiver');

async function packageZip() {
  const outputFilePath = path.join(__dirname, '..', 'healthcare-appointment-manager-source.zip');
  const output = fs.createWriteStream(outputFilePath);
  const archive = archiver('zip', {
    zlib: { level: 9 }, // Maximum compression
  });

  output.on('close', function () {
    console.log(`\n🎉 Project successfully packaged into:`);
    console.log(`📦 ${outputFilePath} (${(archive.pointer() / 1024 / 1024).toFixed(2)} MB)\n`);
  });

  archive.on('error', function (err) {
    throw err;
  });

  archive.pipe(output);

  // Add all project files excluding heavy runtime folders
  archive.glob('**/*', {
    cwd: path.join(__dirname, '..'),
    ignore: [
      'node_modules/**',
      '.next/**',
      '*.zip',
      'dev.db',
      'dev.db-journal',
      '.git/**',
    ],
  });

  await archive.finalize();
}

packageZip().catch((err) => {
  console.error('Packaging failed:', err);
  process.exit(1);
});
