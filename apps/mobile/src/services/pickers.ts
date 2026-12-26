import { errorCodes, isErrorWithCode, pick, types } from '@react-native-documents/picker';
import { launchImageLibrary } from 'react-native-image-picker';
import type { SharedContent } from './sharing/types';

/** Both pickers use the system UI, so the app needs no storage permission. */
export async function pickImage(): Promise<SharedContent | null> {
  // Resizing keeps text readable, fits the upload limit, and converts HEIC to JPEG
  const result = await launchImageLibrary({ mediaType: 'photo', maxWidth: 2400, maxHeight: 2400, quality: 0.8 });
  if (result.errorCode) throw new Error(result.errorMessage ?? 'Could not open your photos');
  const asset = result.assets?.[0];
  if (!asset?.uri) return null;
  return {
    type: 'IMAGE',
    files: [{ uri: asset.uri, mimeType: asset.type, fileName: asset.fileName, size: asset.fileSize }],
  };
}

export async function pickPdf(): Promise<SharedContent | null> {
  try {
    const [file] = await pick({ type: [types.pdf] });
    return {
      type: 'PDF',
      files: [{
        uri: file.uri,
        mimeType: file.type ?? 'application/pdf',
        fileName: file.name ?? undefined,
        size: file.size ?? undefined,
      }],
    };
  } catch (e) {
    if (isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED) return null;
    throw e;
  }
}
