import { useEffect } from 'react';

// Для скринридеров и вкладок браузера: у каждой страницы свой заголовок.
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · TAGOUT` : 'TAGOUT · Campus Equipment Lending';
  }, [title]);
}
