/** The look shared by `Field` and `SelectField`, so an input and a select sit level in one row. */
export const LABEL_CLASSES = 'block text-[13px] leading-5 font-medium text-ink-2';

// `subtle` rather than a hairline: a field's edge is how it is found, so it keeps 3:1 against the page.
// 16px text on touch screens stops iOS from zooming into a focused field.
export function controlClasses(hasError: boolean): string {
  return `mt-1.5 block h-9 w-full min-w-0 scroll-mt-24 rounded-control border bg-paper px-2.5 text-sm text-ink transition-colors duration-150 placeholder:text-muted touch:h-10 touch:text-base ${
    hasError ? 'border-human' : 'border-subtle hover:border-muted'
  }`;
}

export const HINT_CLASSES = 'mt-1.5 text-[13px] leading-5 text-muted';
// Fades in, so an error arriving under a field is noticed without anything moving about.
export const ERROR_CLASSES = 'mt-1.5 animate-fade-in text-[13px] leading-5 text-human';
