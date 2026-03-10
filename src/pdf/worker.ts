import * as pdfjsLib from 'pdfjs-dist'

// Point PDF.js at the static worker file in /public.
// Must be configured before any PDF.js calls.
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

export { pdfjsLib }
