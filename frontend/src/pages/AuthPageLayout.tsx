import type { FormEventHandler, ReactNode, Ref } from 'react';
import { FormAlert } from '../components/FormAlert';
import { TitleBlock } from '../components/PageHeader';
import { usePageTitle } from '../lib/usePageTitle';

interface AuthPageLayoutProps {
  kicker: string;
  title: string;
  intro: string;
  /** A problem with the whole form, such as wrong credentials. */
  formError?: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  /** For `useFocusFirstInvalid`. */
  formRef?: Ref<HTMLFormElement>;
  /** The fields and the submit button. */
  children: ReactNode;
  /** The link to the other auth page. */
  footer: ReactNode;
}

/** The narrow column shared by the login and register pages. */
export function AuthPageLayout({
  kicker,
  title,
  intro,
  formError,
  onSubmit,
  formRef,
  children,
  footer,
}: AuthPageLayoutProps) {
  usePageTitle(title);

  return (
    <div className="mx-auto w-full max-w-[400px] sm:pt-6">
      <TitleBlock kicker={kicker} title={title} intro={intro} />

      {/* noValidate: the form shows its own messages instead of the browser's bubbles. */}
      <form ref={formRef} noValidate onSubmit={onSubmit} className="mt-8 flex flex-col gap-4">
        {formError && <FormAlert>{formError}</FormAlert>}
        {children}
      </form>

      <p className="mt-6 border-t border-rule pt-5 text-sm text-muted">{footer}</p>
    </div>
  );
}
