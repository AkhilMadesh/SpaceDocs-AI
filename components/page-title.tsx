'use client';

import { useEffect } from 'react';

/** Sets the browser tab title for client-side pages. */
export function PageTitle({ title }: { title: string }) {
  useEffect(() => {
    document.title = `${title} — SpaceDocs AI`;
  }, [title]);
  return null;
}
