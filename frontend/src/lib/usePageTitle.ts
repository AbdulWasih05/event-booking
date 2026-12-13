import { useEffect } from 'react';

/** Names the browser tab after the page on screen: "My bookings · Stagepass". */
export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · Stagepass`;
  }, [title]);
}
