import { createWorker, PSM } from 'tesseract.js';
import workerPath from 'tesseract.js/dist/worker.min.js?url';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';
import { extractProfileFields } from './profileCapture.js';

export async function readProfileCaptures(files, onProgress, extract = extractProfileFields) {
    const langPath = new URL(`${import.meta.env.BASE_URL}ocr/`, window.location.href).href;
    const worker = await createWorker('fra+eng', 1, { workerPath, corePath, langPath, workerBlobURL: false, errorHandler: () => {} });
    const values = {};
    try {
        for (const [index, file] of files.entries()) {
            onProgress(index + 1);
            const fields = {};
            for (const mode of [PSM.AUTO, PSM.SPARSE_TEXT]) {
                await worker.setParameters({ tessedit_pageseg_mode: mode });
                const { data } = await worker.recognize(file);
                for (const [key, value] of Object.entries(extract(data.text))) {
                    fields[key] ??= value;
                }
            }
            for (const [key, value] of Object.entries(fields)) {
                (values[key] ??= new Set()).add(value);
            }
        }
        return Object.fromEntries(Object.entries(values).map(([key, variants]) => [
        key, [...variants],
        ]));
    } finally {
        await worker.terminate();
    }
}
