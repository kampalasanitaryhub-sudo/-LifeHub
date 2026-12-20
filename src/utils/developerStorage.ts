import JSZip from 'jszip';

export function downloadDeveloperTextFile(
  content: string,
  filename: string,
  mimeType = 'text/plain;charset=utf-8'
): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export async function createHtmlProjectZipBlob(files: {
  html: string;
  css: string;
  js: string;
  combinedHtml: string;
}): Promise<Blob> {
  const zip = new JSZip();
  const linkedIndex = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>HTML Preview Project</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
${files.html}
  <script src="./script.js"></script>
</body>
</html>
`;

  zip.file('index.html', linkedIndex);
  zip.file('styles.css', files.css);
  zip.file('script.js', files.js);
  zip.file('standalone.html', files.combinedHtml);
  return zip.generateAsync({ type: 'blob' });
}

export async function downloadHtmlProjectZip(files: {
  html: string;
  css: string;
  js: string;
  combinedHtml: string;
}): Promise<void> {
  if (typeof document === 'undefined') return;
  const blob = await createHtmlProjectZipBlob(files);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'lifehub-web-project.zip';
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
