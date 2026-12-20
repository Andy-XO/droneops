import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

/**
 * Starts each new page at its top, for both the eye and the keyboard. Browsers
 * do this when a page loads, but not when an app swaps the page itself.
 * Takes a ref to the element that holds the page.
 */
export const usePageTop = (contents) => {
  const { pathname, search } = useLocation();
  const navigationType = useNavigationType();
  const place = `${pathname} ${new URLSearchParams(search).get('page')}`;
  const previousPlace = useRef(null);

  useEffect(() => {
    // Filters also change the address, but the user is still in the same place.
    if (previousPlace.current === place) return;
    previousPlace.current = place;

    // For the first load, Back and Forward, the browser restores the position.
    if (navigationType === 'POP') return;
    window.scrollTo(0, 0);
    contents.current.focus({ preventScroll: true });
  }, [place, navigationType, contents]);
};
