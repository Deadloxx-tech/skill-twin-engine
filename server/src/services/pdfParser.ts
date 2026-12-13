import crypto from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';
import pdfParse from 'pdf-parse';
import { AppError } from '../middleware/errorHandler.js';
import { extractSkillsFromText } from './skillTaxonomy.js';

export interface ParsedResumeResult {
  mimeType: string;
  contentHash: string;
  extractedText: string;
  extractedSkills: string[];
}

function looksLikePlainText(buffer: Buffer): boolean {
  const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
  for (const byte of sample) {
    if (byte === 0) return false; // NUL byte indicates binary file
  }
  return true;
}

export async function parseResumeBuffer(buffer: Buffer, originalName: string): Promise<ParsedResumeResult> {
  if (!buffer || buffer.length === 0) {
    throw new AppError('Uploaded file is empty.', 400, 'EMPTY_FILE');
  }

  const detected = await fileTypeFromBuffer(buffer);
  const ext = originalName.toLowerCase().split('.').pop() || '';
  let mimeType = '';
  let extractedText = '';

  if (detected?.mime === 'application/pdf') {
    mimeType = 'application/pdf';
    try {
      const parsed = await pdfParse(buffer);
      extractedText = (parsed.text || '').trim();
    } catch {
      throw new AppError('Could not read PDF file. It may be corrupted or password-protected.', 400, 'PDF_PARSE_FAILED');
    }
  } else if (!detected && ext === 'txt' && looksLikePlainText(buffer)) {
    mimeType = 'text/plain';
    extractedText = buffer.toString('utf8').trim();
  } else {
    throw new AppError(
      'Invalid file format. Only authentic PDF or plain TXT resumes are accepted.',
      400,
      'INVALID_FILE_TYPE'
    );
  }

  if (extractedText.length < 20) {
    throw new AppError(
      'We could not extract selectable text from this file. Please upload a text-based PDF or paste your skills manually.',
      400,
      'NO_TEXT_EXTRACTED'
    );
  }

  const contentHash = crypto.createHash('sha256').update(buffer).digest('hex');
  const extractedSkills = extractSkillsFromText(extractedText);

  return {
    mimeType,
    contentHash,
    extractedText: extractedText.slice(0, 60000),
    extractedSkills,
  };
}
