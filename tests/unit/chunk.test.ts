import { describe, it, expect } from 'vitest';
import {
  chunkPages,
  limitChunksForIndex,
  extensionOf,
  isAcceptedExtension,
  MAX_INDEXED_CHUNKS,
} from '../../lib/extract-text';

describe('chunkPages', () => {
  it('keeps a short page in one chunk', () => {
    const chunks = chunkPages([{ pageNumber: 1, text: 'Hello world.' }]);
    expect(chunks).toEqual([{ index: 0, content: 'Hello world.', pageNumber: 1 }]);
  });

  it('splits a long page into several chunks with overlap', () => {
    const sentence = 'The quick brown fox jumps over the lazy dog. ';
    const text = sentence.repeat(80);
    const chunks = chunkPages([{ pageNumber: 2, text }], { chunkSize: 400, overlap: 50 });

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.pageNumber === 2)).toBe(true);
    expect(chunks.every((c) => c.content.length <= 400)).toBe(true);
    // Indexes go up by one.
    expect(chunks.map((c) => c.index)).toEqual(chunks.map((_, i) => i));
    // Neighbouring chunks share some text (the overlap).
    const firstEnd = chunks[0].content.slice(-30);
    const secondStart = chunks[1].content;
    expect(secondStart.includes(firstEnd.slice(-10))).toBe(true);
  });

  it('skips pages with no text and keeps page numbers', () => {
    const chunks = chunkPages([
      { pageNumber: 1, text: '   ' },
      { pageNumber: 2, text: 'Page two text.' },
      { pageNumber: 3, text: 'Page three text.' },
    ]);
    expect(chunks.map((c) => c.pageNumber)).toEqual([2, 3]);
  });

  it('limits the index size and renumbers the chunks', () => {
    const many = Array.from({ length: MAX_INDEXED_CHUNKS + 5 }, (_, i) => ({
      index: i,
      content: `chunk ${i}`,
      pageNumber: null,
    }));
    const limited = limitChunksForIndex(many);
    expect(limited).toHaveLength(MAX_INDEXED_CHUNKS);
    expect(limited[0].index).toBe(0);
    expect(limited[limited.length - 1].index).toBe(MAX_INDEXED_CHUNKS - 1);
  });
});

describe('file type helpers', () => {
  it('reads the extension in lower case', () => {
    expect(extensionOf('Report.PDF')).toBe('pdf');
    expect(extensionOf('notes.md')).toBe('md');
    expect(extensionOf('no-extension')).toBe('');
  });

  it('accepts only pdf, docx, txt, and md', () => {
    expect(isAcceptedExtension('pdf')).toBe(true);
    expect(isAcceptedExtension('docx')).toBe(true);
    expect(isAcceptedExtension('txt')).toBe(true);
    expect(isAcceptedExtension('md')).toBe(true);
    expect(isAcceptedExtension('doc')).toBe(false);
    expect(isAcceptedExtension('exe')).toBe(false);
  });
});
