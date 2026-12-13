import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * After a failed submit, moves the keyboard focus to the first field marked invalid, so the user
 * lands on what to fix. Put `formRef` on the form and call `focusFirstInvalid()` when a submit fails:
 * the focus moves once the errors are on screen.
 */
export function useFocusFirstInvalid() {
  const formRef = useRef<HTMLFormElement>(null);
  const [failedSubmits, setFailedSubmits] = useState(0);

  useEffect(() => {
    if (failedSubmits === 0) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [failedSubmits]);

  const focusFirstInvalid = useCallback(() => setFailedSubmits((count) => count + 1), []);
  return { formRef, focusFirstInvalid };
}
