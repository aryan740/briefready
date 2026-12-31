export const MIN_REQUEST_CHARS = 3;
export const SHORT_REQUEST_ADVISORY_CHARS = 30;
export const MAX_REQUEST_CHARS = 15000;

export type ValidationStatus = 'empty' | 'too_short' | 'too_long' | 'short_valid' | 'valid';

export interface RequestValidation {
  status: ValidationStatus;
  isValid: boolean;
  charCount: number;
  trimmedCharCount: number;
  wordCount: number;
  message: string;
}

const HAS_MEANINGFUL_CONTENT = /[\p{L}\p{N}]/u;

export function validateProjectRequest(rawText: string): RequestValidation {
  const charCount = rawText.length;
  const trimmed = rawText.trim();
  const trimmedCharCount = trimmed.length;
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;

  if (trimmedCharCount === 0) {
    return {
      status: 'empty',
      isValid: false,
      charCount,
      trimmedCharCount,
      wordCount,
      message: 'Paste a client request, or load one of the sample requests.',
    };
  }

  if (trimmedCharCount < MIN_REQUEST_CHARS || !HAS_MEANINGFUL_CONTENT.test(trimmed)) {
    return {
      status: 'too_short',
      isValid: false,
      charCount,
      trimmedCharCount,
      wordCount,
      message: 'Enter a brief project description (at least 3 characters with letters or numbers).',
    };
  }

  if (charCount > MAX_REQUEST_CHARS) {
    const excess = charCount - MAX_REQUEST_CHARS;
    return {
      status: 'too_long',
      isValid: false,
      charCount,
      trimmedCharCount,
      wordCount,
      message: `Exceeds the ${MAX_REQUEST_CHARS.toLocaleString()}-character limit by ${excess.toLocaleString()}.`,
    };
  }

  if (trimmedCharCount < SHORT_REQUEST_ADVISORY_CHARS) {
    return {
      status: 'short_valid',
      isValid: true,
      charCount,
      trimmedCharCount,
      wordCount,
      message: 'Short request accepted — expect most details to be marked Missing / To be confirmed.',
    };
  }

  return {
    status: 'valid',
    isValid: true,
    charCount,
    trimmedCharCount,
    wordCount,
    message: 'Input ready.',
  };
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand when Clipboard API is unavailable or denied.
  }

  try {
    const element = document.createElement('textarea');
    element.value = text;
    element.setAttribute('readonly', '');
    element.style.position = 'fixed';
    element.style.left = '-9999px';
    document.body.appendChild(element);
    element.select();
    const succeeded = document.execCommand('copy');
    document.body.removeChild(element);
    return succeeded;
  } catch {
    return false;
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
